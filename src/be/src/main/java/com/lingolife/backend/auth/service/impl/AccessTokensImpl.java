package com.lingolife.backend.auth.service.impl;

import com.lingolife.backend.auth.dto.response.TokenResponse;
import com.lingolife.backend.auth.service.AccessTokens;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

@Service
@ConditionalOnProperty(name = "auth.provider", havingValue = "local", matchIfMissing = true)
public class AccessTokensImpl implements AccessTokens {
  private final long lifetimeSeconds;
  private final String audience;
  private final JwtEncoder encoder;
  private final String issuer;

  public AccessTokensImpl(
      JwtEncoder encoder,
      @Value("${auth.issuer}") String issuer,
      @Value("${auth.access-lifetime-seconds}") long lifetimeSeconds,
      @Value("${auth.audience}") String audience) {
    if (lifetimeSeconds <= 0 || audience.isBlank() || issuer.isBlank()) {
      throw new AppException(ErrorCode.AUTH_TOKEN_CONFIGURATION_INVALID);
    }
    this.encoder = encoder;
    this.issuer = issuer;
    this.lifetimeSeconds = lifetimeSeconds;
    this.audience = audience;
  }

  @Override
  public TokenResponse issue(Long userId, Long sessionId) {
    Instant now = Instant.now();
    var claims =
        JwtClaimsSet.builder()
            .issuer(issuer)
            .subject(userId.toString())
            .audience(List.of(audience))
            .issuedAt(now)
            .expiresAt(now.plusSeconds(lifetimeSeconds))
            .id(UUID.randomUUID().toString())
            .claim("sid", sessionId.toString())
            .build();
    String token =
        encoder
            .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
            .getTokenValue();
    return new TokenResponse(token, "Bearer", lifetimeSeconds);
  }
}
