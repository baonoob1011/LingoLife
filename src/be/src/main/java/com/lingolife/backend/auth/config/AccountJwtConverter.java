package com.lingolife.backend.auth.config;

import com.lingolife.backend.auth.exception.AuthException;
import com.lingolife.backend.auth.service.AccountService;
import java.util.UUID;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

@Component
public class AccountJwtConverter implements Converter<Jwt, JwtAuthenticationToken> {
  private final AccountService accounts;

  public AccountJwtConverter(AccountService accounts) {
    this.accounts = accounts;
  }

  @Override
  public JwtAuthenticationToken convert(Jwt token) {
    try {
      UUID userId = UUID.fromString(token.getSubject());
      UUID sessionId = UUID.fromString(token.getClaimAsString("sid"));
      var authorities =
          accounts.sessionRoles(sessionId, userId).stream()
              .map(role -> new SimpleGrantedAuthority("ROLE_" + role))
              .toList();
      return new JwtAuthenticationToken(token, authorities);
    } catch (IllegalArgumentException | NullPointerException | AuthException invalid) {
      throw new OAuth2AuthenticationException("invalid_token");
    }
  }
}
