package com.lingolife.backend.auth.dto.response;

import org.springframework.http.HttpHeaders;

public record AuthSessionResponse(TokenResponse token, HttpHeaders headers) {}
