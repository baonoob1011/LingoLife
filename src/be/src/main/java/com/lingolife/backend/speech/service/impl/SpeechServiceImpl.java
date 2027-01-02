package com.lingolife.backend.speech.service.impl;

import com.lingolife.backend.common.infrastructure.InferenceGate;
import com.lingolife.backend.inference.PlayerTraffic;
import com.lingolife.backend.speech.dto.request.SynthesizeRequest;
import com.lingolife.backend.speech.dto.request.TranscribeRequest;
import com.lingolife.backend.speech.dto.response.SpeechResponse;
import com.lingolife.backend.speech.service.SpeechService;
import jakarta.annotation.PostConstruct;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

@RequiredArgsConstructor
@Slf4j
@Service
public class SpeechServiceImpl implements SpeechService {
  private final PlayerTraffic traffic;

  @Value("${inference.stt-url}")
  private String sttUrl;

  @Value("${inference.tts-url}")
  private String ttsUrl;

  @Value("${inference.stt-workers}")
  private int sttWorkers;

  @Value("${inference.tts-workers}")
  private int ttsWorkers;

  @Value("${inference.stt-capacity}")
  private int sttCapacity;

  @Value("${inference.tts-capacity}")
  private int ttsCapacity;

  @Value("${inference.speech-wait-ms}")
  private long waitMs;

  private InferenceGate stt;
  private InferenceGate tts;

  @PostConstruct
  void initialize() {
    stt = new InferenceGate("stt", sttWorkers, sttCapacity, waitMs);
    tts = new InferenceGate("tts", ttsWorkers, ttsCapacity, waitMs);
  }

  private final RestClient client = createClient();

  private static RestClient createClient() {
    var factory = new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(Duration.ofSeconds(3));
    factory.setReadTimeout(Duration.ofSeconds(45));
    return RestClient.builder().requestFactory(factory).build();
  }

  @Override
  public SpeechResponse transcribe(TranscribeRequest request) {
    return traffic.run("stt", () -> call(stt, sttUrl, "/transcribe", request));
  }

  @Override
  public SpeechResponse synthesize(SynthesizeRequest request) {
    return traffic.run("tts", () -> call(tts, ttsUrl, "/synthesize", request));
  }

  private SpeechResponse call(InferenceGate gate, String url, String path, Object request) {
    try {
      if (!gate.acquire()) {
        log.warn("stage={} status=429 reason=queue", path);
        throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
      }
    } catch (InterruptedException ex) {
      Thread.currentThread().interrupt();
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
    }
    try {
      return send(url, path, request);
    } finally {
      gate.release();
    }
  }

  private SpeechResponse send(String url, String path, Object request) {
    if (!url.isBlank()) {
      try {
        var result =
            client.post().uri(url + path).body(request).retrieve().body(SpeechResponse.class);
        if (result != null && result.value() != null && !result.value().isBlank()) {
          return result;
        }
      } catch (HttpClientErrorException.TooManyRequests ex) {
        log.warn("stage={} status=429 reason=worker", path);
        throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
      } catch (RestClientException ex) {
        log.warn("stage={} status=503", path);
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Speech unavailable");
      }
    }
    throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Speech unavailable");
  }
}
