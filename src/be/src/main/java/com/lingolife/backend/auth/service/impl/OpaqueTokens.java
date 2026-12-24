package com.lingolife.backend.auth.service.impl;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Optional;

/** Creates opaque credentials and derives the digest retained by the database. */
final class OpaqueTokens {
  private static final int TOKEN_BYTES = 32;
  private static final int ENCODED_LENGTH = 43;
  private final SecureRandom random = new SecureRandom();

  String generate() {
    byte[] bytes = new byte[TOKEN_BYTES];
    random.nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  Optional<byte[]> digest(String token) {
    if (token == null || token.length() != ENCODED_LENGTH) {
      return Optional.empty();
    }
    byte[] bytes;
    try {
      bytes = Base64.getUrlDecoder().decode(token);
    } catch (IllegalArgumentException invalidEncoding) {
      return Optional.empty();
    }
    if (bytes.length != TOKEN_BYTES
        || !Base64.getUrlEncoder().withoutPadding().encodeToString(bytes).equals(token)) {
      return Optional.empty();
    }
    try {
      return Optional.of(MessageDigest.getInstance("SHA-256").digest(bytes));
    } catch (NoSuchAlgorithmException unavailable) {
      throw new AppException(ErrorCode.INTERNAL_ERROR, unavailable);
    }
  }
}
