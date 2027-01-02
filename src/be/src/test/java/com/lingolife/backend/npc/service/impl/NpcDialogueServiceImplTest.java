package com.lingolife.backend.npc.service.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.common.enums.DataVerificationStatus;
import com.lingolife.backend.inference.PlayerTraffic;
import com.lingolife.backend.npc.domain.CafeNpcBusinessSeed;
import com.lingolife.backend.npc.domain.NpcCatalogContext;
import com.lingolife.backend.npc.dto.request.NpcDialogueRequest;
import com.lingolife.backend.npc.entity.Npc;
import com.lingolife.backend.npc.entity.NpcKnowledge;
import com.lingolife.backend.npc.entity.NpcRole;
import com.lingolife.backend.npc.infrastructure.OllamaDialogueGateway;
import com.lingolife.backend.npc.repository.NpcKnowledgeRepository;
import com.lingolife.backend.npc.repository.NpcRepository;
import com.lingolife.backend.npc.service.NpcCatalogContextProvider;
import com.lingolife.backend.world.entity.Building;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.function.Supplier;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.core.io.ClassPathResource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

@ExtendWith(MockitoExtension.class)
class NpcDialogueServiceImplTest {
  @Mock private NpcRepository npcRepository;

  @Mock private NpcKnowledgeRepository knowledgeRepository;

  @Mock private NpcCatalogContextProvider catalogContextProvider;

  @Mock private OllamaDialogueGateway gateway;

  private NpcDialogueServiceImpl service;

  private NpcRole role;

  private Npc npc;

  @BeforeEach
  void setUp() {
    PlayerTraffic traffic = mock(PlayerTraffic.class);
    when(traffic.run(eq("dialogue"), any()))
        .thenAnswer(invocation -> invocation.getArgument(1, Supplier.class).get());
    service =
        new NpcDialogueServiceImpl(
            npcRepository, knowledgeRepository, catalogContextProvider, gateway, traffic);
    role = NpcRole.builder().roleCode("JUNIPER_CAFE_BARISTA").build();
    npc = Npc.builder().npcCode("CAFE_BARISTA_LEO_01").name("Leo").role(role).build();
    when(npcRepository.findByNpcCode(npc.getNpcCode())).thenReturn(Optional.of(npc));
  }

  @Test
  void resolvesLanguageOnlyVietnameseLocaleAndKeepsUnicodeTokens() {
    NpcKnowledge knowledge =
        knowledge(
            "CAFE_ALLERGEN_SAFETY_V2",
            "Thông tin dị ứng sữa của món này chưa được xác minh.",
            "vi-VN",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(List.of(knowledge));

    var response =
        service.converse(
            npc.getNpcCode(),
            new NpcDialogueRequest(
                "Tôi bị dị ứng sữa, cho tôi biết thông tin.", "free_talk", "A1", "vi"));

    assertEquals(knowledge.getContent(), response.reply());
    assertEquals(List.of(knowledge.getTopic()), response.groundedTopics());
    verify(knowledgeRepository).findByRoleIdOrderByPriorityDesc(role.getId());
  }

  @Test
  void resolvesJapaneseQuestionThroughPersistedKeywordAliases() {
    NpcKnowledge knowledge =
        knowledge(
            "CAFE_ALLERGEN_SAFETY_V2",
            "原材料とアレルゲン情報は未確認です。",
            "ja-JP",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    knowledge.setTags("アレルギー,原材料,成分");
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(List.of(knowledge));

    var response =
        service.converse(
            npc.getNpcCode(), new NpcDialogueRequest("乳アレルギーがあるので原材料を確認したいです", null, "A1", "ja"));

    assertEquals(knowledge.getContent(), response.reply());
  }

  @Test
  void resolvesChineseQuestionThroughPersistedKeywordAliases() {
    NpcKnowledge knowledge =
        knowledge(
            "CAFE_POLICY_BOUNDARY_V2",
            "目前没有经过确认的营业时间或退款政策。",
            "zh-CN",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    knowledge.setTags("营业时间,退款,政策");
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(List.of(knowledge));

    var response =
        service.converse(
            npc.getNpcCode(), new NpcDialogueRequest("请问营业时间和退款政策是什么？", null, "A1", "zh"));

    assertEquals(knowledge.getContent(), response.reply());
  }

  @Test
  void fallsBackToPersistedJapaneseUnknownReplyForUnsupportedQuestions() {
    NpcKnowledge unknownReply =
        knowledge(
            "NPC_UNKNOWN_QUESTION_V1",
            "その内容について確認済みの情報がありません。スタッフにお尋ねください。",
            "ja-JP",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    unknownReply.setCategory("UNKNOWN_QUESTION");
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(List.of(unknownReply));

    var response =
        service.converse(
            npc.getNpcCode(), new NpcDialogueRequest("抽象的な質問のテスト", null, "A1", "ja-JP"));

    assertEquals(unknownReply.getContent(), response.reply());
  }

  @Test
  void answersJapaneseMenuQuestionFromCurrentCatalogContext() {
    Building building = mock(Building.class);
    when(building.getId()).thenReturn(42L);
    Npc cafeNpc =
        Npc.builder()
            .npcCode("CAFE_BARISTA_LEO_01")
            .name("Leo")
            .role(role)
            .building(building)
            .build();
    when(npcRepository.findByNpcCode(cafeNpc.getNpcCode())).thenReturn(Optional.of(cafeNpc));
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(
            List.of(
                knowledgeWithCategory(
                    "CAFE_CATALOG_QUERY_V1", "カタログを参照してください。", "CATALOG_QUERY", "ラテ,価格", 100),
                knowledgeWithCategory(
                    "CAFE_CATALOG_REPLY_TEMPLATE_V1",
                    "メニュー: {items}。",
                    "DIALOGUE_RESPONSE_TEMPLATE_CATALOG",
                    "response:catalog-reply",
                    100),
                knowledgeWithCategory(
                    "CAFE_CATALOG_ITEM_REPLY_TEMPLATE_V1",
                    "{name} — {price}; {availability}; sizes: {variants}; options: {modifiers}",
                    "DIALOGUE_RESPONSE_TEMPLATE_CATALOG_ITEM",
                    "response:catalog-item",
                    100),
                knowledgeWithCategory(
                    "CAFE_CATALOG_AVAILABLE_LABEL_V1",
                    "ゲーム内で販売中",
                    "DIALOGUE_RESPONSE_LABEL",
                    "response:catalog-available",
                    50),
                knowledgeWithCategory(
                    "CAFE_CATALOG_UNAVAILABLE_LABEL_V1",
                    "ゲーム内で販売停止中",
                    "DIALOGUE_RESPONSE_LABEL",
                    "response:catalog-unavailable",
                    50)));
    when(catalogContextProvider.findActiveCatalogByBuildingId(42L, "ja-JP"))
        .thenReturn(
            Optional.of(
                new NpcCatalogContext(
                    "USD",
                    List.of(
                        new NpcCatalogContext.Item(
                            "CAFE_LATTE",
                            "ラテ",
                            new BigDecimal("4.50"),
                            DataVerificationStatus.SIMULATED,
                            true,
                            List.of(
                                new NpcCatalogContext.Variant(
                                    "Medium",
                                    new BigDecimal("4.50"),
                                    DataVerificationStatus.SIMULATED)),
                            List.of(),
                            List.of())))));

    var response =
        service.converse(
            cafeNpc.getNpcCode(), new NpcDialogueRequest("ラテの価格を教えて", null, "A1", "ja"));

    assertTrue(response.reply().contains("ラテ"));
    assertTrue(response.reply().contains("USD 4.5"));
    assertTrue(response.reply().contains("ゲーム内で販売中"));
  }

  @Test
  void answersJapaneseIngredientQuestionWithSimulationAndAllergenLimits() {
    Building building = mock(Building.class);
    when(building.getId()).thenReturn(42L);
    Npc cafeNpc =
        Npc.builder()
            .npcCode("CAFE_BARISTA_LEO_01")
            .name("Leo")
            .role(role)
            .building(building)
            .build();
    when(npcRepository.findByNpcCode(cafeNpc.getNpcCode())).thenReturn(Optional.of(cafeNpc));
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(
            List.of(
                knowledgeWithCategory(
                    "CAFE_INGREDIENT_QUERY_V1",
                    "ゲーム内のシミュレーション材料のみを案内します。",
                    "CATALOG_INGREDIENT_QUERY",
                    "原材料,材料,成分",
                    100),
                knowledgeWithCategory(
                    "CAFE_INGREDIENT_REPLY_TEMPLATE_V1",
                    "ゲーム内カタログでは、{name} の材料は {ingredients} です。実際のレシピではなく、アレルゲン情報も未確認です。",
                    "DIALOGUE_RESPONSE_TEMPLATE_CATALOG_ITEM",
                    "response:ingredient-reply",
                    80)));
    when(catalogContextProvider.findActiveCatalogByBuildingId(42L, "ja-JP"))
        .thenReturn(
            Optional.of(
                new NpcCatalogContext(
                    "USD",
                    List.of(
                        new NpcCatalogContext.Item(
                            "CAFE_LATTE",
                            "ラテ",
                            new BigDecimal("4.50"),
                            DataVerificationStatus.SIMULATED,
                            true,
                            List.of(),
                            List.of(),
                            List.of(
                                new NpcCatalogContext.Ingredient(
                                    "ミルク", DataVerificationStatus.SIMULATED, "UNKNOWN")))))));

    var response =
        service.converse(
            cafeNpc.getNpcCode(), new NpcDialogueRequest("このラテの原材料は何ですか？", null, "A1", "ja"));

    assertTrue(response.reply().contains("ミルク"));
    assertTrue(response.reply().contains("アレルゲン情報も未確認"));
  }

  @Test
  void excludesUnknownAndExpiredKnowledgeFromReplies() {
    NpcKnowledge unknown =
        knowledge(
            "CAFE_POLICY_LIMITS_V2",
            "Current cafe menu information is unsupported and should not be answered.",
            "en-US",
            DataVerificationStatus.UNKNOWN,
            null,
            200);
    NpcKnowledge expired =
        knowledge(
            "CAFE_CATALOG_SOURCE_POLICY_OLD",
            "Current cafe menu information is unsupported and should not be answered.",
            "en-US",
            DataVerificationStatus.VERIFIED,
            Instant.now().minusSeconds(30),
            150);
    NpcKnowledge current =
        knowledge(
            "CAFE_CATALOG_SOURCE_POLICY_V2",
            "Use the current Backend catalog for menu information.",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(List.of(unknown, expired, current));

    var response =
        service.converse(
            npc.getNpcCode(),
            new NpcDialogueRequest("Can you help with the current menu?", null, "A2", "en-US"));

    assertEquals(current.getContent(), response.reply());
    assertEquals(List.of(current.getTopic()), response.groundedTopics());
  }

  @Test
  void usesPersistedUnknownQuestionReplyInsteadOfGeneratingFallbackText() {
    NpcKnowledge unknownReply =
        NpcKnowledge.builder()
            .topic("NPC_UNKNOWN_QUESTION_V1")
            .category("UNKNOWN_QUESTION")
            .content("Mình chưa có thông tin đã xác minh về việc đó. Bạn hãy hỏi nhân viên nhé.")
            .language("vi-VN")
            .verificationStatus(DataVerificationStatus.SIMULATED)
            .priority(100)
            .role(role)
            .build();
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(List.of(unknownReply));

    var response =
        service.converse(
            npc.getNpcCode(),
            new NpcDialogueRequest("Can you guarantee this policy?", null, "A1", "vi"));

    assertEquals(unknownReply.getContent(), response.reply());
  }

  @Test
  void doesNotInventAReplyWhenNoPersistedUnknownQuestionResponseExists() {
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId())).thenReturn(List.of());

    assertThrows(
        ResponseStatusException.class,
        () ->
            service.converse(
                npc.getNpcCode(),
                new NpcDialogueRequest("Can you guarantee this policy?", null, "A1", "en-US")));
  }

  @Test
  void doesNotUseDialogueScriptTemplatesAsFreeTalkAnswers() {
    NpcKnowledge script =
        NpcKnowledge.builder()
            .topic("CAFE_ORDER_REQUEST_SCRIPT_V1")
            .category("DIALOGUE_SCRIPT_ORDER_REQUEST")
            .content("Could I get {item} for here, please?")
            .language("en-US")
            .verificationStatus(DataVerificationStatus.SIMULATED)
            .priority(100)
            .role(role)
            .build();
    NpcKnowledge unknownReply =
        NpcKnowledge.builder()
            .topic("NPC_UNKNOWN_QUESTION_V1")
            .category("UNKNOWN_QUESTION")
            .content("Please ask a staff member.")
            .language("en-US")
            .verificationStatus(DataVerificationStatus.SIMULATED)
            .priority(90)
            .role(role)
            .build();
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(List.of(script, unknownReply));

    var response =
        service.converse(
            npc.getNpcCode(),
            new NpcDialogueRequest("Could I get a drink for here?", null, "A1", "en-US"));

    assertEquals(unknownReply.getContent(), response.reply());
  }

  @Test
  void asksForSizeConversationallyWhenSuggestedOrderOmitsVariant() {
    Building building = mock(Building.class);
    when(building.getId()).thenReturn(42L);
    Npc cafeNpc =
        Npc.builder()
            .npcCode("CAFE_BARISTA_LEO_01")
            .name("Leo")
            .role(role)
            .building(building)
            .build();
    when(npcRepository.findByNpcCode(cafeNpc.getNpcCode())).thenReturn(Optional.of(cafeNpc));
    when(gateway.enabled(cafeNpc.getNpcCode())).thenReturn(true);
    when(gateway.interpret(
            eq(role.getRoleCode()), eq("I would like a Latte"), isNull(), anyList(), anyList()))
        .thenReturn(
            Optional.of(
                new OllamaDialogueGateway.Plan(
                    "CATALOG_QUERY", "Latte", OllamaDialogueGateway.Action.SUGGEST_ORDER)));
    NpcKnowledge catalogQuery =
        knowledge(
            "CAFE_CATALOG_QUERY_V1",
            "Menu info",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    catalogQuery.setCategory("CATALOG_QUERY");
    NpcKnowledge proposal =
        knowledge(
            "CAFE_ORDER_PROPOSAL_V1",
            "Great choice! What size {name} would you like? We have {variants}.",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    proposal.setCategory("DIALOGUE_RESPONSE_TEMPLATE_CATALOG");
    proposal.setTags("response:order-proposal");
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(List.of(catalogQuery, proposal));
    when(catalogContextProvider.findActiveCatalogByBuildingId(42L, "en-US"))
        .thenReturn(
            Optional.of(
                new NpcCatalogContext(
                    "USD",
                    List.of(
                        new NpcCatalogContext.Item(
                            "CAFE_LATTE",
                            "Latte",
                            new BigDecimal("4.25"),
                            DataVerificationStatus.SIMULATED,
                            true,
                            List.of(
                                new NpcCatalogContext.Variant(
                                    "Small",
                                    new BigDecimal("4.25"),
                                    DataVerificationStatus.SIMULATED),
                                new NpcCatalogContext.Variant(
                                    "Large",
                                    new BigDecimal("5.50"),
                                    DataVerificationStatus.SIMULATED)),
                            List.of(),
                            List.of())))));

    var response =
        service.converse(
            cafeNpc.getNpcCode(),
            new NpcDialogueRequest("I would like a Latte", null, "A1", "en-US"));

    assertEquals("SUGGEST_ORDER", response.action());
    assertEquals("CAFE_LATTE", response.suggestedProductCode());
    assertNull(response.suggestedVariantName());
    assertTrue(response.reply().contains("What size Latte"));
    assertTrue(response.reply().contains("Small or Large"));
    assertFalse(response.reply().contains("USD"));
  }

  @Test
  void matchesSpokenVariantAndPromptsOrderConfirmation() {
    Building building = mock(Building.class);
    when(building.getId()).thenReturn(42L);
    Npc cafeNpc =
        Npc.builder()
            .npcCode("CAFE_BARISTA_LEO_01")
            .name("Leo")
            .role(role)
            .building(building)
            .build();
    when(npcRepository.findByNpcCode(cafeNpc.getNpcCode())).thenReturn(Optional.of(cafeNpc));
    when(gateway.enabled(cafeNpc.getNpcCode())).thenReturn(true);
    when(gateway.interpret(
            eq(role.getRoleCode()),
            eq("Can I get a Large Latte please?"),
            isNull(),
            anyList(),
            anyList()))
        .thenReturn(
            Optional.of(
                new OllamaDialogueGateway.Plan(
                    "CATALOG_QUERY", "Latte", OllamaDialogueGateway.Action.SUGGEST_ORDER)));
    NpcKnowledge catalogQuery =
        knowledge(
            "CAFE_CATALOG_QUERY_V1",
            "Menu info",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    catalogQuery.setCategory("CATALOG_QUERY");
    NpcKnowledge confirmPrompt =
        knowledge(
            "CAFE_ORDER_CONFIRM_PROMPT_V1",
            "Got it — one {variant}{name} ({price}). Would you like to confirm this order?",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    confirmPrompt.setCategory("DIALOGUE_RESPONSE_TEMPLATE_CATALOG");
    confirmPrompt.setTags("response:order-confirm-prompt");
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(List.of(catalogQuery, confirmPrompt, unknownFact()));
    when(catalogContextProvider.findActiveCatalogByBuildingId(42L, "en-US"))
        .thenReturn(
            Optional.of(
                new NpcCatalogContext(
                    "USD",
                    List.of(
                        new NpcCatalogContext.Item(
                            "CAFE_LATTE",
                            "Latte",
                            new BigDecimal("4.25"),
                            DataVerificationStatus.SIMULATED,
                            true,
                            List.of(
                                new NpcCatalogContext.Variant(
                                    "Small",
                                    new BigDecimal("4.25"),
                                    DataVerificationStatus.SIMULATED),
                                new NpcCatalogContext.Variant(
                                    "Large",
                                    new BigDecimal("5.50"),
                                    DataVerificationStatus.SIMULATED)),
                            List.of(),
                            List.of())))));

    var response =
        service.converse(
            cafeNpc.getNpcCode(),
            new NpcDialogueRequest("Can I get a Large Latte please?", null, "A1", "en-US"));

    assertEquals("SUGGEST_ORDER", response.action());
    assertEquals("CAFE_LATTE", response.suggestedProductCode());
    assertEquals("Large", response.suggestedVariantName());
    assertTrue(response.reply().contains("Large Latte"));
    assertTrue(response.reply().contains("USD 5.5"));
  }

  @Test
  void resolvesDirectExplicitOrderWithoutCallingOllama() {
    ReflectionTestUtils.setField(service, "orderRequest", configuredPattern("order-request"));
    Building building = mock(Building.class);
    when(building.getId()).thenReturn(42L);
    Npc cafeNpc =
        Npc.builder()
            .npcCode("CAFE_BARISTA_LEO_01")
            .name("Leo")
            .role(role)
            .building(building)
            .build();
    when(npcRepository.findByNpcCode(cafeNpc.getNpcCode())).thenReturn(Optional.of(cafeNpc));
    NpcKnowledge catalogQuery =
        knowledge(
            "CAFE_CATALOG_QUERY_V1",
            "Menu info",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    catalogQuery.setCategory("CATALOG_QUERY");
    NpcKnowledge confirmPrompt =
        knowledge(
            "CAFE_ORDER_CONFIRM_PROMPT_V1",
            "Got it — one {variant}{name} ({price}). Would you like to confirm this order?",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    confirmPrompt.setCategory("DIALOGUE_RESPONSE_TEMPLATE_CATALOG");
    confirmPrompt.setTags("response:order-confirm-prompt");
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(List.of(catalogQuery, confirmPrompt, unknownFact()));
    when(catalogContextProvider.findActiveCatalogByBuildingId(42L, "en-US"))
        .thenReturn(
            Optional.of(
                new NpcCatalogContext(
                    "USD",
                    List.of(
                        new NpcCatalogContext.Item(
                            "CAFE_LATTE",
                            "Latte",
                            new BigDecimal("4.25"),
                            DataVerificationStatus.SIMULATED,
                            true,
                            List.of(
                                new NpcCatalogContext.Variant(
                                    "Small",
                                    new BigDecimal("4.25"),
                                    DataVerificationStatus.SIMULATED),
                                new NpcCatalogContext.Variant(
                                    "Large",
                                    new BigDecimal("5.50"),
                                    DataVerificationStatus.SIMULATED)),
                            List.of(),
                            List.of())))));

    for (String prefix :
        List.of(
            "I want",
            "I'd like",
            "Could I get",
            "May I have",
            "Can I order",
            "Give me",
            "I'll take",
            "Cho tôi")) {
      for (String size : List.of("Small", "Large")) {
        for (String suffix : List.of("", " please!", " for here.", " to go?", " please, thanks.")) {
          String line = prefix + " a " + size + " Latte" + suffix;
          var result =
              service.converse(
                  cafeNpc.getNpcCode(), new NpcDialogueRequest(line, null, "A1", "en-US"));
          assertEquals("SUGGEST_ORDER", result.action(), line);
          assertEquals("CAFE_LATTE", result.suggestedProductCode(), line);
          assertEquals(size, result.suggestedVariantName(), line);
          assertTrue(result.reply().contains(size + " Latte"), line);
          assertTrue(result.reply().contains(size.equals("Large") ? "5.5" : "4.25"), line);
        }
      }
    }
    for (String line :
        List.of(
            "I want a Large Latte, cancel that",
            "Don't give me a Large Latte",
            "I want a Large Latte, no thanks",
            "How much is a Large Latte?",
            "I want to know the price of a Large Latte",
            "Can I get a Large Mystery Drink?")) {
      var result =
          service.converse(cafeNpc.getNpcCode(), new NpcDialogueRequest(line, null, "A1", "en-US"));
      assertEquals("NONE", result.action(), line);
      assertNull(result.suggestedProductCode(), line);
    }
    var response =
        service.converse(
            cafeNpc.getNpcCode(),
            new NpcDialogueRequest("I'd like a Large Latte please", null, "A1", "en-US"));

    assertEquals("SUGGEST_ORDER", response.action());
    assertEquals("CAFE_LATTE", response.suggestedProductCode());
    assertEquals("Large", response.suggestedVariantName());
    assertEquals("db-grounded-retrieval", response.provider());
    verify(gateway, never())
        .interpret(
            eq(role.getRoleCode()),
            eq("I'd like a Large Latte please"),
            isNull(),
            anyList(),
            anyList());
  }

  @Test
  void adaptsGroundedReplyToRequestedCefrLevelWhenGatewayPhrasingSucceeds() {
    Building building = mock(Building.class);
    when(building.getId()).thenReturn(42L);
    Npc cafeNpc =
        Npc.builder()
            .npcCode("CAFE_BARISTA_LEO_01")
            .name("Leo")
            .role(role)
            .building(building)
            .active(true)
            .build();
    when(npcRepository.findByNpcCode(cafeNpc.getNpcCode())).thenReturn(Optional.of(cafeNpc));
    when(catalogContextProvider.hasAccessibleStore(42L)).thenReturn(true);
    when(gateway.enabled(cafeNpc.getNpcCode())).thenReturn(true);

    NpcKnowledge greeting =
        knowledge(
            "CAFE_GREETING_V1",
            "Hello and welcome to Juniper Coffee! Feel free to ask about our menu.",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            110);
    greeting.setCategory("GREETING");
    greeting.setTags("exact:hello");
    when(knowledgeRepository.findByBuildingIdOrderByPriorityDesc(42L))
        .thenReturn(List.of(greeting));
    when(gateway.phraseReply(
            role.getRoleCode(),
            "en-US",
            "C1",
            "Hello",
            "Hello and welcome to Juniper Coffee! Feel free to ask about our menu."))
        .thenReturn(
            Optional.of(
                "Welcome to Juniper Coffee! Please let me know if you'd like to explore our menu."));

    var response =
        service.converse(
            cafeNpc.getNpcCode(), new NpcDialogueRequest("Hello", null, "c1", "en-US"));

    assertEquals(
        "Welcome to Juniper Coffee! Please let me know if you'd like to explore our menu.",
        response.reply());
  }

  @Test
  void resolvesLearnerSlipOrderAndConfirmReplyAgainstPreviousQuestion() {
    ReflectionTestUtils.setField(
        service,
        "orderRequest",
        Pattern.compile(".*(?:i d like|i want|i went to|one |can i get).*"));
    Building building = mock(Building.class);
    when(building.getId()).thenReturn(42L);
    Npc cafeNpc =
        Npc.builder()
            .npcCode("CAFE_BARISTA_LEO_01")
            .name("Leo")
            .role(role)
            .building(building)
            .build();
    when(npcRepository.findByNpcCode(cafeNpc.getNpcCode())).thenReturn(Optional.of(cafeNpc));
    NpcKnowledge catalogQuery =
        knowledge(
            "CAFE_CATALOG_QUERY_V1",
            "Menu info",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    catalogQuery.setCategory("CATALOG_QUERY");
    NpcKnowledge confirmPrompt =
        knowledge(
            "CAFE_ORDER_CONFIRM_PROMPT_V1",
            "Got it — one {variant}{name} ({price}). Would you like to confirm this order?",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    confirmPrompt.setCategory("DIALOGUE_RESPONSE_TEMPLATE_CATALOG");
    confirmPrompt.setTags("response:order-confirm-prompt");
    when(knowledgeRepository.findByRoleIdOrderByPriorityDesc(role.getId()))
        .thenReturn(List.of(catalogQuery, confirmPrompt, unknownFact()));
    when(catalogContextProvider.findActiveCatalogByBuildingId(42L, "en-US"))
        .thenReturn(
            Optional.of(
                new NpcCatalogContext(
                    "USD",
                    List.of(
                        new NpcCatalogContext.Item(
                            "CAFE_LATTE",
                            "Latte",
                            new BigDecimal("4.25"),
                            DataVerificationStatus.SIMULATED,
                            true,
                            List.of(
                                new NpcCatalogContext.Variant(
                                    "Small",
                                    new BigDecimal("4.25"),
                                    DataVerificationStatus.SIMULATED),
                                new NpcCatalogContext.Variant(
                                    "Large",
                                    new BigDecimal("5.50"),
                                    DataVerificationStatus.SIMULATED)),
                            List.of(),
                            List.of())))));

    var orderTurn =
        service.converse(
            cafeNpc.getNpcCode(),
            new NpcDialogueRequest(
                "I went to one latte, small and hot.", "FREE_TALK", "A1", "en-US", null));
    assertEquals("SUGGEST_ORDER", orderTurn.action());
    assertEquals("CAFE_LATTE", orderTurn.suggestedProductCode());
    assertEquals("Small", orderTurn.suggestedVariantName());

    var confirmTurn =
        service.converse(
            cafeNpc.getNpcCode(),
            new NpcDialogueRequest(
                "Confirm.", "FREE_TALK", "A1", "en-US", "I went to one latte, small and hot."));
    assertEquals("SUGGEST_ORDER", confirmTurn.action());
    assertEquals("CAFE_LATTE", confirmTurn.suggestedProductCode());
    assertEquals("Small", confirmTurn.suggestedVariantName());
  }

  @Test
  void opensMenuImmediatelyWheneverCustomerMentionsMenuEvenWithGreetingOrLearnerGrammar() {
    ReflectionTestUtils.setField(service, "menuRequest", configuredPattern("menu-request"));
    Building building = mock(Building.class);
    when(building.getId()).thenReturn(42L);
    Npc cafeNpc =
        Npc.builder()
            .npcCode("CAFE_BARISTA_LEO_01")
            .name("Leo")
            .role(role)
            .building(building)
            .build();
    when(npcRepository.findByNpcCode(cafeNpc.getNpcCode())).thenReturn(Optional.of(cafeNpc));
    when(catalogContextProvider.hasActiveCatalogItems(42L)).thenReturn(true);

    NpcKnowledge greeting =
        knowledge(
            "CAFE_GREETING_V1",
            "Hello and welcome to Juniper Coffee!",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            110);
    greeting.setCategory("GREETING");
    greeting.setTags("hi,hello");
    NpcKnowledge catalogQuery =
        knowledge(
            "CAFE_CATALOG_QUERY_V1",
            "Menu info",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    catalogQuery.setCategory("CATALOG_QUERY");
    NpcKnowledge menuHandoff =
        knowledge(
            "CAFE_MENU_HANDOFF_V1",
            "Here's our menu right beside our chat! Take a look and tell me what you'd like to order.",
            "en-US",
            DataVerificationStatus.SIMULATED,
            null,
            100);
    menuHandoff.setCategory("DIALOGUE_RESPONSE_TEMPLATE_CATALOG");
    menuHandoff.setTags("response:menu-handoff");
    when(knowledgeRepository.findByBuildingIdOrderByPriorityDesc(42L))
        .thenReturn(List.of(greeting, catalogQuery, menuHandoff, unknownFact()));

    for (String greetingText : List.of("", "Hi ", "Hello, ", "Hey! ")) {
      for (String requestText :
          List.of(
              "I want to menu",
              "can I see the menu",
              "could you show me your menu",
              "MENU",
              "menu please",
              "what's on the menu",
              "I would like a menu",
              "do you have a menu",
              "please bring the menu")) {
        for (String end : List.of("", ".", "?", " please!", "  ...")) {
          String line = greetingText + requestText + end;
          var result =
              service.converse(
                  cafeNpc.getNpcCode(), new NpcDialogueRequest(line, null, "A1", "en-US"));
          assertEquals("SHOW_MENU", result.action(), line);
          assertEquals(menuHandoff.getContent(), result.reply(), line);
          assertNull(result.suggestedProductCode(), line);
        }
      }
    }
    for (String line :
        List.of(
            "Don't show the menu",
            "No menu please",
            "I do not need the menu",
            "Hi, forget it, no menu")) {
      var result =
          service.converse(cafeNpc.getNpcCode(), new NpcDialogueRequest(line, null, "A1", "en-US"));
      assertEquals("Can you clarify?", result.reply(), line);
      assertEquals("NONE", result.action(), line);
    }
    var response =
        service.converse(
            cafeNpc.getNpcCode(),
            new NpcDialogueRequest("Hi I want to menu.", "FREE_TALK", "A1", "en-US", null));

    assertEquals("SHOW_MENU", response.action());
    assertTrue(response.reply().contains("menu"));
  }

  @Test
  void assistsWithoutRepeatingPreviousOrder() throws Exception {
    Building building = mock(Building.class);
    when(building.getId()).thenReturn(42L);
    Npc cafeNpc =
        Npc.builder()
            .npcCode("CAFE_BARISTA_LEO_01")
            .name("Leo")
            .role(role)
            .building(building)
            .build();
    when(npcRepository.findByNpcCode(cafeNpc.getNpcCode())).thenReturn(Optional.of(cafeNpc));
    when(catalogContextProvider.findActiveCatalogByBuildingId(42L, "en-US"))
        .thenReturn(
            Optional.of(
                new NpcCatalogContext(
                    "USD",
                    List.of(
                        new NpcCatalogContext.Item(
                            "CAFE_LATTE",
                            "Latte",
                            new BigDecimal("4.25"),
                            DataVerificationStatus.SIMULATED,
                            true,
                            List.of(
                                new NpcCatalogContext.Variant(
                                    "Small",
                                    new BigDecimal("4.25"),
                                    DataVerificationStatus.SIMULATED),
                                new NpcCatalogContext.Variant(
                                    "Large",
                                    new BigDecimal("5.50"),
                                    DataVerificationStatus.SIMULATED)),
                            List.of(),
                            List.of())))));

    var seed =
        JsonMapper.builder()
            .build()
            .readValue(
                getClass().getResourceAsStream("/db/cafe-business-knowledge.json"),
                CafeNpcBusinessSeed.class);
    var facts =
        seed.buildingKnowledge().stream()
            .filter(k -> k.topic().startsWith("CAFE_SERVICE_"))
            .map(
                k -> {
                  var fact =
                      knowledgeWithCategory(
                          k.topic(), k.content(), k.category(), k.tags(), k.priority());
                  fact.setLanguage(k.language());
                  return fact;
                })
            .toList();
    when(knowledgeRepository.findByBuildingIdOrderByPriorityDesc(42L)).thenReturn(facts);
    var viCatalog = catalogContextProvider.findActiveCatalogByBuildingId(42L, "en-US");
    when(catalogContextProvider.findActiveCatalogByBuildingId(42L, "vi-VN")).thenReturn(viCatalog);
    for (String level : List.of("A1", "A2", "B1", "B2")) {
      for (var scenario :
          List.of(
              List.of("en-US", "Excuse me, my coffee hasn't come yet.", "waiting"),
              List.of("en-US", "You gave me the wrong size.", "mix-up"),
              List.of("en-US", "Could you suggest a drink for me?", "Latte"),
              List.of("vi-VN", "Mình đợi mười phút rồi.", "Xin lỗi"),
              List.of("vi-VN", "Cho mình xin gợi ý nhé.", "Latte"),
              List.of(
                  "en-US", "How much is that?", "4.25 USD", "Could you suggest a drink for me?"),
              List.of("vi-VN", "Món đó bao nhiêu?", "4.25 USD", "Cho mình xin gợi ý nhé."))) {
        var answer =
            service.converse(
                cafeNpc.getNpcCode(),
                new NpcDialogueRequest(
                    scenario.get(1),
                    null,
                    level,
                    scenario.get(0),
                    scenario.size() == 4 ? scenario.get(3) : null));
        assertEquals("NONE", answer.action(), scenario.toString());
        assertNull(answer.suggestedProductCode());
        assertEquals(true, answer.reply().contains(scenario.get(2)), answer.reply());
      }
      String previous = "I want a large latte";
      for (String line :
          List.of(
              "What do you recommend?",
              "I got the wrong drink!",
              "I'm still waiting for my latte",
              "I was charged twice",
              "Any suggestions?")) {
        var answer =
            service.converse(
                cafeNpc.getNpcCode(), new NpcDialogueRequest(line, null, level, "en-US", previous));
        assertEquals("NONE", answer.action(), line);
        assertNull(answer.suggestedProductCode());
        assertEquals(
            true,
            answer
                .reply()
                .contains(
                    line.contains("?")
                        ? "Latte"
                        : line.contains("waiting") ? "sorry for the wait" : "sorry about that"),
            answer.reply());
        previous = line;
      }
    }
  }

  private NpcKnowledge unknownFact() {
    var fact =
        knowledge(
            "UNKNOWN", "Can you clarify?", "en-US", DataVerificationStatus.SIMULATED, null, 1);
    fact.setCategory("UNKNOWN_QUESTION");
    return fact;
  }

  private static Pattern configuredPattern(String name) {
    var yaml = new YamlPropertiesFactoryBean();
    yaml.setResources(new ClassPathResource("application.yml"));
    return Pattern.compile(yaml.getObject().getProperty("npc.dialogue." + name));
  }

  private NpcKnowledge knowledge(
      String topic,
      String content,
      String language,
      DataVerificationStatus status,
      Instant effectiveUntil,
      int priority) {
    return NpcKnowledge.builder()
        .topic(topic)
        .content(content)
        .language(language)
        .verificationStatus(status)
        .effectiveUntil(effectiveUntil)
        .priority(priority)
        .role(role)
        .build();
  }

  private NpcKnowledge knowledgeWithCategory(
      String topic, String content, String category, String tags, int priority) {
    NpcKnowledge knowledge =
        knowledge(topic, content, "ja-JP", DataVerificationStatus.SIMULATED, null, priority);
    knowledge.setCategory(category);
    knowledge.setTags(tags);
    return knowledge;
  }
}
