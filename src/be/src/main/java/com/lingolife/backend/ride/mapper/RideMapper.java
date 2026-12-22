package com.lingolife.backend.ride.mapper;

import com.lingolife.backend.ride.dto.response.RideState;
import com.lingolife.backend.ride.dto.response.RideView;
import com.lingolife.backend.ride.entity.Player;
import com.lingolife.backend.ride.entity.Ride;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface RideMapper {
  RideView view(Player player);

  RideState view(Ride ride);
}
