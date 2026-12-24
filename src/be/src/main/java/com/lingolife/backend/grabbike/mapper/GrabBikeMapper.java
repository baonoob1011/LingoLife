package com.lingolife.backend.grabbike.mapper;

import com.lingolife.backend.grabbike.dto.GrabBikeDtos.GrabBikeRideResponse;
import com.lingolife.backend.grabbike.entity.GrabBikeBookingEntity;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface GrabBikeMapper {
  GrabBikeRideResponse toResponse(GrabBikeBookingEntity entity);
}
