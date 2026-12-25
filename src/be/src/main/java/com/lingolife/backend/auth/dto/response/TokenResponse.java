package com.lingolife.backend.auth.dto.response;

public record TokenResponse(String accessToken, String tokenType, Integer expiresIn) {}
