package com.lingolife.backend.world.service.impl;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.world.dto.response.BuildingEntranceResponse;
import com.lingolife.backend.world.dto.response.BuildingResponse;
import com.lingolife.backend.world.entity.Building;
import com.lingolife.backend.world.enums.WorldStatus;
import com.lingolife.backend.world.mapper.BuildingMapper;
import com.lingolife.backend.world.repository.BuildingRepository;
import com.lingolife.backend.world.repository.WorldRepository;
import com.lingolife.backend.world.service.BuildingCatalogService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class BuildingCatalogServiceImpl implements BuildingCatalogService {
  private final WorldRepository worldRepository;

  private final BuildingRepository buildingRepository;

  private final BuildingMapper buildingMapper;

  @Override
  @Transactional(readOnly = true)
  public List<BuildingResponse> findByWorld(String worldCode) {
    var world =
        worldRepository
            .findByCode(worldCode)
            .filter(candidate -> candidate.getStatus() == WorldStatus.ACTIVE)
            .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
    return buildingRepository
        .findByWorldCodeAndStatusOrderByCodeAsc(world.getCode(), WorldStatus.ACTIVE)
        .stream()
        .filter(building -> building.getZone().getStatus() == WorldStatus.ACTIVE)
        .map(buildingMapper::toResponse)
        .toList();
  }

  @Override
  @Transactional(readOnly = true)
  public BuildingResponse findByCode(String code) {
    return buildingMapper.toResponse(activeBuilding(code));
  }

  @Override
  @Transactional(readOnly = true)
  public List<BuildingEntranceResponse> findEntrances(String code) {
    return activeBuilding(code).getEntrances().stream().map(buildingMapper::toResponse).toList();
  }

  private Building activeBuilding(String code) {
    return buildingRepository
        .findByCodeAndStatus(code, WorldStatus.ACTIVE)
        .filter(
            building ->
                building.getWorld().getStatus() == WorldStatus.ACTIVE
                    && building.getZone().getStatus() == WorldStatus.ACTIVE)
        .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
  }
}
