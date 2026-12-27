package com.lingolife.backend.avatar.service;

import com.lingolife.backend.avatar.dto.response.AvatarResponse;
import java.util.List;

public interface AvatarService {

  List<AvatarResponse> getActiveAvatars();

  AvatarResponse getActiveAvatarById(Long avatarId);
}
