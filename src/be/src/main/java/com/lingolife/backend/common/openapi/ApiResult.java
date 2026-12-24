package com.lingolife.backend.common.openapi;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Compact documentation for an endpoint's actual response codes. */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface ApiResult {
  String success() default "200";

  String badRequest() default "";

  String notFound() default "";

  String conflict() default "";

  String tooManyRequests() default "";
}
