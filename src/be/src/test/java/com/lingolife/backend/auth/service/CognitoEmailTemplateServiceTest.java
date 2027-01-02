package com.lingolife.backend.auth.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.auth.config.CognitoEmailTemplateProperties;
import com.lingolife.backend.auth.config.CognitoProperties;
import com.lingolife.backend.auth.service.impl.CognitoEmailTemplateServiceImpl;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.DefaultEmailOptionType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.DescribeUserPoolRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.DescribeUserPoolResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UpdateUserPoolRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserPoolMfaType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserPoolType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.VerificationMessageTemplateType;

class CognitoEmailTemplateServiceTest {

  private final CognitoIdentityProviderClient cognito = mock(CognitoIdentityProviderClient.class);

  private final CognitoProperties cognitoProperties =
      new CognitoProperties("ap-southeast-1", "pool-123", "client-123", "", "issuer", "jwks");

  @Test
  void syncVerificationEmailTemplateUpdatesPoolAndPreservesExistingSettings() {
    CognitoEmailTemplateProperties props =
        new CognitoEmailTemplateProperties(
            true,
            "LingoLife — Mã xác thực email của bạn",
            "templates/cognito-verification-email.html");
    CognitoEmailTemplateServiceImpl service =
        new CognitoEmailTemplateServiceImpl(cognito, cognitoProperties, props);

    when(cognito.describeUserPool(any(DescribeUserPoolRequest.class)))
        .thenReturn(
            DescribeUserPoolResponse.builder()
                .userPool(
                    UserPoolType.builder()
                        .id("pool-123")
                        .mfaConfiguration(UserPoolMfaType.OFF)
                        .verificationMessageTemplate(
                            VerificationMessageTemplateType.builder()
                                .defaultEmailOption(DefaultEmailOptionType.CONFIRM_WITH_CODE)
                                .emailSubject("Your verification code")
                                .emailMessage("Your verification code is {####}")
                                .build())
                        .build())
                .build());

    service.syncVerificationEmailTemplate();

    ArgumentCaptor<UpdateUserPoolRequest> captor =
        ArgumentCaptor.forClass(UpdateUserPoolRequest.class);
    verify(cognito).updateUserPool(captor.capture());

    UpdateUserPoolRequest request = captor.getValue();
    assertThat(request.userPoolId()).isEqualTo("pool-123");
    assertThat(request.mfaConfiguration()).isEqualTo(UserPoolMfaType.OFF);
    assertThat(request.verificationMessageTemplate().defaultEmailOption())
        .isEqualTo(DefaultEmailOptionType.CONFIRM_WITH_CODE);
    assertThat(request.verificationMessageTemplate().emailSubject())
        .isEqualTo("LingoLife — Mã xác thực email của bạn");
    assertThat(request.verificationMessageTemplate().emailMessage())
        .contains("{####}")
        .contains("LingoLife");
  }

  @Test
  void syncVerificationEmailTemplateSkipsUpdateWhenAlreadyMatching() {
    CognitoEmailTemplateProperties props =
        new CognitoEmailTemplateProperties(
            true,
            "LingoLife — Mã xác thực email của bạn",
            "templates/cognito-verification-email.html");
    CognitoEmailTemplateServiceImpl service =
        new CognitoEmailTemplateServiceImpl(cognito, cognitoProperties, props);

    when(cognito.describeUserPool(any(DescribeUserPoolRequest.class)))
        .thenReturn(
            DescribeUserPoolResponse.builder()
                .userPool(UserPoolType.builder().id("pool-123").build())
                .build());
    service.syncVerificationEmailTemplate();

    ArgumentCaptor<UpdateUserPoolRequest> captor =
        ArgumentCaptor.forClass(UpdateUserPoolRequest.class);
    verify(cognito).updateUserPool(captor.capture());
    String renderedHtml = captor.getValue().verificationMessageTemplate().emailMessage();

    CognitoIdentityProviderClient secondClient = mock(CognitoIdentityProviderClient.class);
    when(secondClient.describeUserPool(any(DescribeUserPoolRequest.class)))
        .thenReturn(
            DescribeUserPoolResponse.builder()
                .userPool(
                    UserPoolType.builder()
                        .id("pool-123")
                        .verificationMessageTemplate(
                            VerificationMessageTemplateType.builder()
                                .defaultEmailOption(DefaultEmailOptionType.CONFIRM_WITH_CODE)
                                .emailSubject("LingoLife — Mã xác thực email của bạn")
                                .emailMessage(renderedHtml)
                                .build())
                        .build())
                .build());

    new CognitoEmailTemplateServiceImpl(secondClient, cognitoProperties, props)
        .syncVerificationEmailTemplate();

    verify(secondClient, never()).updateUserPool(any(UpdateUserPoolRequest.class));
  }

  @Test
  void syncVerificationEmailTemplateHandlesCognitoFailureGracefully() {
    CognitoEmailTemplateProperties props =
        new CognitoEmailTemplateProperties(
            true,
            "LingoLife — Mã xác thực email của bạn",
            "templates/cognito-verification-email.html");
    CognitoEmailTemplateServiceImpl service =
        new CognitoEmailTemplateServiceImpl(cognito, cognitoProperties, props);

    when(cognito.describeUserPool(any(DescribeUserPoolRequest.class)))
        .thenThrow(
            CognitoIdentityProviderException.builder().message("AccessDeniedException").build());

    service.syncVerificationEmailTemplate();

    verify(cognito, never()).updateUserPool(any(UpdateUserPoolRequest.class));
  }
}
