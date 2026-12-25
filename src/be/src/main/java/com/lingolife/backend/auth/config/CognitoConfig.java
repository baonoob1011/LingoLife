package com.lingolife.backend.auth.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;

@Configuration
@EnableConfigurationProperties({CognitoProperties.class, AuthCookieProperties.class})
public class CognitoConfig {

  @Bean
  CognitoIdentityProviderClient cognitoIdentityProviderClient(CognitoProperties properties) {
    return CognitoIdentityProviderClient.builder()
        .region(Region.of(properties.region()))
        .credentialsProvider(DefaultCredentialsProvider.builder().build())
        .build();
  }
}
