package com.lingolife.backend.auth.service;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Base64;
import org.junit.jupiter.api.Test;

class OpaqueTokensTest {
  private final OpaqueTokens tokens = new OpaqueTokens();

  @Test
  void generatesDistinctCredentialsAndStableDigests() {
    String credential = tokens.generate();
    assertEquals(32, Base64.getUrlDecoder().decode(credential).length);
    assertNotEquals(credential, tokens.generate());
    assertArrayEquals(
        tokens.digest(credential).orElseThrow(), tokens.digest(credential).orElseThrow());
  }

  @Test
  void rejectsMalformedAndNoncanonicalCredentials() {
    String credential = Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[32]);
    String noncanonical = credential.substring(0, credential.length() - 1) + "B";
    assertTrue(tokens.digest(noncanonical).isEmpty());
    assertTrue(tokens.digest("!".repeat(43)).isEmpty());
    assertTrue(tokens.digest(credential + "=").isEmpty());
    assertTrue(tokens.digest(null).isEmpty());
  }
}
