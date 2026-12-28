package com.lingolife.backend.interior.service.impl;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.interior.dto.response.InteriorLayoutResponse;
import com.lingolife.backend.interior.entity.BuildingFloor;
import com.lingolife.backend.interior.entity.ObjectDefinition;
import com.lingolife.backend.interior.mapper.InteriorMapper;
import com.lingolife.backend.interior.repository.BuildingFloorRepository;
import com.lingolife.backend.interior.repository.ObjectInstanceRepository;
import com.lingolife.backend.interior.repository.SceneZoneRepository;
import com.lingolife.backend.interior.service.InteriorLayoutService;
import com.lingolife.backend.world.enums.WorldStatus;
import com.lingolife.backend.world.repository.BuildingRepository;
import com.lingolife.backend.world.repository.SceneRepository;
import com.lingolife.backend.world.repository.SceneTransitionRepository;
import java.util.LinkedHashMap;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class InteriorLayoutServiceImpl implements InteriorLayoutService {
  private final SceneRepository sceneRepository;

  private final BuildingRepository buildingRepository;

  private final BuildingFloorRepository floorRepository;

  private final SceneZoneRepository zoneRepository;

  private final ObjectInstanceRepository instanceRepository;

  private final SceneTransitionRepository transitionRepository;

  private final InteriorMapper mapper;

  @Override
  @Transactional(readOnly = true)
  public InteriorLayoutResponse findLayout(Long sceneId) {
    var scene =
        sceneRepository
            .findByIdWithWorld(sceneId)
            .filter(
                s ->
                    s.getStatus() == WorldStatus.ACTIVE
                        && s.getWorld().getStatus() == WorldStatus.ACTIVE)
            .orElseThrow(() -> new AppException(ErrorCode.SCENE_NOT_FOUND));
    if (scene.getBuildingId() != null
        && !buildingRepository.existsByIdAndWorldId(
            scene.getBuildingId(), scene.getWorld().getId())) {
      throw new AppException(ErrorCode.INVALID_REQUEST);
    }
    var instances = instanceRepository.findSceneLayout(sceneId);
    var definitions = new LinkedHashMap<Long, ObjectDefinition>();
    for (var instance : instances) {
      var definition = instance.getObjectDefinition();
      definitions.putIfAbsent(definition.getId(), definition);
    }
    var floors =
        scene.getBuildingId() == null
            ? List.<BuildingFloor>of()
            : floorRepository.findByBuildingIdOrderByFloorNumberAsc(scene.getBuildingId());
    return new InteriorLayoutResponse(
        mapper.scene(scene),
        floors.stream().map(mapper::floor).toList(),
        zoneRepository.findBySceneIdOrderByCodeAsc(sceneId).stream().map(mapper::zone).toList(),
        definitions.values().stream().map(mapper::definition).toList(),
        instances.stream()
            .filter(i -> "ACTIVE".equals(i.getStatus()))
            .map(mapper::instance)
            .toList(),
        transitionRepository.findActiveByFromSceneId(sceneId).stream()
            .map(mapper::portal)
            .toList());
  }
}
