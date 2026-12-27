package com.lingolife.backend.common.dto.response;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.lingolife.backend.common.enums.ApiCode;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;

class ApiResponseTest {
  private final ObjectMapper json = new ObjectMapper().registerModule(new JavaTimeModule());

  @Test
  void okAndCreatedBuildSuccessEnvelopesAndOmitNullFields() throws Exception {
    ApiResponse<String> ok = ApiResponse.ok("payload");
    assertThat(ok.success()).isTrue();
    assertThat(ok.status()).isEqualTo(200);
    assertThat(ok.code()).isEqualTo(ApiCode.OK);
    assertThat(ok.data()).isEqualTo("payload");
    assertThat(ok.errors()).isNull();
    assertThat(ok.timestamp()).isNotNull();
    assertThat(ok.toResponseEntity().getStatusCode()).isEqualTo(HttpStatus.OK);

    String serialized = json.writeValueAsString(ok);
    assertThat(serialized).doesNotContain("\"errors\"");

    ApiResponse<String> created = ApiResponse.created("item", "Resource created");
    assertThat(created.status()).isEqualTo(201);
    assertThat(created.code()).isEqualTo(ApiCode.CREATED);
    assertThat(created.message()).isEqualTo("Resource created");
    assertThat(created.toResponseEntity().getStatusCode()).isEqualTo(HttpStatus.CREATED);
  }

  @Test
  void errorEnvelopeIncludesFieldDetailsAndOmitsData() throws Exception {
    var detail = new FieldErrorDetail("email", "must be a valid email");
    ApiResponse<Void> response =
        ApiResponse.error(
            HttpStatus.BAD_REQUEST, ApiCode.VALIDATION_ERROR, "Validation failed", List.of(detail));

    assertThat(response.success()).isFalse();
    assertThat(response.status()).isEqualTo(400);
    assertThat(response.code()).isEqualTo(ApiCode.VALIDATION_ERROR);
    assertThat(response.data()).isNull();
    assertThat(response.errors()).containsExactly(detail);
    assertThat(response.toResponseEntity().getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

    String serialized = json.writeValueAsString(response);
    assertThat(serialized).doesNotContain("\"data\"").contains("\"errors\"");
  }

  @Test
  void pageResponseHandlesSpringPageAndBoundaries() {
    var springPage = new PageImpl<>(List.of("a", "b"), PageRequest.of(0, 2), 5);
    PageResponse<String> first = PageResponse.from(springPage);
    assertThat(first.items()).containsExactly("a", "b");
    assertThat(first.totalPages()).isEqualTo(3);
    assertThat(first.hasNext()).isTrue();
    assertThat(first.hasPrevious()).isFalse();

    PageResponse<String> empty = PageResponse.of(List.of(), 0, 10, 0);
    assertThat(empty.totalPages()).isZero();
    assertThat(empty.hasNext()).isFalse();
    assertThat(empty.hasPrevious()).isFalse();

    assertThatThrownBy(() -> PageResponse.of(List.of(), -1, 10, 0))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> PageResponse.of(List.of(), 0, 0, 0))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
