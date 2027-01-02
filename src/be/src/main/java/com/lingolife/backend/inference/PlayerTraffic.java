package com.lingolife.backend.inference;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.lingolife.backend.user.service.CurrentUserService;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
@RequiredArgsConstructor
@Slf4j
public class PlayerTraffic {
  private final CurrentUserService users;

  @Value("${inference.requests-per-minute}")
  private int limit;

  private final Cache<Long, AtomicInteger> requests =
      Caffeine.newBuilder().maximumSize(10000).expireAfterWrite(Duration.ofMinutes(1)).build();

  public <T> T run(String stage, Supplier<T> task) {
    long start = System.nanoTime();
    int count =
        requests.get(users.requireCurrentUserId(), key -> new AtomicInteger()).incrementAndGet();
    if (count > limit) {
      log.warn("stage={} status=429 reason=account", stage);
      throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
    }
    try {
      return task.get();
    } finally {
      log.info("stage={} elapsedUs={}", stage, (System.nanoTime() - start) / 1000);
    }
  }
}
