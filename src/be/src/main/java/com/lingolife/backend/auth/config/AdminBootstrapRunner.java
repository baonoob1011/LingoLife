package com.lingolife.backend.auth.config;

import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.enums.AccountRole;
import com.lingolife.backend.auth.service.AdminBootstrapService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "auth.bootstrap-admin.enabled", havingValue = "true")
@EnableConfigurationProperties(AdminBootstrapProperties.class)
@RequiredArgsConstructor
public class AdminBootstrapRunner implements ApplicationRunner {
  private static final Logger LOGGER = LoggerFactory.getLogger(AdminBootstrapRunner.class);
  private final AdminBootstrapService service;
  private final AdminBootstrapProperties properties;

  @Override
  public void run(ApplicationArguments arguments) {
    boolean created =
        service.createIfMissing(
            new RegisterRequest(
                properties.email(),
                properties.username(),
                properties.password(),
                properties.displayName(),
                AccountRole.ADMIN.name()));
    LOGGER.info(
        created
            ? "Initial system administrator created"
            : "Administrator already exists; bootstrap skipped");
  }
}
