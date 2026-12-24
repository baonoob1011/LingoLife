package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.request.RegisterRequest;

public interface AdminBootstrapService {
  boolean createIfMissing(RegisterRequest credentials);
}
