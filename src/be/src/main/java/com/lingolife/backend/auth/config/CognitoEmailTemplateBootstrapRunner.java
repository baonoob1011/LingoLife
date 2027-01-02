package com.lingolife.backend.auth.config;

import com.lingolife.backend.auth.service.CognitoEmailTemplateService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(6)
@RequiredArgsConstructor
@EnableConfigurationProperties(CognitoEmailTemplateProperties.class)
@ConditionalOnProperty(name = "app.bootstrap.enabled", havingValue = "true", matchIfMissing = true)
public class CognitoEmailTemplateBootstrapRunner implements ApplicationRunner {

  private static final Logger LOG =
      LoggerFactory.getLogger(CognitoEmailTemplateBootstrapRunner.class);

  private final CognitoEmailTemplateProperties properties;

  private final CognitoEmailTemplateService emailTemplateService;

  @Override
  public void run(ApplicationArguments args) {
    if (!properties.enabled()) {
      LOG.debug("Cognito verification email template sync is disabled");
      return;
    }
    emailTemplateService.syncVerificationEmailTemplate();
  }
}
