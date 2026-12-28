package com.lingolife.backend.interior.config;

import com.lingolife.backend.interior.service.InteriorSeedService;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(5)
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.interior.seed-enabled", havingValue = "true")
public class InteriorSeedRunner implements ApplicationRunner {
  private final InteriorSeedService seedService;

  @Override
  public void run(ApplicationArguments args) {
    seedService.seed();
  }
}
