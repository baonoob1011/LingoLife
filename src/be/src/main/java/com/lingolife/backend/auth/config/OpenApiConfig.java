package com.lingolife.backend.auth.config;

import com.lingolife.backend.auth.dto.KeycloakSettings;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.OAuthFlow;
import io.swagger.v3.oas.models.security.OAuthFlows;
import io.swagger.v3.oas.models.security.Scopes;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import java.util.List;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {
  @Bean
  OpenAPI lingolifeOpenApi(ObjectProvider<KeycloakSettings> settings) {
    OpenAPI api =
        new OpenAPI()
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
    KeycloakSettings keycloak = settings.getIfAvailable();
    if (keycloak != null) {
      api.getInfo()
          .description(
              "Đăng nhập Keycloak qua Authorize (Authorization Code + PKCE). Lấy CSRF token tại /api/auth/csrf cho POST/PATCH. Tài khoản tạo trên Keycloak cần gọi /api/auth/enroll trước khi sử dụng LingoLife.");
      api.getComponents()
          .addSecuritySchemes(
              "bearerAuth",
              new SecurityScheme()
                  .type(SecurityScheme.Type.OAUTH2)
                  .flows(
                      new OAuthFlows()
                          .authorizationCode(
                              new OAuthFlow()
                                  .authorizationUrl(
                                      keycloak.issuerUri() + "/protocol/openid-connect/auth")
                                  .tokenUrl(keycloak.issuerUri() + "/protocol/openid-connect/token")
                                  .scopes(
                                      new Scopes()
                                          .addString("openid", "OpenID Connect")
                                          .addString("profile", "Thông tin hồ sơ")
                                          .addString("email", "Email")))));
    }
    return api;
  }

  @Bean
  OpenApiCustomizer accountMutationSecurity(ObjectProvider<KeycloakSettings> settings) {
    return api -> {
      if (api.getPaths() == null) {
        return;
      }
      api.getPaths()
          .forEach(
              (path, item) -> {
                if (settings.getIfAvailable() == null && path.equals("/api/auth/logout")) {
                  return;
                }
                if (path.startsWith("/api/admin/")
                    || path.equals("/api/auth/me")
                    || path.equals("/api/auth/enroll")
                    || path.equals("/api/auth/logout")) {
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
