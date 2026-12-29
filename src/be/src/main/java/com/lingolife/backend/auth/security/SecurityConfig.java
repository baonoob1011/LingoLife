package com.lingolife.backend.auth.security;

import com.lingolife.backend.auth.config.CognitoProperties;
import com.lingolife.backend.auth.config.CorsProperties;
import com.lingolife.backend.user.service.UserPermissionService;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

  private static final Set<String> BEARER_IGNORED_AUTH_PATHS =
      Set.of("/auth/refresh", "/auth/logout");

  @Bean
  SecurityFilterChain securityFilterChain(
      HttpSecurity http,
      CorsConfigurationSource corsConfigurationSource,
      Converter<Jwt, AbstractAuthenticationToken> jwtAuthenticationConverter,
      CookieEndpointCsrfFilter cookieEndpointCsrfFilter,
      BearerTokenResolver bearerTokenResolver)
      throws Exception {
    return http.csrf(csrf -> csrf.disable())
        .cors(cors -> cors.configurationSource(corsConfigurationSource))
        .sessionManagement(
            session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(
            auth ->
                auth.requestMatchers(
                        "/auth/register",
                        "/auth/verify-email",
                        "/auth/resend-verification",
                        "/auth/login",
                        "/auth/refresh",
                        "/auth/logout",
                        "/auth/forgot-password",
                        "/auth/reset-password",
                        "/ws/world",
                        "/swagger-ui/**",
                        "/swagger-ui.html",
                        "/v3/api-docs/**")
                    .permitAll()
                    .anyRequest()
                    .authenticated())
        .oauth2ResourceServer(
            oauth2 ->
                oauth2
                    .bearerTokenResolver(bearerTokenResolver)
                    .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter)))
        .addFilterBefore(cookieEndpointCsrfFilter, BearerTokenAuthenticationFilter.class)
        .build();
  }

  @Bean
  BearerTokenResolver bearerTokenResolver() {
    DefaultBearerTokenResolver delegate = new DefaultBearerTokenResolver();
    return request -> {
      if (BEARER_IGNORED_AUTH_PATHS.contains(
          CookieEndpointCsrfFilter.resolveApplicationPath(request))) {
        return null;
      }
      return delegate.resolve(request);
    };
  }

  @Bean
  CorsConfigurationSource corsConfigurationSource(CorsProperties corsProperties) {
    CorsConfiguration config = new CorsConfiguration();
    config.setAllowedOrigins(corsProperties.resolvedAllowedOrigins());
    config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
    config.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Requested-With"));
    config.setAllowCredentials(true);
    config.setMaxAge(3600L);

    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/**", config);
    return source;
  }

  @Bean
  Converter<Jwt, AbstractAuthenticationToken> jwtAuthenticationConverter(
      UserPermissionService permissionService) {
    JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(jwt -> loadAuthorities(jwt, permissionService));
    return converter;
  }

  private static Collection<GrantedAuthority> loadAuthorities(
      Jwt jwt, UserPermissionService permissionService) {
    Set<GrantedAuthority> authorities = new LinkedHashSet<>();
    List<String> cognitoGroups = jwt.getClaimAsStringList("cognito:groups");
    if (cognitoGroups != null) {
      for (String group : cognitoGroups) {
        if (group != null && !group.isBlank()) {
          authorities.add(
              new SimpleGrantedAuthority("ROLE_" + group.trim().toUpperCase(Locale.ROOT)));
        }
      }
    }
    String sub = jwt.getSubject();
    if (sub == null || sub.isBlank()) {
      return authorities;
    }
    permissionService
        .findUserIdByCognitoSub(sub)
        .ifPresent(
            userId -> {
              for (String role : permissionService.getActiveRoleCodes(userId)) {
                authorities.add(new SimpleGrantedAuthority("ROLE_" + role));
              }
              for (String perm : permissionService.getEffectivePermissionCodes(userId)) {
                authorities.add(new SimpleGrantedAuthority(perm));
              }
            });
    return authorities;
  }

  @Bean
  JwtDecoder jwtDecoder(CognitoProperties properties) {
    NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(properties.jwkSetUri()).build();
    decoder.setJwtValidator(
        new DelegatingOAuth2TokenValidator<>(
            JwtValidators.createDefaultWithIssuer(properties.issuer()),
            new JwtClaimValidator<String>("token_use", "access"::equals),
            new JwtClaimValidator<String>("client_id", properties.clientId()::equals)));
    return decoder;
  }
}
