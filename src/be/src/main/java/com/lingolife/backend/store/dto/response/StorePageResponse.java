package com.lingolife.backend.store.dto.response;

import java.util.List;

public record StorePageResponse<T>(List<T> content, int page, int size, long totalElements) {}
