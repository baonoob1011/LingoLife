package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.response.TokenResponse;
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
public class AccessTokens {
  private static final long LIFETIME_SECONDS = 900;
  private final JwtEncoder encoder;
  private final String issuer;

  public AccessTokens(JwtEncoder encoder, @Value("${auth.issuer}") String issuer) {
    this.encoder = encoder;
    this.issuer = issuer;
  }

  public TokenResponse issue(Long userId, Long sessionId) {
    Instant now = Instant.now();
    var claims =
        JwtClaimsSet.builder()
            .issuer(issuer)
            .subject(userId.toString())
            .audience(List.of("lingolife-api"))
            .issuedAt(now)
            .expiresAt(now.plusSeconds(LIFETIME_SECONDS))
            .id(UUID.randomUUID().toString())
            .claim("sid", sessionId.toString())
            .build();
    String token =
        encoder
            .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
            .getTokenValue();
    return new TokenResponse(token, "Bearer", LIFETIME_SECONDS);
  }
}
