package com.lingolife.backend.admin.config;

import com.lingolife.backend.admin.service.AdminBootstrapService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(5)
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.bootstrap.enabled", havingValue = "true", matchIfMissing = true)
public class AdminBootstrapRunner implements ApplicationRunner {

  private static final Logger LOG = LoggerFactory.getLogger(AdminBootstrapRunner.class);

  private final AdminBootstrapProperties properties;

  private final AdminBootstrapService adminBootstrapService;

  @Override
  public void run(ApplicationArguments args) {
    if (!properties.enabled()) {
      LOG.debug("Admin bootstrap seed is disabled (app.bootstrap.admin.enabled=false)");
      return;
    }
    adminBootstrapService.seedAdminAccount();
  }
}
