package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.response.AuthSessionResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;

public interface CognitoAuthService {

  AuthSessionResponse login(LoginRequest request);

  AuthSessionResponse refresh(HttpServletRequest request);

  HttpHeaders logout(HttpServletRequest request);
}
