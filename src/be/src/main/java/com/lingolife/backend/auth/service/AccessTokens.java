package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.response.TokenResponse;

public interface AccessTokens {
  TokenResponse issue(Long userId, Long sessionId);
}
