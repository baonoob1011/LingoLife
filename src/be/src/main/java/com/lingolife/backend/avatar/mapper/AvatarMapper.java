package com.lingolife.backend.avatar.mapper;

import com.lingolife.backend.avatar.dto.response.AvatarResponse;
import com.lingolife.backend.avatar.entity.Avatar;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface AvatarMapper {

  AvatarResponse toResponse(Avatar avatar);
}
