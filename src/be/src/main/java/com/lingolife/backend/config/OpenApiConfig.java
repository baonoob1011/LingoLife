package com.lingolife.backend.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import java.util.List;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {
  @Bean
  OpenAPI lingolifeOpenApi() {
    return new OpenAPI()
        .info(
            new Info()
                .title("LingoLife API")
                .version("1.0")
                .description(
                    "For account APIs: execute GET /api/auth/csrf, copy its token into Authorize > csrfToken, "
                        + "then register or log in. Copy the login accessToken into Authorize > bearerAuth to call /api/auth/me. "
                        + "Cookies are managed by the browser. Refresh/logout need the CSRF token and refresh cookie."))
        .components(
            new Components()
                .addSecuritySchemes(
                    "bearerAuth",
                    new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP)
                        .scheme("bearer")
                        .bearerFormat("JWT")
                        .description(
                            "Paste the accessToken from login/refresh without the Bearer prefix. Used only by protected account endpoints."))
                .addSecuritySchemes(
                    "csrfToken",
                    new SecurityScheme()
                        .type(SecurityScheme.Type.APIKEY)
                        .in(SecurityScheme.In.HEADER)
                        .name("X-XSRF-TOKEN")
                        .description(
                            "Paste the token from GET /api/auth/csrf. Required for auth POST/PATCH and admin POST/PATCH requests; retain the matching browser cookie.")));
  }

  @Bean
  OpenApiCustomizer accountMutationSecurity() {
    return api -> {
      if (api.getPaths() == null) {
        return;
      }
      api.getPaths()
          .forEach(
              (path, item) -> {
                if (path.startsWith("/api/admin/") || path.equals("/api/auth/me")) {
                  var required =
                      List.of(new SecurityRequirement().addList("bearerAuth").addList("csrfToken"));
                  if (item.getPost() != null) {
                    item.getPost().setSecurity(required);
                  }
                  if (item.getPatch() != null) {
                    item.getPatch().setSecurity(required);
                  }
                }
              });
    };
  }
}
