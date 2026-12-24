package com.lingolife.backend.common.dto.response;

import java.util.List;
import org.springframework.data.domain.Page;

/**
 * Standard paginated payload meant to be wrapped in {@link ApiResponse}.
 *
 * @param <T> element DTO type
 */
public record PageResponse<T>(
    List<T> items,
    int page,
    int size,
    long totalElements,
    int totalPages,
    boolean hasNext,
    boolean hasPrevious) {

  public static <T> PageResponse<T> from(Page<T> springPage) {
    return new PageResponse<>(
        List.copyOf(springPage.getContent()),
        springPage.getNumber(),
        springPage.getSize(),
        springPage.getTotalElements(),
        springPage.getTotalPages(),
        springPage.hasNext(),
        springPage.hasPrevious());
  }

  public static <T> PageResponse<T> of(List<T> items, int page, int size, long totalElements) {
    if (page < 0 || size <= 0 || totalElements < 0) {
      throw new IllegalArgumentException("Invalid pagination parameters");
    }
    int totalPages = totalElements == 0 ? 0 : (int) Math.ceil((double) totalElements / size);
    return new PageResponse<>(
        List.copyOf(items),
        page,
        size,
        totalElements,
        totalPages,
        page + 1 < totalPages,
        page > 0 && totalPages > 0);
  }
}
