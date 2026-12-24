package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.AccountPrincipal;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.dto.request.UpdateProfileRequest;
import com.lingolife.backend.auth.dto.response.AccountResponse;
import java.util.List;

public interface AccountService {
  AccountResponse register(RegisterRequest request);

  AccountResponse account(Long id);

  AccountResponse updateProfile(Long id, UpdateProfileRequest request);

  AccountResponse enroll(AccountPrincipal principal, String role);

  AccountPrincipal keycloakPrincipal(String issuer, String subject, String sessionId);

  List<String> sessionRoles(Long sessionId, Long userId);
}
