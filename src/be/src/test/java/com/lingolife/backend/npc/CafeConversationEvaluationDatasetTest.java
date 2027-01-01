package com.lingolife.backend.npc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class CafeConversationEvaluationDatasetTest {
  private final JsonMapper jsonMapper = JsonMapper.builder().build();

  @Test
  void evaluationDatasetHasDiverseBilingualExamplesWithRequiredContracts() throws IOException {
    String source =
        new ClassPathResource("cafe/conversation-evaluation.json")
            .getContentAsString(StandardCharsets.UTF_8);
    JsonNode root = jsonMapper.readTree(source);
    JsonNode examples = root.path("examples");

    assertEquals(156, examples.size());
    assertEquals(examples.size(), root.path("scenarioCount").asInt());
    assertEquals("JUNIPER_CAFE_DIALOGUE_EVALUATION_V1", root.path("datasetCode").asText());
    assertEquals(Map.of("en-US", 78L, "vi-VN", 78L), collectLocaleCounts(examples));

    Set<String> uniqueExamples = new HashSet<>();
    Set<String> cefrLevels = new HashSet<>();
    Set<String> intents = new HashSet<>();
    for (JsonNode example : examples) {
      assertNotNull(example.path("intent").asText(null));
      intents.add(example.path("intent").asText());
      cefrLevels.add(example.path("cefrLevel").asText());
      assertTrue(example.path("userUtterance").asText().length() > 5);
      assertTrue(example.path("alternativeUtterances").isArray());
      assertFalse(example.path("alternativeUtterances").isEmpty());
      assertTrue(example.path("requiredContext").isArray());
      assertTrue(example.path("requiredEntities").isArray());
      assertTrue(example.path("knowledgeReferences").isArray());
      assertTrue(example.path("expectedResponseBehavior").isTextual());
      assertTrue(example.path("requiredBusinessAction").isTextual());
      assertTrue(example.path("expectedFallback").isTextual());
      String key = example.path("locale").asText() + ":" + example.path("userUtterance").asText();
      assertTrue(uniqueExamples.add(key), "Duplicate utterance for locale: " + key);
    }
    assertEquals(Set.of("A1", "A2", "B1", "B2", "C1", "C2"), cefrLevels);
    assertEquals(26, intents.size());
  }

  private Map<String, Long> collectLocaleCounts(JsonNode examples) {
    Map<String, Long> counts = new java.util.HashMap<>();
    examples.forEach(example -> counts.merge(example.path("locale").asText(), 1L, Long::sum));
    return counts.entrySet().stream()
        .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
  }
}
