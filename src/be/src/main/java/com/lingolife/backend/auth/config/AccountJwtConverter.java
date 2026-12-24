package com.lingolife.backend.auth.config;

import com.lingolife.backend.auth.dto.AccountPrincipal;
import com.lingolife.backend.auth.infrastructure.KeycloakClient;
import com.lingolife.backend.auth.service.AccountService;
import com.lingolife.backend.common.exception.AppException;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

@Component
public class AccountJwtConverter implements Converter<Jwt, AbstractAuthenticationToken> {
  private final AccountService accounts;
  private final KeycloakClient keycloak;

  public AccountJwtConverter(AccountService accounts, ObjectProvider<KeycloakClient> keycloak) {
    this.accounts = accounts;
    this.keycloak = keycloak.getIfAvailable();
  }

  @Override
  public AbstractAuthenticationToken convert(Jwt token) {
    try {
      AccountPrincipal principal;
      List<String> roles;
      if (keycloak != null) {
        String subject = token.getSubject();
        String session = token.getClaimAsString("sid");
        if (subject == null
            || subject.isBlank()
            || subject.length() > 255
            || session == null
            || session.isBlank()
            || !"Bearer".equals(token.getClaimAsString("typ"))) {
          throw AppException.unauthorized();
        }
        keycloak.requireActiveToken(token.getTokenValue(), subject);
        principal = accounts.keycloakPrincipal(keycloak.issuer(), subject, session);
        roles =
            principal.userId() == null ? List.of() : accounts.account(principal.userId()).roles();
      } else {
        Long user = Long.valueOf(token.getSubject());
        Long session = Long.valueOf(token.getClaimAsString("sid"));
        roles = accounts.sessionRoles(session, user);
        principal =
            new AccountPrincipal(
                user, token.getClaimAsString("iss"), token.getSubject(), session.toString());
      }
      var authorities =
          roles.stream().map(role -> new SimpleGrantedAuthority("ROLE_" + role)).toList();
      return UsernamePasswordAuthenticationToken.authenticated(principal, null, authorities);
    } catch (AppException error) {
      String code =
          error.getStatus() == HttpStatus.SERVICE_UNAVAILABLE
              ? AuthSecurityErrors.IDENTITY_PROVIDER_UNAVAILABLE
              : OAuth2ErrorCodes.INVALID_TOKEN;
      throw new OAuth2AuthenticationException(new OAuth2Error(code));
    } catch (IllegalArgumentException | NullPointerException invalid) {
      throw new OAuth2AuthenticationException(OAuth2ErrorCodes.INVALID_TOKEN);
    }
  }
}
