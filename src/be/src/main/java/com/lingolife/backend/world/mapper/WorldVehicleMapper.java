package com.lingolife.backend.world.mapper;

import com.lingolife.backend.world.dto.response.WorldVehicleResponse;
import com.lingolife.backend.world.entity.WorldVehicle;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface WorldVehicleMapper {

  WorldVehicleResponse toResponse(WorldVehicle vehicle);
}
