package com.lingolife.backend.ride.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lingolife.backend.ride.dto.request.Turn;
import com.lingolife.backend.ride.entity.Ride;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Service
public class DriverAI {
  private final RestClient client;
  private final String model;
  private final ObjectMapper json;

  DriverAI(
      @Value("${taxi.ai}") String url, @Value("${taxi.model}") String model, ObjectMapper json) {
    var factory = new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(1500);
    factory.setReadTimeout(20000);
    client = RestClient.builder().baseUrl(url).requestFactory(factory).build();
    this.model = model;
    this.json = json;
  }

  void chat(Ride r, Turn t) {
    String prompt =
        "You are Maya, a kind American cab driver. Speak at CEFR "
            + t.level()
            + ". Destination: "
            + r.target
            + ". Reply only to small talk or clarify. Never claim to take actions or accept payment. Return JSON with keys en (one short English reply) and vi (Vietnamese translation).";
    try {
      var request =
          Map.of(
              "model",
              model,
              "think",
              false,
              "stream",
              false,
              "format",
              "json",
              "options",
              Map.of("num_gpu", 0, "num_ctx", 1024, "num_predict", 140, "temperature", 0.25),
              "messages",
              List.of(
                  Map.of("role", "system", "content", prompt),
                  Map.of("role", "user", "content", t.text())));
      var result = client.post().uri("/api/chat").body(request).retrieve().body(JsonNode.class);
      if (result == null) {
        return;
      }
      var reply = json.readTree(result.path("message").path("content").asText());
      if (reply != null && !reply.path("en").asText().isBlank()) {
        r.say("CHAT", reply.path("en").asText(), reply.path("vi").asText());
        r.source = "ollama";
        r.goal("Small talk");
      }
    } catch (RestClientException | JsonProcessingException unavailable) {
      r.source = "offline";
    }
  }
}
