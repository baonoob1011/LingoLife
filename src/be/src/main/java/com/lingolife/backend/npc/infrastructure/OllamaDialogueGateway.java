package com.lingolife.backend.npc.infrastructure;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.lingolife.backend.common.infrastructure.InferenceGate;
import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.atomic.AtomicLong;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Slf4j
@Component
public class OllamaDialogueGateway {
  public enum Action {
    NONE,
    NOD,
    SHAKE,
    SHOW_MENU,
    SUGGEST_ORDER
  }

  public record Plan(String category, String product, Action action) {}

  @Value("${npc.dialogue.url:}")
  private String url;

  @Value("${npc.dialogue.model:}")
  private String model;

  @Value("${npc.dialogue.staff:}")
  private Set<String> staff;

  private final String prompt = loadResource("npc-intent.txt");

  private final String replyPrompt = loadResource("npc-reply.txt");

  private static String loadResource(String path) {
    try {
      return new ClassPathResource(path).getContentAsString(StandardCharsets.UTF_8);
    } catch (IOException error) {
      throw new UncheckedIOException(error);
    }
  }

  @Value("${npc.dialogue.gpu-layers}")
  private int gpuLayers;

  @Value("${npc.dialogue.threads}")
  private int threads;

  @Value("${npc.dialogue.context}")
  private int context;

  @Value("${npc.dialogue.keep-alive}")
  private String keepAlive;

  @Value("${npc.dialogue.question-limit}")
  private int questionLimit;

  @Value("${npc.dialogue.previous-limit}")
  private int previousLimit;

  @Value("${npc.dialogue.product-limit}")
  private int productLimit;

  @Value("${npc.dialogue.name-limit}")
  private int nameLimit;

  @Value("${npc.dialogue.max-tokens}")
  private int maxTokens;

  @Value("${npc.dialogue.reply-max-tokens:96}")
  private int replyMaxTokens = 96;

  @Value("${npc.dialogue.cefr-phrasing-enabled:true}")
  private boolean cefrPhrasingEnabled = true;

  @Value("${npc.dialogue.concurrency}")
  private int concurrency;

  @Value("${npc.dialogue.queue-wait-ms:2500}")
  private long queueWaitMs = 2500L;

  @Value("${npc.dialogue.timeout-ms}")
  private int timeoutMs = 8000;

  @Value("${npc.dialogue.warm-up-enabled:false}")
  private boolean warmUpEnabled;

  @Value("${npc.dialogue.cache-size}")
  private int cacheSize;

  @Value("${npc.dialogue.cache-seconds}")
  private int cacheSeconds;

  private static final long WARMUP_COOLDOWN_MS = Duration.ofMinutes(5).toMillis();

  private final AtomicLong lastWarmUpMs = new AtomicLong(0L);

  @Value("${npc.dialogue.queue-capacity}")
  private int capacity = 12;

  private InferenceGate slots;

  private Cache<String, Plan> cache;

  private Cache<String, String> replyCache;

  private final JsonMapper json =
      JsonMapper.builder()
          .enable(
              DeserializationFeature.FAIL_ON_TRAILING_TOKENS,
              DeserializationFeature.FAIL_ON_READING_DUP_TREE_KEY)
          .build();

  private final HttpClient client =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();

  @PostConstruct
  void initialize() {
    slots = new InferenceGate("llm", concurrency, capacity, queueWaitMs);
    cache =
        Caffeine.newBuilder()
            .maximumSize(cacheSize)
            .expireAfterWrite(Duration.ofSeconds(cacheSeconds))
            .build();
    replyCache =
        Caffeine.newBuilder()
            .maximumSize(cacheSize)
            .expireAfterWrite(Duration.ofSeconds(cacheSeconds))
            .build();
  }

  public boolean enabled(String npcCode) {
    return configured() && staff.contains(npcCode);
  }

  @EventListener(ApplicationReadyEvent.class)
  void warmUpOnStartup() {
    warmUpAsync();
  }

  public void warmUpAsync() {
    if (!warmUpEnabled || !configured()) return;
    long now = System.currentTimeMillis();
    long previous = lastWarmUpMs.get();
    if (previous != 0L && now - previous < WARMUP_COOLDOWN_MS) return;
    if (!lastWarmUpMs.compareAndSet(previous, now)) return;
    Thread.ofVirtual().name("ollama-warmup").start(this::warmUp);
  }

  private void warmUp() {
    if (!slots.idleSlot()) {
      lastWarmUpMs.set(0);
      return;
    }
    try {
      var body =
          Map.of(
              "model",
              model,
              "stream",
              false,
              "think",
              false,
              "keep_alive",
              keepAlive,
              "options",
              Map.of(
                  "num_gpu",
                  gpuLayers,
                  "num_thread",
                  threads,
                  "num_ctx",
                  context,
                  "temperature",
                  0,
                  "num_predict",
                  1),
              "messages",
              List.of(Map.of("role", "user", "content", "ok")));
      var request =
          HttpRequest.newBuilder(URI.create(url))
              .timeout(Duration.ofSeconds(25))
              .header("Content-Type", "application/json")
              .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
              .build();
      var response = client.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() == 200) {
        JsonNode root = json.readTree(response.body());
        log.info(
            "NPC Ollama warm-up ready model={} loadNs={} totalNs={}",
            model,
            count(root, "load_duration"),
            count(root, "total_duration"));
      }
    } catch (InterruptedException interrupted) {
      Thread.currentThread().interrupt();
    } catch (IOException | RuntimeException unavailable) {
      log.debug("NPC Ollama warm-up skipped: {}", unavailable.getMessage());
    } finally {
      slots.release();
    }
  }

  private static String compact(String value, int limit) {
    if (value == null) return "";
    String trimmed = value.strip().replaceAll("\\s+", " ");
    return trimmed.substring(
        0,
        trimmed.offsetByCodePoints(
            0, Math.min(limit, trimmed.codePointCount(0, trimmed.length()))));
  }

  private static String digest(String value) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException impossible) {
      throw new IllegalStateException(impossible);
    }
  }

  public Optional<Plan> interpret(
      String role,
      String question,
      String previous,
      List<String> categories,
      List<String> products) {
    if (!configured() || categories.isEmpty()) return Optional.empty();
    try {
      var names =
          products.stream()
              .filter(n -> !n.isBlank() && n.length() <= nameLimit)
              .distinct()
              .limit(productLimit)
              .toList();
      var input = new TreeMap<String, Object>();
      input.put("role", role);
      input.put("categories", categories);
      input.put("products", names);
      String prior = compact(previous, previousLimit);
      String current = compact(question, questionLimit);
      input.put("previous", prior);
      input.put("question", current);
      String content = json.writeValueAsString(input);
      input.put("question", current.toLowerCase(Locale.ROOT));
      input.put("previous", prior.toLowerCase(Locale.ROOT));
      String hash = digest(json.writeValueAsString(input));
      Plan hit = cache.getIfPresent(hash);
      if (hit != null) {
        log.info("stage=llm cache=hit");
        return Optional.of(hit);
      }
      log.info("stage=llm cache=miss");
      if (!acquireSlot()) return Optional.empty();
      try {
        Plan cachedAfterWait = cache.getIfPresent(hash);
        if (cachedAfterWait != null) {
          log.info("stage=llm cache=hit");
          return Optional.of(cachedAfterWait);
        }
        var result = classify(content, categories, names);
        result.ifPresent(plan -> cache.put(hash, plan));
        return result;
      } finally {
        slots.release();
      }
    } catch (InterruptedException interrupted) {
      Thread.currentThread().interrupt();
      return Optional.empty();
    } catch (IOException | RuntimeException unavailable) {
      return Optional.empty();
    }
  }

  private boolean acquireSlot() throws InterruptedException {
    return slots.acquire();
  }

  public Optional<String> phraseReply(
      String role, String locale, String cefrLevel, String customerMessage, String groundedAnswer) {
    if (!cefrPhrasingEnabled
        || !configured()
        || cefrLevel == null
        || cefrLevel.isBlank()
        || groundedAnswer == null
        || groundedAnswer.isBlank()) {
      return Optional.empty();
    }
    try {
      String cleanLocale = compact(locale, 32);
      String cleanLevel = compact(cefrLevel, 8).toUpperCase(Locale.ROOT);
      String cleanAnswer = compact(groundedAnswer, 800);

      var cacheKeyInput = new TreeMap<String, Object>();
      cacheKeyInput.put("role", role);
      cacheKeyInput.put("locale", cleanLocale.toLowerCase(Locale.ROOT));
      cacheKeyInput.put("cefr_level", cleanLevel);
      cacheKeyInput.put("grounded_answer", cleanAnswer);
      String hash = digest(json.writeValueAsString(cacheKeyInput));

      String hit = replyCache.getIfPresent(hash);
      if (hit != null) {
        log.info("stage=llm cache=hit");
        return Optional.of(hit);
      }

      log.info("stage=llm cache=miss");
      if (!acquireSlot()) return Optional.empty();
      try {
        String cachedAfterWait = replyCache.getIfPresent(hash);
        if (cachedAfterWait != null) {
          log.info("stage=llm cache=hit");
          return Optional.of(cachedAfterWait);
        }

        var input = new TreeMap<String, Object>();
        input.put("role", role);
        input.put("locale", cleanLocale);
        input.put("cefr_level", cleanLevel);

        input.put("grounded_answer", cleanAnswer);
        var result = generateReply(json.writeValueAsString(input));
        result.ifPresent(reply -> replyCache.put(hash, reply));
        return result;
      } finally {
        slots.release();
      }
    } catch (InterruptedException interrupted) {
      Thread.currentThread().interrupt();
      return Optional.empty();
    } catch (IOException | RuntimeException unavailable) {
      return Optional.empty();
    }
  }

  private Optional<String> generateReply(String content) throws IOException, InterruptedException {
    var body =
        Map.of(
            "model",
            model,
            "stream",
            false,
            "think",
            false,
            "keep_alive",
            keepAlive,
            "options",
            Map.of(
                "num_gpu",
                gpuLayers,
                "num_thread",
                threads,
                "num_ctx",
                context,
                "temperature",
                0.3,
                "num_predict",
                replyMaxTokens),
            "messages",
            List.of(
                Map.of("role", "system", "content", replyPrompt),
                Map.of("role", "user", "content", content)));
    var request =
        HttpRequest.newBuilder(URI.create(url))
            .timeout(Duration.ofMillis(timeoutMs))
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
            .build();
    var response = client.send(request, HttpResponse.BodyHandlers.ofString());
    if (response.statusCode() != 200) return Optional.empty();
    JsonNode root = json.readTree(response.body());
    log.info(
        "NPC Ollama CEFR reply promptTokens={} outputTokens={} durationNs={}",
        count(root, "prompt_eval_count"),
        count(root, "eval_count"),
        count(root, "total_duration"));
    var message = root.path("message").path("content");
    if (!root.path("done").asBoolean(false)
        || !"stop".equals(root.path("done_reason").asString())
        || !message.isString()) {
      return Optional.empty();
    }
    String text = message.asString().strip().replaceAll("\\s+", " ");
    if (text.isBlank() || text.length() > 900) {
      return Optional.empty();
    }
    return Optional.of(text);
  }

  private boolean configured() {
    if (url.isBlank() || model.isBlank() || model.endsWith(":cloud") || model.endsWith("-cloud"))
      return false;
    try {
      var endpoint = URI.create(url);
      return endpoint.getHost() != null
          && "http".equals(endpoint.getScheme())
          && Set.of("127.0.0.1", "localhost", "[::1]").contains(endpoint.getHost())
          && endpoint.getUserInfo() == null;
    } catch (IllegalArgumentException invalid) {
      return false;
    }
  }

  private static Map<String, Object> choice(List<String> values) {
    return Map.of("type", "string", "enum", values);
  }

  private Optional<Plan> classify(String content, List<String> categories, List<String> names)
      throws IOException, InterruptedException {
    var products = new ArrayList<>(names);
    products.addFirst("");
    var schema =
        Map.of(
            "type",
            "object",
            "required",
            List.of("category", "product", "action"),
            "properties",
            Map.of(
                "category",
                choice(categories),
                "product",
                choice(products),
                "action",
                choice(Arrays.stream(Action.values()).map(Enum::name).toList())));
    var body =
        Map.of(
            "model",
            model,
            "stream",
            false,
            "think",
            false,
            "keep_alive",
            keepAlive,
            "options",
            Map.of(
                "num_gpu",
                gpuLayers,
                "num_thread",
                threads,
                "num_ctx",
                context,
                "temperature",
                0,
                "num_predict",
                maxTokens),
            "format",
            schema,
            "messages",
            List.of(
                Map.of("role", "system", "content", prompt),
                Map.of("role", "user", "content", content)));
    var request =
        HttpRequest.newBuilder(URI.create(url))
            .timeout(Duration.ofMillis(timeoutMs))
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
            .build();
    var response = client.send(request, HttpResponse.BodyHandlers.ofString());
    if (response.statusCode() != 200) return Optional.empty();
    JsonNode root = json.readTree(response.body());
    log.info(
        "NPC Ollama promptTokens={} outputTokens={} durationNs={}",
        count(root, "prompt_eval_count"),
        count(root, "eval_count"),
        count(root, "total_duration"));
    var message = root.path("message").path("content");
    if (!root.path("done").asBoolean(false)
        || !"stop".equals(root.path("done_reason").asString())
        || !message.isString()) return Optional.empty();
    var data = json.readTree(message.asString());
    if (!data.isObject()
        || data.size() != 3
        || !data.path("category").isString()
        || !data.path("product").isString()
        || !data.path("action").isString()) return Optional.empty();
    var plan =
        new Plan(
            data.path("category").asString(),
            data.path("product").asString(),
            Action.valueOf(data.path("action").asString()));
    if (!categories.contains(plan.category())
        || (!plan.product().isEmpty() && !names.contains(plan.product()))) return Optional.empty();
    if (plan.action() == Action.SUGGEST_ORDER && plan.product().isEmpty()
        || plan.action() == Action.SHOW_MENU && !plan.product().isEmpty()) return Optional.empty();
    return Optional.of(plan);
  }

  private static Long count(JsonNode usage, String field) {
    var value = usage.path(field);
    return value.isIntegralNumber() ? value.asLong() : null;
  }
}
