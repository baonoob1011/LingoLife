package com.lingolife.backend.world.service.impl;

import com.lingolife.backend.world.dto.response.WorldVehicleResponse;
import com.lingolife.backend.world.mapper.WorldVehicleMapper;
import com.lingolife.backend.world.repository.WorldVehicleRepository;
import com.lingolife.backend.world.service.WorldVehicleService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class WorldVehicleServiceImpl implements WorldVehicleService {

  private final WorldVehicleRepository worldVehicleRepository;

  private final WorldVehicleMapper worldVehicleMapper;

  @Override
  @Transactional(readOnly = true)
  public List<WorldVehicleResponse> findByWorld(String worldCode) {
    return worldVehicleRepository
        .findByWorldCodeAndActiveTrueOrderBySortOrderAsc(worldCode)
        .stream()
        .map(worldVehicleMapper::toResponse)
        .toList();
  }
}
