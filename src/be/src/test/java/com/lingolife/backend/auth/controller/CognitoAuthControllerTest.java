package com.lingolife.backend.auth.controller;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.lingolife.backend.auth.dto.response.AuthSessionResponse;
import com.lingolife.backend.auth.dto.response.TokenResponse;
import com.lingolife.backend.auth.service.CognitoAuthService;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.common.exception.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class CognitoAuthControllerTest {

  private final CognitoAuthService authService = mock(CognitoAuthService.class);
  private final CognitoAuthController controller = new CognitoAuthController(authService);
  private final MockMvc mvc =
      MockMvcBuilders.standaloneSetup(controller)
          .setControllerAdvice(new GlobalExceptionHandler())
          .build();

  @Test
  void loginDelegatesToServiceAndReturnsApiResponseWithHeaders() throws Exception {
    HttpHeaders headers = new HttpHeaders();
    headers.setCacheControl(CacheControl.noStore());
    headers.add(HttpHeaders.SET_COOKIE, "lingolife_refresh=abc; HttpOnly");
    when(authService.login(any()))
        .thenReturn(
            new AuthSessionResponse(new TokenResponse("access-jwt", "Bearer", 3600), headers));

    mvc.perform(
            post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\"learner@example.com\",\"password\":\"password123\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.success").value(true))
        .andExpect(jsonPath("$.data.accessToken").value("access-jwt"))
        .andExpect(header().string("Set-Cookie", containsString("HttpOnly")));

    verify(authService).login(any());
  }

  @Test
  void loginRejectsBlankCredentialsBeforeCallingService() throws Exception {
    mvc.perform(
            post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\" \",\"password\":\"password123\"}"))
        .andExpect(status().isBadRequest());

    verifyNoInteractions(authService);
  }

  @Test
  void refreshDelegatesToServiceAndReturnsNewAccessToken() throws Exception {
    when(authService.refresh(any()))
        .thenReturn(
            new AuthSessionResponse(
                new TokenResponse("new-access", "Bearer", 3600), new HttpHeaders()));

    mvc.perform(post("/api/auth/refresh"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.accessToken").value("new-access"));

    verify(authService).refresh(any());
  }

  @Test
  void refreshPropagatesUnauthorizedFromService() throws Exception {
    when(authService.refresh(any())).thenThrow(AppException.unauthorized());

    mvc.perform(post("/api/auth/refresh")).andExpect(status().isUnauthorized());
  }

  @Test
  void logoutDelegatesToServiceAndReturnsMessageWithClearCookieHeader() throws Exception {
    HttpHeaders headers = new HttpHeaders();
    headers.add(HttpHeaders.SET_COOKIE, "lingolife_refresh=; Max-Age=0");
    when(authService.logout(any())).thenReturn(headers);

    mvc.perform(post("/api/auth/logout"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.success").value(true))
        .andExpect(jsonPath("$.message").value("Logged out"))
        .andExpect(header().string("Set-Cookie", containsString("Max-Age=0")));

    verify(authService).logout(any());
  }
}
