package com.lingolife.backend.npc.service.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.common.enums.DataVerificationStatus;
import com.lingolife.backend.npc.domain.NpcCatalogContext;
import com.lingolife.backend.npc.dto.request.NpcDialogueRequest;
import com.lingolife.backend.npc.entity.Npc;
import com.lingolife.backend.npc.entity.NpcKnowledge;
import com.lingolife.backend.npc.entity.NpcRole;
import com.lingolife.backend.npc.repository.NpcKnowledgeRepository;
import com.lingolife.backend.npc.repository.NpcRepository;
import com.lingolife.backend.npc.service.NpcCatalogContextProvider;
import com.lingolife.backend.world.entity.Building;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class NpcDialogueServiceImplTest {
  @Mock private NpcRepository npcRepository;

  @Mock private NpcKnowledgeRepository knowledgeRepository;

  @Mock private NpcCatalogContextProvider catalogContextProvider;

  private NpcDialogueServiceImpl service;

  private NpcRole role;

  private Npc npc;

  @BeforeEach
  void setUp() {
    service =
        new NpcDialogueServiceImpl(npcRepository, knowledgeRepository, catalogContextProvider);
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
