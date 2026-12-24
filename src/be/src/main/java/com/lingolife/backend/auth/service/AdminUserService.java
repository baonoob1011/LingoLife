package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.request.UserListQuery;
import com.lingolife.backend.auth.dto.response.AccountResponse;
import com.lingolife.backend.auth.dto.response.UserPageResponse;

public interface AdminUserService {
  UserPageResponse list(Long actorId, UserListQuery query);

  UserPageResponse pending(Long actorId, UserListQuery query);

  AccountResponse detail(Long actorId, Long targetId);

  AccountResponse approve(Long actorId, Long targetId);

  AccountResponse reject(Long actorId, Long targetId);

  AccountResponse changeStatus(Long actorId, Long targetId, String status);
}
