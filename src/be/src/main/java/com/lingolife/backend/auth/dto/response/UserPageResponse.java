package com.lingolife.backend.auth.dto.response;

import java.util.List;

public record UserPageResponse(
    List<AccountResponse> content, int page, int size, long totalElements, long totalPages) {}
