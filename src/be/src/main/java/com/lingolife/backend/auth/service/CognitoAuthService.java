package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.response.TokenResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

public interface CognitoAuthService {

  TokenResponse login(LoginRequest request, HttpServletResponse response);

  TokenResponse refresh(HttpServletRequest request, HttpServletResponse response);

  void logout(HttpServletRequest request, HttpServletResponse response);
}
