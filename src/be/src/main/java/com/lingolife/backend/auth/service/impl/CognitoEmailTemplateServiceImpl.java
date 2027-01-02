package com.lingolife.backend.auth.service.impl;

import com.lingolife.backend.auth.config.CognitoEmailTemplateProperties;
import com.lingolife.backend.auth.config.CognitoProperties;
import com.lingolife.backend.auth.service.CognitoEmailTemplateService;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.DefaultEmailOptionType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.DescribeUserPoolRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.DescribeUserPoolResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UpdateUserPoolRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserPoolType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.VerificationMessageTemplateType;

@Service
@RequiredArgsConstructor
public class CognitoEmailTemplateServiceImpl implements CognitoEmailTemplateService {

  private static final Logger LOG = LoggerFactory.getLogger(CognitoEmailTemplateServiceImpl.class);

  private static final String CODE_PLACEHOLDER = "{####}";

  private static final int COGNITO_MAX_EMAIL_LENGTH = 20_000;

  private final CognitoIdentityProviderClient cognito;

  private final CognitoProperties cognitoProperties;

  private final CognitoEmailTemplateProperties templateProperties;

  @Override
  public void syncVerificationEmailTemplate() {
    String userPoolId = cognitoProperties.userPoolId();
    if (userPoolId == null || userPoolId.isBlank()) {
      LOG.warn("Skipping Cognito email template sync because COGNITO_USER_POOL_ID is blank");
      return;
    }

    String html = loadTemplate(templateProperties.resolvedTemplatePath());
    if (html == null) {
      return;
    }
    if (!html.contains(CODE_PLACEHOLDER)) {
      LOG.warn(
          "Skipping Cognito email template sync because template {} is missing required {} placeholder",
          templateProperties.resolvedTemplatePath(),
          CODE_PLACEHOLDER);
      return;
    }
    if (html.length() > COGNITO_MAX_EMAIL_LENGTH) {
      LOG.warn(
          "Skipping Cognito email template sync because template length ({}) exceeds Cognito limit ({})",
          html.length(),
          COGNITO_MAX_EMAIL_LENGTH);
      return;
    }

    String subject = templateProperties.resolvedSubject();
    try {
      DescribeUserPoolResponse described =
          cognito.describeUserPool(
              DescribeUserPoolRequest.builder().userPoolId(userPoolId).build());
      UserPoolType pool = described == null ? null : described.userPool();
      if (pool == null) {
        LOG.warn("Could not describe Cognito user pool {}", userPoolId);
        return;
      }

      VerificationMessageTemplateType current = pool.verificationMessageTemplate();
      if (current != null
          && current.defaultEmailOption() == DefaultEmailOptionType.CONFIRM_WITH_CODE
          && Objects.equals(current.emailSubject(), subject)
          && Objects.equals(current.emailMessage(), html)) {
        LOG.info("Verified Cognito verification email template is already up to date");
        return;
      }

      VerificationMessageTemplateType.Builder templateBuilder =
          current != null ? current.toBuilder() : VerificationMessageTemplateType.builder();
      VerificationMessageTemplateType updatedTemplate =
          templateBuilder
              .defaultEmailOption(DefaultEmailOptionType.CONFIRM_WITH_CODE)
              .emailSubject(subject)
              .emailMessage(html)
              .build();

      UpdateUserPoolRequest.Builder update =
          UpdateUserPoolRequest.builder()
              .userPoolId(userPoolId)
              .verificationMessageTemplate(updatedTemplate);

      if (pool.policies() != null) {
        update.policies(pool.policies());
      }
      if (pool.deletionProtection() != null) {
        update.deletionProtection(pool.deletionProtection());
      }
      if (pool.lambdaConfig() != null) {
        update.lambdaConfig(pool.lambdaConfig());
      }
      if (pool.hasAutoVerifiedAttributes()) {
        update.autoVerifiedAttributes(pool.autoVerifiedAttributes());
      }
      if (pool.smsVerificationMessage() != null) {
        update.smsVerificationMessage(pool.smsVerificationMessage());
      }
      if (pool.smsAuthenticationMessage() != null) {
        update.smsAuthenticationMessage(pool.smsAuthenticationMessage());
      }
      if (pool.mfaConfiguration() != null) {
        update.mfaConfiguration(pool.mfaConfiguration());
      }
      if (pool.userAttributeUpdateSettings() != null) {
        update.userAttributeUpdateSettings(pool.userAttributeUpdateSettings());
      }
      if (pool.deviceConfiguration() != null) {
        update.deviceConfiguration(pool.deviceConfiguration());
      }
      if (pool.emailConfiguration() != null) {
        update.emailConfiguration(pool.emailConfiguration());
      }
      if (pool.smsConfiguration() != null) {
        update.smsConfiguration(pool.smsConfiguration());
      }
      if (pool.hasUserPoolTags()) {
        update.userPoolTags(pool.userPoolTags());
      }
      if (pool.adminCreateUserConfig() != null) {
        update.adminCreateUserConfig(pool.adminCreateUserConfig());
      }
      if (pool.userPoolAddOns() != null) {
        update.userPoolAddOns(pool.userPoolAddOns());
      }
      if (pool.accountRecoverySetting() != null) {
        update.accountRecoverySetting(pool.accountRecoverySetting());
      }

      cognito.updateUserPool(update.build());
      LOG.info("Updated Cognito verification email template for userPoolId={}", userPoolId);
    } catch (CognitoIdentityProviderException | SdkClientException ex) {
      LOG.warn(
          "Could not update Cognito verification email template for userPoolId={}: {}",
          userPoolId,
          ex.getMessage());
    }
  }

  private String loadTemplate(String path) {
    ClassPathResource resource = new ClassPathResource(path);
    if (!resource.exists()) {
      LOG.warn("Cognito verification email template resource not found: {}", path);
      return null;
    }
    try {
      return resource.getContentAsString(StandardCharsets.UTF_8).trim();
    } catch (IOException ex) {
      LOG.warn("Failed to read Cognito verification email template {}: {}", path, ex.getMessage());
      return null;
    }
  }
}
