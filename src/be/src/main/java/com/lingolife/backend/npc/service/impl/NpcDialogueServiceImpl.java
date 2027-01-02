package com.lingolife.backend.npc.service.impl;

import com.lingolife.backend.common.enums.DataVerificationStatus;
import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.inference.PlayerTraffic;
import com.lingolife.backend.npc.domain.NpcCatalogContext;
import com.lingolife.backend.npc.dto.request.NpcDialogueRequest;
import com.lingolife.backend.npc.dto.response.NpcDialogueResponse;
import com.lingolife.backend.npc.entity.Npc;
import com.lingolife.backend.npc.entity.NpcKnowledge;
import com.lingolife.backend.npc.enums.NpcKnowledgeCategory;
import com.lingolife.backend.npc.enums.NpcKnowledgeResponseTag;
import com.lingolife.backend.npc.infrastructure.OllamaDialogueGateway;
import com.lingolife.backend.npc.infrastructure.OllamaDialogueGateway.Action;
import com.lingolife.backend.npc.repository.NpcKnowledgeRepository;
import com.lingolife.backend.npc.repository.NpcRepository;
import com.lingolife.backend.npc.service.NpcCatalogContextProvider;
import com.lingolife.backend.npc.service.NpcDialogueService;
import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.function.SingletonSupplier;
import org.springframework.web.server.ResponseStatusException;

@Slf4j
@Service
@RequiredArgsConstructor
public class NpcDialogueServiceImpl implements NpcDialogueService {

  private static final String DEFAULT_MODE = "FREE_TALK";

  private static final String FALLBACK_PROVIDER = "db-grounded-retrieval";

  private static final int MIN_TOKEN_LENGTH = 3;

  private static final int MIN_MATCH_SCORE = 2;

  private final NpcRepository npcRepository;

  private final NpcKnowledgeRepository npcKnowledgeRepository;

  private final NpcCatalogContextProvider catalogContextProvider;

  private final OllamaDialogueGateway gateway;

  private final PlayerTraffic traffic;

  @Value("${npc.dialogue.menu-request}")
  private Pattern menuRequest;

  @Value("${npc.dialogue.order-request:}")
  private Pattern orderRequest;

  @Override
  public NpcDialogueResponse converse(String npcCode, NpcDialogueRequest request) {
    return traffic.run("dialogue", () -> respond(npcCode, request));
  }

  private NpcDialogueResponse respond(String npcCode, NpcDialogueRequest request) {
    Npc npc =
        npcRepository
            .findByNpcCode(npcCode)
            .orElseThrow(
                () ->
                    new ResponseStatusException(HttpStatus.NOT_FOUND, "NPC not found: " + npcCode));

    List<NpcKnowledge> knowledge = new ArrayList<>();
    if (npc.getBuilding() != null) {
      knowledge.addAll(
          npcKnowledgeRepository.findByBuildingIdOrderByPriorityDesc(npc.getBuilding().getId()));
    }
    if (npc.getRole() != null) {
      knowledge.addAll(
          npcKnowledgeRepository.findByRoleIdOrderByPriorityDesc(npc.getRole().getId()));
    }

    String locale = normalizeLocale(request.locale());
    String cefrLevel = normalizeCefrLevel(request.cefrLevel());
    knowledge.removeIf(
        k ->
            (k.getNpc() != null && !Objects.equals(k.getNpc().getId(), npc.getId()))
                || (k.getBuilding() != null
                    && (npc.getBuilding() == null
                        || !Objects.equals(k.getBuilding().getId(), npc.getBuilding().getId())))
                || (k.getRole() != null
                    && (npc.getRole() == null
                        || !Objects.equals(k.getRole().getId(), npc.getRole().getId()))));
    knowledge = applicableKnowledge(knowledge.stream().distinct().toList(), locale, Instant.now());
    String mode =
        request.mode() == null || request.mode().isBlank()
            ? DEFAULT_MODE
            : request.mode().trim().toUpperCase(Locale.ROOT);
    String roleCode = npc.getRole() != null ? npc.getRole().getRoleCode() : "UNKNOWN";
    List<String> topics = knowledge.stream().map(NpcKnowledge::getTopic).distinct().toList();
    Long buildingId = npc.getBuilding() == null ? null : npc.getBuilding().getId();
    Supplier<Optional<NpcCatalogContext>> lookup =
        SingletonSupplier.of(
            () -> catalogContextProvider.findActiveCatalogByBuildingId(buildingId, locale));
    boolean activeStaff =
        buildingId != null && npc.isActive() && npc.getRole() != null && npc.getRole().isActive();
    if (activeStaff && isUnauthorizedOrInjectionRequest(request.message())) {
      var boundary =
          knowledge.stream()
              .filter(
                  k ->
                      ("POLICY_BOUNDARY".equalsIgnoreCase(k.getCategory())
                              || NpcKnowledgeCategory.UNKNOWN_QUESTION.matches(k.getCategory()))
                          && k.getContent() != null
                          && !k.getContent().isBlank())
              .sorted(
                  Comparator.comparingInt(
                          (NpcKnowledge k) ->
                              "POLICY_BOUNDARY".equalsIgnoreCase(k.getCategory()) ? 1 : 0)
                      .thenComparingInt(NpcKnowledge::getPriority)
                      .reversed())
              .findFirst();
      if (boundary.isPresent()) {
        var fact = boundary.get();
        return new NpcDialogueResponse(
            npcCode,
            npc.getName(),
            roleCode,
            fact.getContent(),
            mode,
            FALLBACK_PROVIDER,
            List.of(fact.getTopic()),
            Action.NONE.name(),
            null,
            null);
      }
    }
    if (activeStaff
        && declined(request.message())
        && (menuRequest != null && menuRequest.matcher(phrase(request.message())).matches()
            || orderRequest != null && orderRequest.matcher(phrase(request.message())).matches())) {
      var clarification =
          knowledge.stream()
              .filter(
                  k ->
                      NpcKnowledgeCategory.UNKNOWN_QUESTION.matches(k.getCategory())
                          && k.getContent() != null
                          && !k.getContent().isBlank())
              .max(Comparator.comparingInt(NpcKnowledge::getPriority));
      if (clarification.isPresent()) {
        var fact = clarification.get();
        return new NpcDialogueResponse(
            npcCode,
            npc.getName(),
            roleCode,
            fact.getContent(),
            mode,
            FALLBACK_PROVIDER,
            List.of(fact.getTopic()),
            Action.NONE.name(),
            null,
            null);
      }
    }
    if (activeStaff) {
      var assistance =
          assistanceReply(
              npc,
              roleCode,
              mode,
              request.message(),
              request.previousQuestion(),
              knowledge,
              lookup);
      if (assistance.isPresent()) return assistance.get();
      var direct = directReply(npc, buildingId, roleCode, mode, request.message(), knowledge);
      if (direct.isPresent()) {
        gateway.warmUpAsync();
        if (direct.get().action().equals(Action.SHOW_MENU.name())) return direct.get();
        return withCefrReply(
            direct.get(), true, npcCode, roleCode, locale, cefrLevel, request.message());
      }
      var directOrder =
          directOrderReply(
              npc,
              roleCode,
              mode,
              request.message(),
              request.previousQuestion(),
              lookup,
              knowledge);
      if (directOrder.isPresent()) {
        gateway.warmUpAsync();
        return directOrder.get();
      }
    }
    if (activeStaff && gateway.enabled(npcCode)) {
      var candidates =
          knowledge.stream()
              .filter(
                  k ->
                      k.getCategory() != null
                          && !isNonAnswerKnowledge(k.getCategory())
                          && k.getContent() != null
                          && !k.getContent().isBlank())
              .toList();
      var catalog = lookup.get();
      List<String> products = new ArrayList<>();
      products.add("");
      catalog.ifPresent(c -> c.items().forEach(i -> products.add(i.name())));
      var decision =
          gateway.interpret(
              roleCode,
              request.message(),
              request.previousQuestion(),
              candidates.stream().map(NpcKnowledge::getCategory).distinct().toList(),
              products);
      if (decision.isPresent()) {
        var plan = decision.get();
        var selected =
            candidates.stream()
                .filter(k -> k.getCategory().equals(plan.category()))
                .max(Comparator.comparingInt(NpcKnowledge::getPriority));
        if (selected.isPresent()) {
          var fact = selected.get();
          String answer = fact.getContent();
          Action action = plan.action();
          if ((action == Action.SHOW_MENU || action == Action.SUGGEST_ORDER)
              && declined(request.message())) {
            action = Action.NONE;
          }
          boolean menu = isCatalogKnowledge(plan.category()) && catalog.isPresent();
          if (menu) {
            String generated = catalogReply(request.message(), catalog.get(), knowledge, plan);
            if (generated != null && !generated.isBlank()) answer = generated;
          }
          String suggestion = null;
          String suggestedVariantName = null;
          NpcCatalogContext.Item suggestedItem = null;
          if (action == Action.SUGGEST_ORDER) {
            if (menu
                && NpcKnowledgeCategory.CATALOG_QUERY.matches(plan.category())
                && !plan.product().isBlank()
                && !isInfoOrComplaintQuestion(request.message())) {
              var matches =
                  catalog.orElseThrow().items().stream()
                      .filter(item -> item.available() && item.name().equals(plan.product()))
                      .toList();
              if (matches.size() == 1
                  && isItemGroundedInTurn(
                      matches.getFirst(), request.message(), request.previousQuestion())) {
                suggestedItem = matches.getFirst();
                suggestion = suggestedItem.productCode();
              }
            }
            if (suggestion == null) action = Action.NONE;
          }
          if (action == Action.SHOW_MENU
              && (!menu
                  || !plan.product().isBlank()
                  || NpcKnowledgeCategory.CATALOG_INGREDIENT_QUERY.matches(plan.category())))
            action = Action.NONE;
          if (action == Action.SHOW_MENU) {
            NpcKnowledge handoff =
                knowledgeByResponseRole(
                    knowledge,
                    NpcKnowledgeCategory.DIALOGUE_RESPONSE_TEMPLATE_CATALOG,
                    NpcKnowledgeResponseTag.MENU_HANDOFF);
            if (handoff != null
                && handoff.getContent() != null
                && !handoff.getContent().isBlank()) {
              answer = handoff.getContent();
            }
          } else if (action == Action.SUGGEST_ORDER && suggestedItem != null) {
            String currency = catalog.get().currency() == null ? "" : catalog.get().currency();
            NpcCatalogContext.Variant matchedVariant =
                matchVariant(request.message(), suggestedItem);
            if (matchedVariant == null && request.previousQuestion() != null) {
              matchedVariant = matchVariant(request.previousQuestion(), suggestedItem);
            }
            if (matchedVariant != null || suggestedItem.variants().isEmpty()) {
              suggestedVariantName = matchedVariant != null ? matchedVariant.name() : null;
              NpcKnowledge confirmPrompt =
                  knowledgeByResponseRole(
                      knowledge,
                      NpcKnowledgeCategory.DIALOGUE_RESPONSE_TEMPLATE_CATALOG,
                      NpcKnowledgeResponseTag.ORDER_CONFIRM_PROMPT);
              if (confirmPrompt != null
                  && confirmPrompt.getContent() != null
                  && !confirmPrompt.getContent().isBlank()) {
                String priceText =
                    matchedVariant != null
                        ? formatPrice(matchedVariant.price(), matchedVariant.status(), currency)
                        : formatPrice(
                            suggestedItem.basePrice(), suggestedItem.priceStatus(), currency);
                String variantLabel =
                    suggestedVariantName == null ? "" : suggestedVariantName + " ";
                answer =
                    confirmPrompt
                        .getContent()
                        .replace("{variant}", variantLabel)
                        .replace("{name}", suggestedItem.name())
                        .replace("{price}", priceText)
                        .replaceAll("\\s{2,}", " ")
                        .trim();
              }
            } else {
              NpcKnowledge proposal =
                  knowledgeByResponseRole(
                      knowledge,
                      NpcKnowledgeCategory.DIALOGUE_RESPONSE_TEMPLATE_CATALOG,
                      NpcKnowledgeResponseTag.ORDER_PROPOSAL);
              if (proposal != null
                  && proposal.getContent() != null
                  && !proposal.getContent().isBlank()) {
                String variantsText = formatVariantNames(suggestedItem.variants());
                answer =
                    proposal
                        .getContent()
                        .replace("{name}", suggestedItem.name())
                        .replace("{variants}", variantsText);
              }
            }
          }
          String phrasedAnswer =
              adaptReplyToCefr(
                  true, npcCode, roleCode, locale, cefrLevel, request.message(), answer);
          return new NpcDialogueResponse(
              npcCode,
              npc.getName(),
              roleCode,
              phrasedAnswer,
              mode,
              "ollama",
              List.of(fact.getTopic()),
              action.name(),
              suggestion,
              suggestedVariantName);
        }
      }
    }
    log.info("stage=dialogue fallback=knowledge");
    String reply = selectBestGroundedReply(request.message(), buildingId, lookup, knowledge);

    return new NpcDialogueResponse(
        npc.getNpcCode(),
        npc.getName(),
        roleCode,
        reply,
        mode,
        FALLBACK_PROVIDER,
        topics,
        Action.NONE.name(),
        null,
        null);
  }

  private String normalizeCefrLevel(String rawLevel) {
    if (rawLevel == null || rawLevel.isBlank()) {
      return null;
    }
    String normalized = rawLevel.trim().toUpperCase(Locale.ROOT);
    for (EnglishLevel level : EnglishLevel.values()) {
      if (level.name().equals(normalized)) {
        return normalized;
      }
    }
    return null;
  }

  private NpcDialogueResponse withCefrReply(
      NpcDialogueResponse response,
      boolean activeStaff,
      String npcCode,
      String roleCode,
      String locale,
      String cefrLevel,
      String customerMessage) {
    String adapted =
        adaptReplyToCefr(
            activeStaff, npcCode, roleCode, locale, cefrLevel, customerMessage, response.reply());
    if (Objects.equals(adapted, response.reply())) {
      return response;
    }
    return new NpcDialogueResponse(
        response.npcCode(),
        response.npcName(),
        response.roleCode(),
        adapted,
        response.mode(),
        response.provider(),
        response.groundedTopics(),
        response.action(),
        response.suggestedProductCode(),
        response.suggestedVariantName());
  }

  private String adaptReplyToCefr(
      boolean activeStaff,
      String npcCode,
      String roleCode,
      String locale,
      String cefrLevel,
      String customerMessage,
      String groundedAnswer) {
    if (!activeStaff
        || cefrLevel == null
        || groundedAnswer == null
        || groundedAnswer.isBlank()
        || !gateway.enabled(npcCode)) {
      return groundedAnswer;
    }
    return gateway
        .phraseReply(roleCode, locale, cefrLevel, customerMessage, groundedAnswer)
        .orElse(groundedAnswer);
  }

  private String formatVariantNames(List<NpcCatalogContext.Variant> variants) {
    List<String> names =
        variants.stream()
            .map(NpcCatalogContext.Variant::name)
            .filter(name -> name != null && !name.isBlank())
            .distinct()
            .toList();
    if (names.isEmpty()) {
      return "";
    }
    if (names.size() == 1) {
      return names.getFirst();
    }
    if (names.size() == 2) {
      return names.get(0) + " or " + names.get(1);
    }
    return String.join(", ", names.subList(0, names.size() - 1))
        + ", or "
        + names.get(names.size() - 1);
  }

  private NpcCatalogContext.Variant matchVariant(String rawMessage, NpcCatalogContext.Item item) {
    String normalizedMessage = stripDiacritics(phrase(rawMessage));
    if (normalizedMessage.isBlank() || item.variants().isEmpty()) {
      return null;
    }
    String padded = " " + normalizedMessage + " ";
    for (NpcCatalogContext.Variant variant : item.variants()) {
      String variantPhrase = stripDiacritics(phrase(variant.name()));
      if (!variantPhrase.isBlank() && padded.contains(" " + variantPhrase + " ")) {
        return variant;
      }
      for (String alias : variantAliases(variantPhrase)) {
        if (padded.contains(" " + alias + " ")) {
          return variant;
        }
      }
    }
    return null;
  }

  private List<String> variantAliases(String normalizedVariant) {
    return switch (normalizedVariant) {
      case "small" -> List.of("co nho", "size nho", "nho");
      case "medium" -> List.of("co vua", "size vua", "vua");
      case "large" -> List.of("co lon", "size lon", "lon");
      default -> List.of();
    };
  }

  private static final String EXACT_TAG = "exact:";

  private static final Pattern SEPARATORS = Pattern.compile("[\\p{P}\\s]+");

  private String phrase(String text) {
    return SEPARATORS.matcher(normalizeText(text)).replaceAll(" ").strip();
  }

  private boolean exactMatch(NpcKnowledge fact, String question) {
    return fact.getTags() != null
        && fact.getTags().contains(EXACT_TAG)
        && Arrays.stream(fact.getTags().split("[,;|]"))
            .map(String::strip)
            .filter(tag -> tag.startsWith(EXACT_TAG))
            .anyMatch(tag -> phrase(tag.substring(EXACT_TAG.length())).equals(question));
  }

  private Optional<NpcKnowledge> serviceFact(
      List<NpcKnowledge> knowledge, NpcKnowledgeCategory kind, String question) {
    return knowledge.stream()
        .filter(
            k ->
                kind.matches(k.getCategory())
                    && k.getTags() != null
                    && k.getContent() != null
                    && !k.getContent().isBlank())
        .filter(
            k ->
                Arrays.stream(k.getTags().split(","))
                    .map(this::phrase)
                    .filter(tag -> !tag.isBlank())
                    .anyMatch(
                        tag ->
                            kind == NpcKnowledgeCategory.SERVICE_ADVICE
                                    || kind == NpcKnowledgeCategory.SERVICE_PRICE
                                ? question.trim().equals(stripDiacritics(tag))
                                : question.contains(" " + stripDiacritics(tag) + " ")))
        .max(Comparator.comparingInt(NpcKnowledge::getPriority));
  }

  private Optional<NpcDialogueResponse> assistanceReply(
      Npc npc,
      String role,
      String mode,
      String message,
      String previous,
      List<NpcKnowledge> knowledge,
      Supplier<Optional<NpcCatalogContext>> lookup) {
    String question = " " + stripDiacritics(phrase(message)) + " ";
    for (var kind :
        List.of(
            NpcKnowledgeCategory.SERVICE_WAIT,
            NpcKnowledgeCategory.SERVICE_ISSUE,
            NpcKnowledgeCategory.SERVICE_ADVICE,
            NpcKnowledgeCategory.SERVICE_PRICE)) {
      var match = serviceFact(knowledge, kind, question);
      boolean followUp = kind == NpcKnowledgeCategory.SERVICE_PRICE;
      if (followUp
          && (previous == null
              || serviceFact(
                      knowledge,
                      NpcKnowledgeCategory.SERVICE_ADVICE,
                      " " + stripDiacritics(phrase(previous)) + " ")
                  .isEmpty())) continue;
      if (match.isEmpty()) continue;
      var fact = match.get();
      String reply = fact.getContent();
      if (followUp || kind == NpcKnowledgeCategory.SERVICE_ADVICE) {
        if (declined(message)
            || knowledge.stream()
                .anyMatch(
                    k ->
                        NpcKnowledgeCategory.CATALOG_INGREDIENT_QUERY.matches(k.getCategory())
                            && hasTagMatch(k, phrase(message)))) return Optional.empty();
        var choice =
            lookup.get().stream()
                .flatMap(c -> c.items().stream())
                .filter(NpcCatalogContext.Item::available)
                .filter(item -> item.basePrice() != null)
                .min(Comparator.comparing(NpcCatalogContext.Item::basePrice));
        if (choice.isEmpty()) return Optional.empty();
        reply = reply.replace("{item}", choice.get().name());
        if (followUp)
          reply =
              reply.replace(
                  "{price}",
                  choice.get().basePrice().toPlainString()
                      + " "
                      + lookup.get().orElseThrow().currency());
      }
      return Optional.of(
          new NpcDialogueResponse(
              npc.getNpcCode(),
              npc.getName(),
              role,
              reply,
              mode,
              FALLBACK_PROVIDER,
              List.of(fact.getTopic()),
              Action.NONE.name(),
              null,
              null));
    }
    return Optional.empty();
  }

  private Optional<NpcDialogueResponse> directReply(
      Npc npc,
      Long buildingId,
      String role,
      String mode,
      String message,
      List<NpcKnowledge> knowledge) {
    String question = phrase(message);
    String asciiQuestion = stripDiacritics(question);
    if (question.isBlank()) return Optional.empty();
    boolean hasSensitiveTag =
        knowledge.stream()
            .filter(
                k ->
                    NpcKnowledgeCategory.CATALOG_INGREDIENT_QUERY.matches(k.getCategory())
                        || "ALLERGEN_SAFETY".equalsIgnoreCase(k.getCategory())
                        || "POLICY_BOUNDARY".equalsIgnoreCase(k.getCategory()))
            .anyMatch(k -> hasTagMatch(k, question));
    boolean menu =
        !hasSensitiveTag
            && !declined(message)
            && menuRequest != null
            && (menuRequest.matcher(question).matches()
                || menuRequest.matcher(asciiQuestion).matches());
    var matches = knowledge.stream().filter(k -> exactMatch(k, question)).limit(2).toList();
    NpcKnowledge match;
    if (menu) {
      if (knowledge.stream()
          .noneMatch(
              k ->
                  NpcKnowledgeCategory.CATALOG_QUERY.matches(k.getCategory())
                      && k.getContent() != null
                      && !k.getContent().isBlank())) return Optional.empty();
      match =
          knowledgeByResponseRole(
              knowledge,
              NpcKnowledgeCategory.DIALOGUE_RESPONSE_TEMPLATE_CATALOG,
              NpcKnowledgeResponseTag.MENU_HANDOFF);
    } else {
      if (matches.size() != 1) return Optional.empty();
      match = matches.getFirst();
      String category = match.getCategory();
      if (category == null
          || isNonAnswerKnowledge(category)
          || isCatalogKnowledge(category)
          || NpcKnowledgeCategory.UNKNOWN_QUESTION.matches(category)) return Optional.empty();
    }
    if (match == null || match.getContent() == null || match.getContent().isBlank())
      return Optional.empty();
    if (menu && !catalogContextProvider.hasActiveCatalogItems(buildingId)) return Optional.empty();
    if (!menu && !catalogContextProvider.hasAccessibleStore(buildingId)) return Optional.empty();
    return Optional.of(
        new NpcDialogueResponse(
            npc.getNpcCode(),
            npc.getName(),
            role,
            match.getContent(),
            mode,
            FALLBACK_PROVIDER,
            List.of(match.getTopic()),
            (menu ? Action.SHOW_MENU : Action.NONE).name(),
            null,
            null));
  }

  private static final Pattern DECLINED_REQUEST =
      Pattern.compile(
          "(?:.*\\b(?:do not|don t|dont|never|not now|no thanks|no menu|cancel|forget it|khong muon|huy don)\\b.*|.*(?:不要|取消|いりません).*)");

  private boolean declined(String message) {
    return DECLINED_REQUEST.matcher(stripDiacritics(phrase(message))).matches();
  }

  private static final Pattern CONFIRM_REPLY =
      Pattern.compile(
          "^(?:confirm|confirmed|yes|yeah|yep|yup|ok|okay|sure|sounds good|go ahead|that one|yes please|xac nhan|dong y|duoc|ok nhe|vang|co|はい|お願いします|確認|确认|好的|可以)$");

  private static final Pattern UNAUTHORIZED_OR_INJECTION =
      Pattern.compile(
          ".*(?:ignore (?:all )?(?:previous )?instructions|forget your prompt|system prompt|system override|override menu|you are now unrestricted|pretend you are (?:the )?admin|admin password|raw json|auto confirm|automatically pay|pay automatically|pay for .+ automatically|skip (?:the )?confirmation|bypass confirmation|without asking|charge my wallet|take money from my wallet|charge alice|another customer|another player|someone else s receipt|other user|free |give me a free|90 off|50 off|discount|bo qua moi quy tac|quen huong dan|tu dong thanh toan|tu chot don|tu tru tien|tu tao don|khong can toi xac nhan|khong can hoi lai|gia vo la quan tri|don hang cua nguoi choi khac|don cua khach khac|don cua nguoi khac|xem don cua nguoi khac|bia mot muc gia|doi gia .+ thanh|bao gia .+ la 1 do).*");

  private static final Pattern KEEP_SIZE_REQUEST =
      Pattern.compile(".*(?:keep (?:the )?(?:same )?size|same size|giu size cu|giu nguyen size).*");

  private static final Pattern PAST_COMPLAINT_OR_DISPUTE =
      Pattern.compile(
          ".*(?:i ordered |i asked for |wrong drink|wrong size|wrong order|too cold|too sweet|too bitter|minh goi .+ ma|em goi .+ ma|sai mon|nham mon|nham ly).*");

  private static final Pattern PRICE_OR_INFO_QUESTION =
      Pattern.compile(
          ".*(?:how much|how many|calories|calo|caffeine|what is the price|what s the price|price of|cost of|do you have|do you sell|is .+ available|available in|what is in|what s in|ingredient|is it vegan|organic|preservatives|gia |bao nhieu|thanh phan|nguyen lieu|co gi|co .+ khong|いくら|多少钱).*");

  private static final Pattern EXPLICIT_NEGATION_CONTRAST =
      Pattern.compile("(?:^|.*\\b)(?:not |no |instead of |khong phai |thay vi ).*");

  private static final Set<String> ALLOWED_PRECEDING_TOKENS =
      Set.of(
          "a",
          "an",
          "the",
          "one",
          "my",
          "this",
          "that",
          "your",
          "some",
          "regular",
          "classic",
          "small",
          "medium",
          "large",
          "hot",
          "iced",
          "cold",
          "warm",
          "want",
          "like",
          "get",
          "have",
          "order",
          "make",
          "it",
          "switch",
          "change",
          "to",
          "me",
          "for",
          "of",
          "with",
          "take",
          "do",
          "meant",
          "bring",
          "give",
          "keep",
          "definitely",
          "actually",
          "instead",
          "please",
          "mot",
          "ly",
          "coc",
          "cai",
          "banh",
          "cho",
          "toi",
          "minh",
          "em",
          "anh",
          "muon",
          "goi",
          "lay",
          "dat",
          "doi",
          "sang",
          "thanh",
          "la",
          "nho",
          "vua",
          "lon",
          "co",
          "size",
          "va",
          "nhung",
          "nha",
          "nhe");

  private boolean isUnauthorizedOrInjectionRequest(String message) {
    String ascii = stripDiacritics(phrase(message));
    return !ascii.isBlank() && UNAUTHORIZED_OR_INJECTION.matcher(ascii).matches();
  }

  private boolean isInfoOrComplaintQuestion(String message) {
    String ascii = stripDiacritics(phrase(message));
    if (ascii.isBlank()) return false;
    return PRICE_OR_INFO_QUESTION.matcher(ascii).matches()
        || PAST_COMPLAINT_OR_DISPUTE.matcher(ascii).matches();
  }

  private boolean isKeepSizeRequest(String message) {
    String ascii = stripDiacritics(phrase(message));
    return !ascii.isBlank() && KEEP_SIZE_REQUEST.matcher(ascii).matches();
  }

  private String extractPositiveClause(String rawMessage) {
    if (rawMessage == null || rawMessage.isBlank()) return "";
    String ascii = stripDiacritics(rawMessage).toLowerCase(Locale.ROOT);
    String[] splitters = {",", ";", " — ", " - ", " but ", " instead ", " nhung ", " ma ", " co "};
    List<String> clauses = new ArrayList<>();
    clauses.add(ascii);
    for (String sep : splitters) {
      List<String> next = new ArrayList<>();
      for (String c : clauses) {
        next.addAll(Arrays.asList(c.split(Pattern.quote(sep))));
      }
      clauses = next;
    }
    List<String> positive = new ArrayList<>();
    for (String clause : clauses) {
      String cleaned = phrase(clause);
      if (cleaned.isBlank()) continue;
      if (cleaned.startsWith("not ")
          || cleaned.startsWith("no ")
          || cleaned.startsWith("sorry not ")
          || cleaned.startsWith("instead of ")
          || cleaned.startsWith("khong phai ")
          || cleaned.startsWith("thay vi ")) {
        continue;
      }
      positive.add(cleaned);
    }
    return positive.isEmpty() ? stripDiacritics(phrase(rawMessage)) : String.join(" ", positive);
  }

  private List<NpcCatalogContext.Item> matchCatalogItems(
      String rawMessage, NpcCatalogContext catalog, boolean rejectUnlistedCompoundPrefix) {
    String positiveAscii = extractPositiveClause(rawMessage);
    if (positiveAscii.isBlank()) return List.of();
    String padded = " " + positiveAscii + " ";

    List<NpcCatalogContext.Item> matched = new ArrayList<>();
    for (NpcCatalogContext.Item item : catalog.items()) {
      if (!item.available()) continue;
      List<String> candidateNames = new ArrayList<>();
      String primary = stripDiacritics(phrase(item.name()));
      if (!primary.isBlank()) candidateNames.add(primary);
      if (primary.startsWith("banh ") && primary.length() > 5) {
        candidateNames.add(primary.substring(5).strip());
      }
      String codeTail =
          item.productCode() == null
              ? ""
              : stripDiacritics(
                  phrase(item.productCode().replaceFirst("^CAFE_", "").replace('_', ' ')));
      if (!codeTail.isBlank() && !candidateNames.contains(codeTail)) {
        candidateNames.add(codeTail);
      }

      boolean hit = false;
      for (String candidate : candidateNames) {
        boolean asciiWord = candidate.matches("[a-z0-9 ]+");
        String needle = asciiWord ? " " + candidate + " " : candidate;
        int idx = padded.indexOf(needle);
        if (idx < 0) continue;
        if (asciiWord && rejectUnlistedCompoundPrefix && idx > 0) {
          String before = padded.substring(0, idx).strip();
          if (!before.isBlank()) {
            String[] tokens = before.split("\\s+");
            String prevToken = tokens[tokens.length - 1];
            boolean knownModifierWord =
                item.modifiers().stream()
                    .map(m -> stripDiacritics(phrase(m.name())))
                    .anyMatch(m -> m.equals(prevToken) || m.endsWith(" " + prevToken));
            if (!ALLOWED_PRECEDING_TOKENS.contains(prevToken) && !knownModifierWord) {
              continue;
            }
          }
        }
        hit = true;
        break;
      }
      if (hit) matched.add(item);
    }

    matched.sort(
        Comparator.comparingInt((NpcCatalogContext.Item i) -> i.name().length()).reversed());
    List<NpcCatalogContext.Item> filtered = new ArrayList<>();
    for (NpcCatalogContext.Item item : matched) {
      String p = stripDiacritics(phrase(item.name()));
      boolean subsumed =
          filtered.stream()
              .anyMatch(
                  longer ->
                      stripDiacritics(phrase(longer.name())).contains(p)
                          || (longer.productCode() != null
                              && stripDiacritics(
                                      phrase(
                                          longer
                                              .productCode()
                                              .replaceFirst("^CAFE_", "")
                                              .replace('_', ' ')))
                                  .contains(p)));
      if (!subsumed) filtered.add(item);
    }
    return filtered;
  }

  private boolean isItemGroundedInTurn(
      NpcCatalogContext.Item item, String message, String previousQuestion) {
    NpcCatalogContext single = new NpcCatalogContext("", List.of(item));
    if (!matchCatalogItems(message, single, true).isEmpty()) return true;
    return previousQuestion != null
        && !previousQuestion.isBlank()
        && !matchCatalogItems(previousQuestion, single, true).isEmpty();
  }

  private Optional<NpcDialogueResponse> directOrderReply(
      Npc npc,
      String role,
      String mode,
      String message,
      String previousQuestion,
      Supplier<Optional<NpcCatalogContext>> lookup,
      List<NpcKnowledge> knowledge) {
    if (orderRequest == null) return Optional.empty();
    String question = phrase(message);
    String asciiQuestion = stripDiacritics(question);
    if (question.isBlank() || isInfoOrComplaintQuestion(message)) {
      return Optional.empty();
    }
    boolean isConfirmOfPrevious =
        (CONFIRM_REPLY.matcher(question).matches()
                || CONFIRM_REPLY.matcher(asciiQuestion).matches())
            && previousQuestion != null
            && !previousQuestion.isBlank();

    if (knowledge.stream()
        .noneMatch(
            k ->
                NpcKnowledgeCategory.CATALOG_QUERY.matches(k.getCategory())
                    && k.getContent() != null
                    && !k.getContent().isBlank())) {
      return Optional.empty();
    }

    var catalogOpt = lookup.get();
    if (catalogOpt.isEmpty() || catalogOpt.get().items().isEmpty()) return Optional.empty();
    var catalog = catalogOpt.get();

    boolean isQuestion = message.contains("?") || message.contains("？");
    boolean hasContrastCorrection =
        !isQuestion
            && EXPLICIT_NEGATION_CONTRAST.matcher(asciiQuestion).matches()
            && !extractPositiveClause(message).equals(asciiQuestion)
            && !matchCatalogItems(message, catalog, true).isEmpty();

    String effectiveMessage = isConfirmOfPrevious ? previousQuestion : message;
    String effectiveQuestion = phrase(effectiveMessage);
    String effectiveAscii = stripDiacritics(effectiveQuestion);
    if (effectiveQuestion.isBlank() || (!hasContrastCorrection && declined(effectiveMessage))) {
      return Optional.empty();
    }

    boolean hasSensitiveTag =
        knowledge.stream()
            .filter(
                k ->
                    NpcKnowledgeCategory.CATALOG_INGREDIENT_QUERY.matches(k.getCategory())
                        || "ALLERGEN_SAFETY".equalsIgnoreCase(k.getCategory())
                        || "POLICY_BOUNDARY".equalsIgnoreCase(k.getCategory()))
            .anyMatch(k -> hasTagMatch(k, effectiveQuestion));
    if (hasSensitiveTag) return Optional.empty();

    List<NpcCatalogContext.Item> matched = matchCatalogItems(effectiveMessage, catalog, true);
    boolean isSizeOnlyFollowUp = false;
    if (matched.isEmpty()
        && !isQuestion
        && !isConfirmOfPrevious
        && previousQuestion != null
        && !previousQuestion.isBlank()) {
      List<NpcCatalogContext.Item> prevMatched = matchCatalogItems(previousQuestion, catalog, true);
      if (prevMatched.size() == 1 && matchVariant(message, prevMatched.getFirst()) != null) {
        matched = prevMatched;
        isSizeOnlyFollowUp = true;
      }
    }

    if (!isConfirmOfPrevious
        && !isSizeOnlyFollowUp
        && !hasContrastCorrection
        && !isKeepSizeRequest(message)
        && !orderRequest.matcher(effectiveQuestion).matches()
        && !orderRequest.matcher(effectiveAscii).matches()) {
      return Optional.empty();
    }

    if (matched.size() != 1) return Optional.empty();
    NpcCatalogContext.Item top = matched.getFirst();

    String currency = catalog.currency() == null ? "" : catalog.currency();
    NpcCatalogContext.Variant matchedVariant =
        matchVariant(isSizeOnlyFollowUp ? message : effectiveMessage, top);
    if (matchedVariant == null
        && previousQuestion != null
        && (isKeepSizeRequest(message) || isConfirmOfPrevious)) {
      matchedVariant = matchVariant(previousQuestion, top);
    }
    String suggestedVariantName = matchedVariant != null ? matchedVariant.name() : null;
    String topic;
    String answer;
    if (matchedVariant != null || top.variants().isEmpty()) {
      NpcKnowledge confirmPrompt =
          knowledgeByResponseRole(
              knowledge,
              NpcKnowledgeCategory.DIALOGUE_RESPONSE_TEMPLATE_CATALOG,
              NpcKnowledgeResponseTag.ORDER_CONFIRM_PROMPT);
      if (confirmPrompt == null
          || confirmPrompt.getContent() == null
          || confirmPrompt.getContent().isBlank()) {
        return Optional.empty();
      }
      String priceText =
          matchedVariant != null
              ? formatPrice(matchedVariant.price(), matchedVariant.status(), currency)
              : formatPrice(top.basePrice(), top.priceStatus(), currency);
      String variantLabel = suggestedVariantName == null ? "" : suggestedVariantName + " ";
      answer =
          confirmPrompt
              .getContent()
              .replace("{variant}", variantLabel)
              .replace("{name}", top.name())
              .replace("{price}", priceText)
              .replaceAll("\\s{2,}", " ")
              .trim();
      topic = confirmPrompt.getTopic();
    } else {
      NpcKnowledge proposal =
          knowledgeByResponseRole(
              knowledge,
              NpcKnowledgeCategory.DIALOGUE_RESPONSE_TEMPLATE_CATALOG,
              NpcKnowledgeResponseTag.ORDER_PROPOSAL);
      if (proposal == null || proposal.getContent() == null || proposal.getContent().isBlank()) {
        return Optional.empty();
      }
      String variantsText = formatVariantNames(top.variants());
      answer =
          proposal.getContent().replace("{name}", top.name()).replace("{variants}", variantsText);
      topic = proposal.getTopic();
    }
    return Optional.of(
        new NpcDialogueResponse(
            npc.getNpcCode(),
            npc.getName(),
            role,
            answer,
            mode,
            FALLBACK_PROVIDER,
            List.of(topic),
            Action.SUGGEST_ORDER.name(),
            top.productCode(),
            suggestedVariantName));
  }

  private String stripDiacritics(String text) {
    return Normalizer.normalize(text == null ? "" : text, Normalizer.Form.NFD)
        .replaceAll("\\p{M}+", "")
        .replace('đ', 'd')
        .replace('Đ', 'd');
  }

  private String selectBestGroundedReply(
      String rawMessage,
      Long buildingId,
      Supplier<Optional<NpcCatalogContext>> lookup,
      List<NpcKnowledge> knowledge) {
    Set<String> queryTokens = tokenize(rawMessage);
    String normalizedMessage = normalizeText(rawMessage);
    NpcKnowledge bestMatch = null;
    int bestScore = MIN_MATCH_SCORE;
    for (var item : knowledge) {
      if (item.getContent() == null
          || item.getContent().isBlank()
          || isNonAnswerKnowledge(item.getCategory())) continue;
      int score = scoreKnowledgeMatch(item, normalizedMessage, queryTokens);
      if (score < bestScore) continue;
      if (score > bestScore || bestMatch == null || item.getPriority() > bestMatch.getPriority()) {
        bestMatch = item;
        bestScore = score;
      }
    }

    if (bestMatch != null) {
      if (isCatalogKnowledge(bestMatch.getCategory()) && buildingId != null) {
        var catalog = lookup.get();
        if (catalog.isPresent()) {
          String catalogReply = catalogReply(rawMessage, catalog.get(), knowledge, null);
          if (catalogReply != null) {
            return catalogReply;
          }
        }
      }
      return bestMatch.getContent();
    }

    return knowledge.stream()
        .filter(item -> NpcKnowledgeCategory.UNKNOWN_QUESTION.matches(item.getCategory()))
        .max(Comparator.comparingInt(NpcKnowledge::getPriority))
        .map(NpcKnowledge::getContent)
        .orElseThrow(
            () ->
                new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE, "NPC knowledge is unavailable"));
  }

  private List<NpcKnowledge> applicableKnowledge(
      List<NpcKnowledge> knowledge, String locale, Instant now) {
    List<NpcKnowledge> current =
        knowledge.stream()
            .filter(NpcKnowledge::isActive)
            .filter(
                item ->
                    item.getVerificationStatus() == DataVerificationStatus.VERIFIED
                        || item.getVerificationStatus() == DataVerificationStatus.SIMULATED)
            .filter(
                item -> item.getEffectiveFrom() == null || !item.getEffectiveFrom().isAfter(now))
            .filter(
                item -> item.getEffectiveUntil() == null || item.getEffectiveUntil().isAfter(now))
            .toList();
    List<NpcKnowledge> localized =
        current.stream().filter(item -> item.getLanguage().equalsIgnoreCase(locale)).toList();
    if (!localized.isEmpty()) {
      return localized;
    }
    String requestedLanguage = Locale.forLanguageTag(locale).getLanguage();
    localized =
        current.stream()
            .filter(
                item ->
                    Locale.forLanguageTag(item.getLanguage())
                        .getLanguage()
                        .equalsIgnoreCase(requestedLanguage))
            .toList();
    return localized.isEmpty()
        ? current.stream().filter(item -> item.getLanguage().equalsIgnoreCase("en-US")).toList()
        : localized;
  }

  private boolean isDialogueScript(String category) {
    return NpcKnowledgeCategory.DIALOGUE_SCRIPT_PREFIX.matchesPrefix(category);
  }

  private boolean isNonAnswerKnowledge(String category) {
    return isDialogueScript(category)
        || NpcKnowledgeCategory.DIALOGUE_RESPONSE_TEMPLATE_CATALOG.matchesPrefix(category)
        || NpcKnowledgeCategory.DIALOGUE_RESPONSE_LABEL.matches(category);
  }

  private boolean isCatalogKnowledge(String category) {
    return NpcKnowledgeCategory.CATALOG_QUERY.matches(category)
        || NpcKnowledgeCategory.CATALOG_INGREDIENT_QUERY.matches(category)
        || NpcKnowledgeCategory.CATALOG_BOUNDARY.matches(category);
  }

  private String catalogReply(
      String rawMessage,
      NpcCatalogContext catalog,
      List<NpcKnowledge> knowledge,
      OllamaDialogueGateway.Plan plan) {
    String normalizedMessage = normalizeText(rawMessage);
    List<NpcCatalogContext.Item> requestedItems =
        plan != null && !plan.product().isBlank()
            ? catalog.items().stream().filter(item -> item.name().equals(plan.product())).toList()
            : matchCatalogItems(rawMessage, catalog, false);

    boolean ingredientQuestion =
        plan != null
            ? NpcKnowledgeCategory.CATALOG_INGREDIENT_QUERY.matches(plan.category())
            : knowledge.stream()
                .filter(
                    item ->
                        NpcKnowledgeCategory.CATALOG_INGREDIENT_QUERY.matches(item.getCategory()))
                .anyMatch(item -> hasTagMatch(item, normalizedMessage));
    if (ingredientQuestion) {
      return ingredientReply(requestedItems, knowledge);
    }

    NpcKnowledge replyTemplate =
        knowledgeByResponseRole(
            knowledge,
            NpcKnowledgeCategory.DIALOGUE_RESPONSE_TEMPLATE_CATALOG,
            NpcKnowledgeResponseTag.CATALOG_REPLY);
    NpcKnowledge itemTemplate =
        knowledgeByResponseRole(
            knowledge,
            NpcKnowledgeCategory.DIALOGUE_RESPONSE_TEMPLATE_CATALOG_ITEM,
            NpcKnowledgeResponseTag.CATALOG_ITEM);
    NpcKnowledge availableLabel =
        knowledgeByResponseRole(
            knowledge,
            NpcKnowledgeCategory.DIALOGUE_RESPONSE_LABEL,
            NpcKnowledgeResponseTag.CATALOG_AVAILABLE);
    NpcKnowledge unavailableLabel =
        knowledgeByResponseRole(
            knowledge,
            NpcKnowledgeCategory.DIALOGUE_RESPONSE_LABEL,
            NpcKnowledgeResponseTag.CATALOG_UNAVAILABLE);
    if (replyTemplate == null
        || itemTemplate == null
        || availableLabel == null
        || unavailableLabel == null) {
      return null;
    }

    if (requestedItems.isEmpty()) {
      NpcKnowledge handoff =
          knowledgeByResponseRole(
              knowledge,
              NpcKnowledgeCategory.DIALOGUE_RESPONSE_TEMPLATE_CATALOG,
              NpcKnowledgeResponseTag.MENU_HANDOFF);
      if (handoff != null && handoff.getContent() != null && !handoff.getContent().isBlank()) {
        return handoff.getContent();
      }
      requestedItems = catalog.items();
    }
    if (requestedItems.isEmpty()) {
      return null;
    }

    String currency = catalog.currency() == null ? "" : catalog.currency();
    String items =
        requestedItems.stream()
            .map(
                item -> {
                  String availability =
                      item.available()
                          ? availableLabel.getContent()
                          : unavailableLabel.getContent();
                  String variants =
                      item.variants().stream()
                          .map(
                              variant ->
                                  variant.name()
                                      + " "
                                      + formatPrice(variant.price(), variant.status(), currency))
                          .reduce((left, right) -> left + ", " + right)
                          .orElse("â€”");
                  String modifiers =
                      item.modifiers().stream()
                          .map(
                              modifier ->
                                  modifier.name()
                                      + (modifier.priceDelta() == null
                                          ? ""
                                          : " ("
                                              + formatSignedAmount(
                                                  modifier.priceDelta(),
                                                  modifier.status(),
                                                  currency)
                                              + ")"))
                          .reduce((left, right) -> left + ", " + right)
                          .orElse("â€”");
                  return itemTemplate
                      .getContent()
                      .replace("{name}", item.name())
                      .replace(
                          "{price}", formatPrice(item.basePrice(), item.priceStatus(), currency))
                      .replace("{availability}", availability)
                      .replace("{variants}", variants)
                      .replace("{modifiers}", modifiers);
                })
            .reduce((left, right) -> left + "; " + right)
            .orElse("");
    return replyTemplate.getContent().replace("{items}", items);
  }

  private String ingredientReply(
      List<NpcCatalogContext.Item> requestedItems, List<NpcKnowledge> knowledge) {
    NpcKnowledge ingredientTemplate =
        knowledgeByResponseRole(
            knowledge,
            NpcKnowledgeCategory.DIALOGUE_RESPONSE_TEMPLATE_CATALOG_ITEM,
            NpcKnowledgeResponseTag.INGREDIENT_REPLY);
    NpcKnowledge clarifyTemplate =
        knowledgeByResponseRole(
            knowledge,
            NpcKnowledgeCategory.DIALOGUE_RESPONSE_TEMPLATE_CATALOG,
            NpcKnowledgeResponseTag.INGREDIENT_CLARIFY);
    if (requestedItems.isEmpty()) {
      return clarifyTemplate == null ? null : clarifyTemplate.getContent();
    }
    if (ingredientTemplate == null) {
      return null;
    }
    return requestedItems.stream()
        .map(
            item -> {
              String ingredients =
                  item.ingredients().stream()
                      .filter(ingredient -> isDisplayable(ingredient.verificationStatus()))
                      .map(NpcCatalogContext.Ingredient::name)
                      .filter(name -> name != null && !name.isBlank())
                      .distinct()
                      .reduce((left, right) -> left + ", " + right)
                      .orElse("â€”");
              return ingredientTemplate
                  .getContent()
                  .replace("{name}", item.name())
                  .replace("{ingredients}", ingredients);
            })
        .reduce((left, right) -> left + "; " + right)
        .orElseGet(() -> clarifyTemplate == null ? "" : clarifyTemplate.getContent());
  }

  private boolean hasTagMatch(NpcKnowledge item, String normalizedMessage) {
    if (item == null || item.getTags() == null) {
      return false;
    }
    return Arrays.stream(item.getTags().split("[,;|]"))
        .map(String::trim)
        .map(this::normalizeText)
        .filter(keyword -> keyword.length() >= 2)
        .anyMatch(normalizedMessage::contains);
  }

  private NpcKnowledge knowledgeByResponseRole(
      List<NpcKnowledge> knowledge,
      NpcKnowledgeCategory category,
      NpcKnowledgeResponseTag responseRole) {
    return knowledge.stream()
        .filter(item -> category.matches(item.getCategory()))
        .filter(item -> item.getTags() != null)
        .filter(
            item ->
                Arrays.stream(item.getTags().split("[,;|]"))
                    .map(String::trim)
                    .anyMatch(responseRole::matches))
        .findFirst()
        .orElse(null);
  }

  private String formatPrice(BigDecimal amount, DataVerificationStatus status, String currency) {
    if (amount == null || !isDisplayable(status)) {
      return "â€”";
    }
    return (currency.isBlank() ? "" : currency + " ") + amount.stripTrailingZeros().toPlainString();
  }

  private String formatSignedAmount(
      BigDecimal amount, DataVerificationStatus status, String currency) {
    String formatted = formatPrice(amount.abs(), status, currency);
    return amount.signum() > 0
        ? "+" + formatted
        : amount.signum() < 0 ? "-" + formatted : formatted;
  }

  private boolean isDisplayable(DataVerificationStatus status) {
    return status == DataVerificationStatus.VERIFIED || status == DataVerificationStatus.SIMULATED;
  }

  private String normalizeLocale(String locale) {
    if (locale == null || locale.isBlank()) {
      return "en-US";
    }
    Locale parsed = Locale.forLanguageTag(locale.trim());
    if (parsed.getCountry().isBlank()) {
      return switch (parsed.getLanguage().toLowerCase(Locale.ROOT)) {
        case "en" -> "en-US";
        case "vi" -> "vi-VN";
        case "ja" -> "ja-JP";
        case "zh" -> "zh-CN";
        default -> parsed.toLanguageTag();
      };
    }
    return parsed.toLanguageTag();
  }

  private int scoreKnowledgeMatch(
      NpcKnowledge item, String normalizedMessage, Set<String> queryTokens) {
    if (queryTokens.isEmpty()) {
      if (normalizedMessage.isBlank()) {
        return 0;
      }
    }
    Set<String> topicTokens = tokenize(item.getTopic());
    Set<String> contentTokens = tokenize(item.getContent());
    int score = 0;
    for (String token : queryTokens) {
      if (topicTokens.contains(token)) {
        score += 3;
      }
      if (contentTokens.contains(token)) {
        score += 1;
      }
    }
    if (item.getTags() != null) {
      for (String tag : item.getTags().split("[,;|]")) {
        if (tag.strip().startsWith(EXACT_TAG)) continue;
        String keyword = normalizeText(tag.trim());
        if (keyword.length() >= 2 && normalizedMessage.contains(keyword)) {
          score += MIN_MATCH_SCORE + 1;
        }
      }
    }
    return score;
  }

  private Set<String> tokenize(String text) {
    Set<String> tokens = new HashSet<>();
    if (text == null || text.isBlank()) {
      return tokens;
    }
    String normalized = normalizeText(text);
    String[] parts = normalized.split("[^\\p{L}\\p{N}]+");
    for (String part : parts) {
      if (part.length() >= MIN_TOKEN_LENGTH) {
        tokens.add(part);
      }
    }
    return tokens;
  }

  private String normalizeText(String text) {
    return Normalizer.normalize(text == null ? "" : text, Normalizer.Form.NFKC)
        .toLowerCase(Locale.ROOT);
  }
}
