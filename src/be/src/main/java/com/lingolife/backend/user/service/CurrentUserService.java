package com.lingolife.backend.user.service;

import com.lingolife.backend.user.entity.User;
import org.springframework.security.oauth2.jwt.Jwt;

public interface CurrentUserService {

  Jwt requireCurrentJwt();

  String requireCurrentCognitoSub();

  User requireCurrentUser();

  Long requireCurrentUserId();
}
