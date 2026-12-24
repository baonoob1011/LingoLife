package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.response.TokenResponse;
import java.time.OffsetDateTime;

public interface AuthService {
  LoginResult login(LoginRequest request);

  LoginResult refresh(String credential);

  void logout(String credential);

  public record LoginResult(TokenResponse token, String refreshToken, OffsetDateTime expiresAt) {
    @Override
    public String toString() {
      return "LoginResult[redacted]";
    }
  }
}
