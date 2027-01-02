package com.lingolife.backend.npc.infrastructure;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class OllamaDialogueGatewayTest {

  private HttpServer server;

  private ExecutorService executor;

  @AfterEach
  void tearDown() {
    if (server != null) {
      server.stop(0);
    }
    if (executor != null) {
      executor.shutdownNow();
    }
  }

  @Test
  void queuesSecondConcurrentPlayerInsteadOfImmediateFallback() throws Exception {
    AtomicInteger calls = new AtomicInteger(0);
    CountDownLatch firstRequestEntered = new CountDownLatch(1);
    CountDownLatch allowFirstToFinish = new CountDownLatch(1);

    startStubOllama(
        () -> {
          int callNumber = calls.incrementAndGet();
          if (callNumber == 1) {
            firstRequestEntered.countDown();
            awaitLatch(allowFirstToFinish, 2000);
          }
          return "{\"done\":true,\"done_reason\":\"stop\",\"message\":{\"content\":\"{\\\"category\\\":\\\"CATALOG_QUERY\\\",\\\"product\\\":\\\"Latte\\\",\\\"action\\\":\\\"SUGGEST_ORDER\\\"}\"}}";
        });

    OllamaDialogueGateway gateway = createGateway(1, 2500L);
    executor = Executors.newFixedThreadPool(2);

    Future<Optional<OllamaDialogueGateway.Plan>> playerOne =
        executor.submit(
            () ->
                gateway.interpret(
                    "JUNIPER_CAFE_BARISTA",
                    "Can I get a latte?",
                    "",
                    List.of("CATALOG_QUERY"),
                    List.of("Latte")));

    assertTrue(firstRequestEntered.await(2, TimeUnit.SECONDS));

    Future<Optional<OllamaDialogueGateway.Plan>> playerTwo =
        executor.submit(
            () ->
                gateway.interpret(
                    "JUNIPER_CAFE_BARISTA",
                    "How much is a latte?",
                    "",
                    List.of("CATALOG_QUERY"),
                    List.of("Latte")));

    Thread.sleep(100);
    allowFirstToFinish.countDown();

    Optional<OllamaDialogueGateway.Plan> firstPlan = playerOne.get(3, TimeUnit.SECONDS);
    Optional<OllamaDialogueGateway.Plan> secondPlan = playerTwo.get(3, TimeUnit.SECONDS);

    assertTrue(firstPlan.isPresent());
    assertTrue(secondPlan.isPresent());
    assertEquals("Latte", firstPlan.get().product());
    assertEquals("Latte", secondPlan.get().product());
    assertEquals(2, calls.get());
  }

  @Test
  void reusesCacheAfterWaitingWhenTwoPlayersAskIdenticalQuestion() throws Exception {
    AtomicInteger calls = new AtomicInteger(0);
    CountDownLatch firstRequestEntered = new CountDownLatch(1);
    CountDownLatch allowFirstToFinish = new CountDownLatch(1);

    startStubOllama(
        () -> {
          calls.incrementAndGet();
          firstRequestEntered.countDown();
          awaitLatch(allowFirstToFinish, 2000);
          return "{\"done\":true,\"done_reason\":\"stop\",\"message\":{\"content\":\"{\\\"category\\\":\\\"CATALOG_QUERY\\\",\\\"product\\\":\\\"Espresso\\\",\\\"action\\\":\\\"NOD\\\"}\"}}";
        });

    OllamaDialogueGateway gateway = createGateway(1, 2500L);
    executor = Executors.newFixedThreadPool(2);

    Future<Optional<OllamaDialogueGateway.Plan>> playerOne =
        executor.submit(
            () ->
                gateway.interpret(
                    "JUNIPER_CAFE_BARISTA",
                    "Tell me about espresso",
                    "",
                    List.of("CATALOG_QUERY"),
                    List.of("Espresso")));

    assertTrue(firstRequestEntered.await(2, TimeUnit.SECONDS));

    Future<Optional<OllamaDialogueGateway.Plan>> playerTwo =
        executor.submit(
            () ->
                gateway.interpret(
                    "JUNIPER_CAFE_BARISTA",
                    "Tell me about espresso",
                    "",
                    List.of("CATALOG_QUERY"),
                    List.of("Espresso")));

    Thread.sleep(100);
    allowFirstToFinish.countDown();

    Optional<OllamaDialogueGateway.Plan> firstPlan = playerOne.get(3, TimeUnit.SECONDS);
    Optional<OllamaDialogueGateway.Plan> secondPlan = playerTwo.get(3, TimeUnit.SECONDS);

    assertTrue(firstPlan.isPresent());
    assertTrue(secondPlan.isPresent());
    assertEquals("Espresso", secondPlan.get().product());
    assertEquals(1, calls.get());
  }

  @Test
  void fallsBackGracefullyWhenQueueWaitTimeoutExpires() throws Exception {
    CountDownLatch firstRequestEntered = new CountDownLatch(1);
    CountDownLatch releaseFirst = new CountDownLatch(1);

    startStubOllama(
        () -> {
          firstRequestEntered.countDown();
          awaitLatch(releaseFirst, 3000);
          return "{\"done\":true,\"done_reason\":\"stop\",\"message\":{\"content\":\"{\\\"category\\\":\\\"CATALOG_QUERY\\\",\\\"product\\\":\\\"Latte\\\",\\\"action\\\":\\\"NOD\\\"}\"}}";
        });

    OllamaDialogueGateway gateway = createGateway(1, 150L);
    executor = Executors.newFixedThreadPool(2);

    Future<Optional<OllamaDialogueGateway.Plan>> playerOne =
        executor.submit(
            () ->
                gateway.interpret(
                    "JUNIPER_CAFE_BARISTA",
                    "Question one",
                    "",
                    List.of("CATALOG_QUERY"),
                    List.of("Latte")));

    assertTrue(firstRequestEntered.await(2, TimeUnit.SECONDS));

    Optional<OllamaDialogueGateway.Plan> playerTwo =
        gateway.interpret(
            "JUNIPER_CAFE_BARISTA", "Question two", "", List.of("CATALOG_QUERY"), List.of("Latte"));

    releaseFirst.countDown();

    assertTrue(playerTwo.isEmpty());
    assertTrue(playerOne.get(3, TimeUnit.SECONDS).isPresent());
  }

  @Test
  void phrasesRepliesPerCefrLevelAndCachesEachLevelSeparately() throws Exception {
    AtomicInteger calls = new AtomicInteger(0);

    startStubOllama(
        () -> {
          int callNumber = calls.incrementAndGet();
          String reply =
              callNumber == 1
                  ? "Sure! One Large Latte is USD 5.5. Confirm?"
                  : "Certainly! I have one Large Latte at USD 5.5 ready to confirm whenever you are.";
          return "{\"done\":true,\"done_reason\":\"stop\",\"message\":{\"content\":\""
              + reply
              + "\"}}";
        });

    OllamaDialogueGateway gateway = createGateway(1, 2500L);

    Optional<String> a1Reply =
        gateway.phraseReply(
            "JUNIPER_CAFE_BARISTA",
            "en-US",
            "a1",
            "Large latte please",
            "Got it — one Large Latte (USD 5.5). Would you like to confirm this order?");
    Optional<String> a1Cached =
        gateway.phraseReply(
            "JUNIPER_CAFE_BARISTA",
            "en-US",
            "A1",
            "Can I have a large latte?",
            "Got it — one Large Latte (USD 5.5). Would you like to confirm this order?");
    Optional<String> c1Reply =
        gateway.phraseReply(
            "JUNIPER_CAFE_BARISTA",
            "en-US",
            "C1",
            "Large latte please",
            "Got it — one Large Latte (USD 5.5). Would you like to confirm this order?");

    assertEquals(Optional.of("Sure! One Large Latte is USD 5.5. Confirm?"), a1Reply);
    assertEquals(a1Reply, a1Cached);
    assertEquals(
        Optional.of(
            "Certainly! I have one Large Latte at USD 5.5 ready to confirm whenever you are."),
        c1Reply);
    assertEquals(2, calls.get());
  }

  private void startStubOllama(Supplier<String> responder) throws IOException {
    server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.setExecutor(Executors.newCachedThreadPool());
    server.createContext(
        "/api/chat",
        exchange -> {
          byte[] payload = responder.get().getBytes(StandardCharsets.UTF_8);
          exchange.getResponseHeaders().set("Content-Type", "application/json");
          exchange.sendResponseHeaders(200, payload.length);
          try (OutputStream out = exchange.getResponseBody()) {
            out.write(payload);
          }
        });
    server.start();
  }

  private OllamaDialogueGateway createGateway(int concurrency, long queueWaitMs) {
    OllamaDialogueGateway gateway = new OllamaDialogueGateway();
    String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/api/chat";
    ReflectionTestUtils.setField(gateway, "url", baseUrl);
    ReflectionTestUtils.setField(gateway, "model", "qwen3:1.7b");
    ReflectionTestUtils.setField(gateway, "staff", Set.of("CAFE_BARISTA_LEO_01"));
    ReflectionTestUtils.setField(gateway, "gpuLayers", -1);
    ReflectionTestUtils.setField(gateway, "threads", 4);
    ReflectionTestUtils.setField(gateway, "context", 768);
    ReflectionTestUtils.setField(gateway, "keepAlive", "30m");
    ReflectionTestUtils.setField(gateway, "questionLimit", 240);
    ReflectionTestUtils.setField(gateway, "previousLimit", 100);
    ReflectionTestUtils.setField(gateway, "productLimit", 16);
    ReflectionTestUtils.setField(gateway, "nameLimit", 64);
    ReflectionTestUtils.setField(gateway, "maxTokens", 48);
    ReflectionTestUtils.setField(gateway, "concurrency", concurrency);
    ReflectionTestUtils.setField(gateway, "queueWaitMs", queueWaitMs);
    ReflectionTestUtils.setField(gateway, "timeoutMs", 4000);
    ReflectionTestUtils.setField(gateway, "warmUpEnabled", false);
    ReflectionTestUtils.setField(gateway, "cacheSize", 64);
    ReflectionTestUtils.setField(gateway, "cacheSeconds", 120);
    gateway.initialize();
    return gateway;
  }

  private static void awaitLatch(CountDownLatch latch, long timeoutMs) {
    try {
      latch.await(timeoutMs, TimeUnit.MILLISECONDS);
    } catch (InterruptedException interrupted) {
      Thread.currentThread().interrupt();
    }
  }
}
