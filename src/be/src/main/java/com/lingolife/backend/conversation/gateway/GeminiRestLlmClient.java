package com.lingolife.backend.conversation.gateway;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lingolife.backend.conversation.config.LlmProperties;
import com.lingolife.backend.conversation.dto.request.LlmCoachRequest;
import com.lingolife.backend.conversation.dto.request.LlmTurnRequest;
import com.lingolife.backend.conversation.dto.response.ActionInvocationResponse;
import com.lingolife.backend.conversation.dto.response.GrammarCorrectionResponse;
import com.lingolife.backend.conversation.dto.response.LlmCoachResponse;
import com.lingolife.backend.conversation.dto.response.LlmTurnResponse;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Gemini REST gateway using Spring {@link RestClient} with low-latency {@code thinkingBudget=0} and
 * JSON mode. Automatically delegates to {@link RuleBasedFallbackLlmClient} when remote Gemini is
 * disabled ({@code LLM_PROVIDER=local} or blank {@code GEMINI_API_KEY}) or on upstream failure.
 */
@Component
public class GeminiRestLlmClient implements LlmClient {
  private static final Logger LOG = LoggerFactory.getLogger(GeminiRestLlmClient.class);
  private static final String PROVIDER_NAME = "gemini";
  private static final String API_KEY_HEADER = "x-goog-api-key";

  private final RestClient restClient;
  private final LlmProperties properties;
  private final PromptAssembler promptAssembler;
  private final RuleBasedFallbackLlmClient fallbackClient;
  private final ObjectMapper objectMapper;

  public GeminiRestLlmClient(
      @Qualifier("llmRestClient") RestClient restClient,
      LlmProperties properties,
      PromptAssembler promptAssembler,
      RuleBasedFallbackLlmClient fallbackClient,
      ObjectMapper objectMapper) {
    this.restClient = restClient;
    this.properties = properties;
    this.promptAssembler = promptAssembler;
    this.fallbackClient = fallbackClient;
    this.objectMapper = objectMapper;
  }

  @Override
  public LlmTurnResponse generateNpcTurn(LlmTurnRequest context) {
    if (!properties.isRemoteGeminiEnabled()) {
      return fallbackClient.generateNpcTurn(context);
    }
    try {
      JsonNode root =
          callGeminiJson(
              promptAssembler.buildNpcSystemInstruction(context),
              promptAssembler.buildConversationTranscript(context));
      return parseNpcReply(root, context.playerMessage());
    } catch (RuntimeException ex) {
      LOG.warn("Gemini NPC turn failed ({}); falling back to grounded rules", ex.getMessage());
      return fallbackClient.generateNpcTurn(context);
    }
  }

  @Override
  public LlmCoachResponse generateCoachAnswer(LlmCoachRequest context) {
    if (!properties.isRemoteGeminiEnabled()) {
      return fallbackClient.generateCoachAnswer(context);
    }
    try {
      JsonNode root =
          callGeminiJson(
              promptAssembler.buildCoachInstruction(context),
              promptAssembler.buildCoachQuestionPayload(context));
      return new LlmCoachResponse(
          textOrDefault(root, "answerVi", "Bạn có thể thử diễn đạt ngắn gọn và tự nhiên hơn."),
          textOrDefault(root, "naturalExampleEn", "Could you help me with this, please?"),
          textOrDefault(root, "pronunciationTip", ""),
          textOrDefault(root, "suggestedVocabWord", ""),
          textOrDefault(root, "suggestedVocabMeaningVi", ""),
          PROVIDER_NAME);
    } catch (RuntimeException ex) {
      LOG.warn("Gemini coach request failed ({}); falling back to local coach", ex.getMessage());
      return fallbackClient.generateCoachAnswer(context);
    }
  }

  private JsonNode callGeminiJson(String systemInstruction, String userContent) {
    String url = buildGenerateContentUrl();
    Map<String, Object> body = buildRequestBody(systemInstruction, userContent);
    String rawResponse =
        restClient
            .post()
            .uri(url)
            .header(API_KEY_HEADER, properties.apiKey())
            .contentType(MediaType.APPLICATION_JSON)
            .body(body)
            .retrieve()
            .body(String.class);
    return extractJsonPayload(rawResponse);
  }

  private String buildGenerateContentUrl() {
    String baseUrl = properties.apiUrl().replaceAll("/+$", "");
    return baseUrl + "/models/" + properties.model() + ":generateContent";
  }

  private Map<String, Object> buildRequestBody(String systemInstruction, String userContent) {
    Map<String, Object> generationConfig = new LinkedHashMap<>();
    generationConfig.put("temperature", properties.effectiveTemperature());
    generationConfig.put("maxOutputTokens", properties.effectiveMaxOutputTokens());
    generationConfig.put("responseMimeType", "application/json");
    if (properties.thinkingBudget() >= 0) {
      generationConfig.put("thinkingConfig", Map.of("thinkingBudget", properties.thinkingBudget()));
    }
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("system_instruction", Map.of("parts", List.of(Map.of("text", systemInstruction))));
    body.put(
        "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", userContent)))));
    body.put("generationConfig", generationConfig);
    return body;
  }

  private JsonNode extractJsonPayload(String rawResponse) {
    try {
      JsonNode envelope = objectMapper.readTree(rawResponse);
      String jsonText =
          envelope
              .path("candidates")
              .path(0)
              .path("content")
              .path("parts")
              .path(0)
              .path("text")
              .asText("");
      if (jsonText.isBlank()) {
        throw new IllegalStateException("Empty Gemini JSON text payload");
      }
      return objectMapper.readTree(jsonText);
    } catch (Exception ex) {
      throw new IllegalStateException("Failed to parse Gemini JSON response", ex);
    }
  }

  private LlmTurnResponse parseNpcReply(JsonNode root, String originalPlayerMessage) {
    String reply = textOrDefault(root, "reply", "Sure! Let me help you with that right away.");
    String translated = textOrDefault(root, "translatedContent", "");
    List<String> suggestions = readStringList(root.path("suggestedResponses"));
    List<String> objectives = readStringList(root.path("completedObjectiveCodes"));
    List<String> matchedVocab = readStringList(root.path("matchedVocabulary"));
    GrammarCorrectionResponse feedback =
        parseGrammarFeedback(root.path("grammarFeedback"), originalPlayerMessage);
    ActionInvocationResponse action = parseAction(root.path("action"));
    return new LlmTurnResponse(
        reply, translated, suggestions, feedback, action, objectives, matchedVocab, PROVIDER_NAME);
  }

  private GrammarCorrectionResponse parseGrammarFeedback(JsonNode fbNode, String originalMessage) {
    if (!fbNode.isObject()) {
      return new GrammarCorrectionResponse(false, originalMessage, originalMessage, null);
    }
    return new GrammarCorrectionResponse(
        fbNode.path("hasError").asBoolean(false),
        textOrDefault(fbNode, "originalText", originalMessage),
        textOrDefault(fbNode, "correctedText", originalMessage),
        textOrNull(fbNode, "explanation"));
  }

  private ActionInvocationResponse parseAction(JsonNode actionNode) {
    if (!actionNode.isObject() || actionNode.path("actionCode").asText("").isBlank()) {
      return null;
    }
    String code = actionNode.path("actionCode").asText();
    Map<String, Object> params =
        actionNode.path("parameters").isObject()
            ? objectMapper.convertValue(
                actionNode.path("parameters"), new TypeReference<Map<String, Object>>() {})
            : Collections.emptyMap();
    return new ActionInvocationResponse(code, params);
  }

  private List<String> readStringList(JsonNode arrayNode) {
    if (!arrayNode.isArray()) {
      return List.of();
    }
    List<String> result = new ArrayList<>();
    for (JsonNode item : arrayNode) {
      String val = item.asText("").trim();
      if (!val.isBlank()) {
        result.add(val);
      }
    }
    return result;
  }

  private String textOrDefault(JsonNode node, String field, String fallback) {
    String value = node.path(field).asText("").trim();
    return value.isBlank() ? fallback : value;
  }

  private String textOrNull(JsonNode node, String field) {
    String value = node.path(field).asText("").trim();
    return value.isBlank() ? null : value;
  }
}
