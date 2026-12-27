package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.request.ForgotPasswordRequest;
import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.dto.request.ResendVerificationRequest;
import com.lingolife.backend.auth.dto.request.ResetPasswordRequest;
import com.lingolife.backend.auth.dto.request.VerifyEmailRequest;
import com.lingolife.backend.auth.dto.response.AuthSessionResponse;
import com.lingolife.backend.auth.dto.response.RegisterResponse;
import com.lingolife.backend.provisioning.dto.response.PlayerBootstrapResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;

public interface CognitoAuthService {

  RegisterResponse register(RegisterRequest request);

  void verifyEmail(VerifyEmailRequest request);

  void resendVerification(ResendVerificationRequest request);

  AuthSessionResponse login(LoginRequest request);

  AuthSessionResponse refresh(HttpServletRequest request);

  HttpHeaders logout(HttpServletRequest request);

  void forgotPassword(ForgotPasswordRequest request);

  void resetPassword(ResetPasswordRequest request);

  PlayerBootstrapResponse getCurrentUser();
}
