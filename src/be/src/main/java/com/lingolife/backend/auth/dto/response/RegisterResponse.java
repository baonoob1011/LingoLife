package com.lingolife.backend.auth.dto.response;

public record RegisterResponse(String email, boolean verificationRequired, String message) {}
