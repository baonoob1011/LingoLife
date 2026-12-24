package com.lingolife.backend.auth.config;

import com.lingolife.backend.auth.enums.AccountRole;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.ObjectPostProcessor;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;

@Configuration
public class AuthSecurityConfig {
  private static final int BCRYPT_STRENGTH = 12;

  @Bean
  PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder(BCRYPT_STRENGTH);
  }

  @Bean
  @Order(1)
  SecurityFilterChain authChain(
      HttpSecurity http,
      AccountJwtConverter converter,
      AuthSecurityErrors errors,
      @Value("${auth.cookie-secure}") boolean secure,
      @Value("${auth.provider:local}") String provider)
      throws Exception {
    var csrf = new CookieCsrfTokenRepository();
    csrf.setCookieCustomizer(cookie -> cookie.path("/api").sameSite("Strict").secure(secure));
    http.securityMatcher("/api/auth", "/api/auth/**", "/api/admin", "/api/admin/**")
        .sessionManagement(
            session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .requestCache(cache -> cache.disable())
        .csrf(
            config ->
                config
                    .csrfTokenRepository(csrf)
                    .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                    .withObjectPostProcessor(requireCsrfOnUnsafeRequests()))
        .authorizeHttpRequests(
            auth -> {
              auth.requestMatchers("/api/auth/csrf", "/api/auth/config", "/api/auth/register")
                  .permitAll();
              if ("local".equals(provider)) {
                auth.requestMatchers("/api/auth/login", "/api/auth/refresh", "/api/auth/logout")
                    .permitAll();
              }
              auth.requestMatchers("/api/admin", "/api/admin/**")
                  .hasRole(AccountRole.ADMIN.name())
                  .anyRequest()
                  .authenticated();
            })
        .exceptionHandling(
            config -> config.authenticationEntryPoint(errors).accessDeniedHandler(errors))
        .oauth2ResourceServer(
            resource ->
                resource
                    .authenticationEntryPoint(errors)
                    .accessDeniedHandler(errors)
                    .jwt(jwt -> jwt.jwtAuthenticationConverter(converter)));
    return http.build();
  }

  private ObjectPostProcessor<CsrfFilter> requireCsrfOnUnsafeRequests() {
    // Resource-server defaults exempt bearer requests; account mutations require both protections.
    return new ObjectPostProcessor<>() {
      @Override
      public <O extends CsrfFilter> O postProcess(O filter) {
        filter.setRequireCsrfProtectionMatcher(CsrfFilter.DEFAULT_CSRF_MATCHER);
        return filter;
      }
    };
  }
}
