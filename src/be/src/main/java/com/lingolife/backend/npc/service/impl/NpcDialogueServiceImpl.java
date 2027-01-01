package com.lingolife.backend.npc.service.impl;

import com.lingolife.backend.common.enums.DataVerificationStatus;
import com.lingolife.backend.npc.domain.NpcCatalogContext;
import com.lingolife.backend.npc.dto.request.NpcDialogueRequest;
import com.lingolife.backend.npc.dto.response.NpcDialogueResponse;
import com.lingolife.backend.npc.entity.Npc;
import com.lingolife.backend.npc.entity.NpcKnowledge;
import com.lingolife.backend.npc.enums.NpcKnowledgeCategory;
import com.lingolife.backend.npc.enums.NpcKnowledgeResponseTag;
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
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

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

  @Override
  @Transactional(readOnly = true)
  public NpcDialogueResponse converse(String npcCode, NpcDialogueRequest request) {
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
    knowledge = applicableKnowledge(knowledge, locale, Instant.now());
    String mode =
        request.mode() == null || request.mode().isBlank()
            ? DEFAULT_MODE
            : request.mode().trim().toUpperCase(Locale.ROOT);
    String roleCode = npc.getRole() != null ? npc.getRole().getRoleCode() : "UNKNOWN";
    List<String> topics = knowledge.stream().map(NpcKnowledge::getTopic).distinct().toList();
    String reply =
        selectBestGroundedReply(
            request.message(),
            npc.getBuilding() == null ? null : npc.getBuilding().getId(),
            locale,
            knowledge);

    return new NpcDialogueResponse(
        npc.getNpcCode(), npc.getName(), roleCode, reply, mode, FALLBACK_PROVIDER, topics);
  }

  private String selectBestGroundedReply(
      String rawMessage, Long buildingId, String locale, List<NpcKnowledge> knowledge) {
    Set<String> queryTokens = tokenize(rawMessage);
    String normalizedMessage = normalizeText(rawMessage);
    NpcKnowledge bestMatch =
        knowledge.stream()
            .filter(item -> item.getContent() != null && !item.getContent().isBlank())
            .filter(item -> !isNonAnswerKnowledge(item.getCategory()))
            .max(
                Comparator.comparingInt(
                        (NpcKnowledge item) ->
                            scoreKnowledgeMatch(item, normalizedMessage, queryTokens))
                    .thenComparingInt(NpcKnowledge::getPriority))
            .orElse(null);

    if (bestMatch != null
        && scoreKnowledgeMatch(bestMatch, normalizedMessage, queryTokens) >= MIN_MATCH_SCORE) {
      if (isCatalogKnowledge(bestMatch.getCategory()) && buildingId != null) {
        var catalog = catalogContextProvider.findActiveCatalogByBuildingId(buildingId, locale);
        if (catalog.isPresent()) {
          String catalogReply = catalogReply(rawMessage, catalog.get(), knowledge);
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
      String rawMessage, NpcCatalogContext catalog, List<NpcKnowledge> knowledge) {
    String normalizedMessage = normalizeText(rawMessage);
    List<NpcCatalogContext.Item> requestedItems =
        catalog.items().stream()
            .filter(
                item ->
                    normalizedMessage.contains(normalizeText(item.name()))
                        || normalizedMessage.contains(normalizeText(item.productCode())))
            .toList();

    boolean ingredientQuestion =
        knowledge.stream()
            .filter(item -> NpcKnowledgeCategory.CATALOG_INGREDIENT_QUERY.matches(item.getCategory()))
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
                          .orElse("—");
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
                          .orElse("—");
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
                      .orElse("—");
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
      return "—";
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
