package com.lingolife.backend.user.service.impl;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.common.security.SecurityContextHelper;
import com.lingolife.backend.user.entity.User;
import com.lingolife.backend.user.repository.UserRepository;
import com.lingolife.backend.user.service.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CurrentUserServiceImpl implements CurrentUserService {

  private final SecurityContextHelper securityContextHelper;

  private final UserRepository userRepository;

  @Override
  public Jwt requireCurrentJwt() {
    return securityContextHelper.requireJwt();
  }

  @Override
  public String requireCurrentCognitoSub() {
    return securityContextHelper.requireSubject();
  }

  @Override
  @Transactional(readOnly = true)
  public User requireCurrentUser() {
    String cognitoSub = securityContextHelper.requireSubject();
    return userRepository
        .findByCognitoSub(cognitoSub)
        .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));
  }

  @Override
  @Transactional(readOnly = true)
  public Long requireCurrentUserId() {
    return requireCurrentUser().getId();
  }
}
