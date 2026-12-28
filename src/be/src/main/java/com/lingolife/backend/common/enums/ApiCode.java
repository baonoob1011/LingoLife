package com.lingolife.backend.common.enums;

/** Standard machine-readable codes returned in {@code ApiResponse.code}. */
public final class ApiCode {
  public static final String OK = "OK";

  public static final String CREATED = "CREATED";

  public static final String BAD_REQUEST = "BAD_REQUEST";

  public static final String VALIDATION_ERROR = "VALIDATION_ERROR";

  public static final String UNAUTHORIZED = "UNAUTHORIZED";

  public static final String FORBIDDEN = "FORBIDDEN";

  public static final String NOT_FOUND = "NOT_FOUND";

  public static final String CONFLICT = "CONFLICT";

  public static final String TOO_MANY_REQUESTS = "TOO_MANY_REQUESTS";

  public static final String INTERNAL_ERROR = "INTERNAL_ERROR";

  private ApiCode() {}
}
