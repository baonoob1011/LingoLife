package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.AccountPrincipal;
import java.util.Map;

public interface KeycloakSessionService {
  Map<String, String> configuration();

  void logout(AccountPrincipal principal);
}
