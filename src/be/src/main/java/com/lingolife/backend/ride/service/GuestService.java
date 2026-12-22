package com.lingolife.backend.ride.service;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class GuestService {
  private final NimbusJwtDecoder decoder;
  private final NimbusJwtEncoder encoder;

  GuestService(@Value("${TAXI_JWT_SECRET}") String secret) {
    var key =
        new SecretKeySpec(secret.getBytes(java.nio.charset.StandardCharsets.UTF_8), "HmacSHA256");
    decoder = NimbusJwtDecoder.withSecretKey(key).build();
    encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
  }

  public String cookie(UUID id) {
    var age = Duration.ofDays(30);
    var claims =
        JwtClaimsSet.builder()
            .subject(id.toString())
            .claim("role", "guest")
            .expiresAt(Instant.now().plus(age))
            .build();
    var token =
        encoder.encode(
            JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims));
    return ResponseCookie.from("maple_guest", token.getTokenValue())
        .httpOnly(true)
        .sameSite("Strict")
        .path("/api/taxi")
        .maxAge(age)
        .build()
        .toString();
  }

  public UUID owner(String token) {
    try {
      var jwt = decoder.decode(token);
      if ("guest".equals(jwt.getClaimAsString("role"))) {
        return UUID.fromString(jwt.getSubject());
      }
    } catch (JwtException | IllegalArgumentException ignored) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }
    throw new ResponseStatusException(HttpStatus.FORBIDDEN);
  }
}
