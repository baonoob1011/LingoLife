package com.lingolife.backend.auth.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.cognito.email-template")
public record CognitoEmailTemplateProperties(
    boolean enabled, String verificationSubject, String verificationTemplatePath) {

  public String resolvedSubject() {
    if (verificationSubject == null || verificationSubject.isBlank()) {
      return "LingoLife — Mã xác thực email của bạn";
    }
    return verificationSubject.trim();
  }

  public String resolvedTemplatePath() {
    if (verificationTemplatePath == null || verificationTemplatePath.isBlank()) {
      return "templates/cognito-verification-email.html";
    }
    return verificationTemplatePath.trim();
  }
}
