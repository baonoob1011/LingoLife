package com.lingolife.backend.profile.mapper;

import com.lingolife.backend.avatar.mapper.AvatarMapper;
import com.lingolife.backend.profile.dto.response.PlayerProfileResponse;
import com.lingolife.backend.profile.entity.PlayerProfile;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring", uses = AvatarMapper.class)
public interface PlayerProfileMapper {

  @Mapping(target = "userId", source = "user.id")
  PlayerProfileResponse toResponse(PlayerProfile profile);
}
