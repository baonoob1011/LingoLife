package com.lingolife.backend.admin.service.impl;

import com.lingolife.backend.admin.dto.request.InteriorObjectRequest;
import com.lingolife.backend.admin.service.AdminInteriorService;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.interior.dto.response.InteriorDefinitionResponse;
import com.lingolife.backend.interior.dto.response.InteriorInstanceResponse;
import com.lingolife.backend.interior.entity.ObjectInstance;
import com.lingolife.backend.interior.mapper.InteriorMapper;
import com.lingolife.backend.interior.repository.ObjectDefinitionRepository;
import com.lingolife.backend.interior.repository.ObjectInstanceRepository;
import com.lingolife.backend.interior.repository.SceneZoneRepository;
import com.lingolife.backend.interior.service.InteriorCollisionService;
import com.lingolife.backend.world.enums.WorldStatus;
import com.lingolife.backend.world.repository.SceneRepository;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminInteriorServiceImpl implements AdminInteriorService {
  private final SceneRepository sceneRepository;

  private final SceneZoneRepository zoneRepository;

  private final ObjectDefinitionRepository definitionRepository;

  private final ObjectInstanceRepository instanceRepository;

  private final InteriorMapper mapper;

  private final InteriorCollisionService collisions;

  @Override
  @Transactional(readOnly = true)
  public List<InteriorDefinitionResponse> definitions() {
    return definitionRepository.findByStatusOrderByCodeAsc("ACTIVE").stream()
        .map(mapper::definition)
        .toList();
  }

  @Override
  @Transactional
  public InteriorInstanceResponse create(Long sceneId, InteriorObjectRequest request) {
    var scene =
        sceneRepository
            .findByIdForInteriorUpdate(sceneId)
            .filter(s -> s.getStatus() == WorldStatus.ACTIVE)
            .orElseThrow(() -> new AppException(ErrorCode.SCENE_NOT_FOUND));
    if (instanceRepository.findByCode(request.code()).isPresent()) {
      invalid();
    }
    var instance = ObjectInstance.builder().scene(scene).code(request.code()).build();
    apply(sceneId, instance, request);
    var saved = instanceRepository.saveAndFlush(instance);
    collisions.invalidateAfterCommit(sceneId);
    return mapper.instance(saved);
  }

  @Override
  @Transactional
  public InteriorInstanceResponse update(
      Long sceneId, Long objectId, InteriorObjectRequest request) {
    sceneRepository
        .findByIdForInteriorUpdate(sceneId)
        .orElseThrow(() -> new AppException(ErrorCode.SCENE_NOT_FOUND));
    var instance = find(sceneId, objectId);
    checkVersion(instance, request.version());
    if (!instance.getCode().equals(request.code())) {
      invalid();
    }
    apply(sceneId, instance, request);
    instanceRepository.flush();
    collisions.invalidateAfterCommit(sceneId);
    return mapper.instance(instance);
  }

  @Override
  @Transactional
  public void deactivate(Long sceneId, Long objectId, Long version) {
    sceneRepository
        .findByIdForInteriorUpdate(sceneId)
        .orElseThrow(() -> new AppException(ErrorCode.SCENE_NOT_FOUND));
    var instance = find(sceneId, objectId);
    checkVersion(instance, version);
    if (instanceRepository.findSceneLayout(sceneId).stream()
        .anyMatch(
            i ->
                i.getParentInstance() != null
                    && i.getParentInstance().getId().equals(objectId)
                    && "ACTIVE".equals(i.getStatus()))) {
      invalid();
    }
    instance.setStatus("INACTIVE");
    collisions.invalidateAfterCommit(sceneId);
  }

  private ObjectInstance find(Long sceneId, Long id) {
    return instanceRepository.findSceneLayout(sceneId).stream()
        .filter(i -> i.getId().equals(id))
        .findFirst()
        .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
  }

  private void checkVersion(ObjectInstance instance, Long version) {
    if (version == null || !version.equals(instance.getVersion())) {
      throw new AppException(ErrorCode.CONCURRENT_MODIFICATION);
    }
  }

  private void apply(Long sceneId, ObjectInstance instance, InteriorObjectRequest r) {
    if (!("ACTIVE".equals(r.status()) || "INACTIVE".equals(r.status()))
        || !(r.parentId() == null
            ? "SCENE".equals(r.coordinateSpace())
            : "LOCAL".equals(r.coordinateSpace()))
        || !finite(
            r.posX(),
            r.posY(),
            r.posZ(),
            r.rotX(),
            r.rotY(),
            r.rotZ(),
            r.scaleX(),
            r.scaleY(),
            r.scaleZ())
        || r.scaleX() <= 0
        || r.scaleY() <= 0
        || r.scaleZ() <= 0) {
      invalid();
    }
    var definition =
        definitionRepository
            .findById(r.definitionId())
            .filter(d -> "ACTIVE".equals(d.getStatus()))
            .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
    var zone =
        r.zoneId() == null
            ? null
            : zoneRepository
                .findById(r.zoneId())
                .filter(z -> z.getScene().getId().equals(sceneId))
                .orElseThrow(() -> new AppException(ErrorCode.INVALID_REQUEST));
    ObjectInstance parent = null;
    if (r.parentId() != null) {
      Map<Long, ObjectInstance> byId = new HashMap<>();
      for (var item : instanceRepository.findSceneLayout(sceneId)) {
        byId.put(item.getId(), item);
      }
      parent = byId.get(r.parentId());
      if (parent == null || !"ACTIVE".equals(parent.getStatus())) {
        invalid();
      }
      var visited = new HashSet<Long>();
      for (var cursor = parent; cursor != null; cursor = cursor.getParentInstance()) {
        if (!visited.add(cursor.getId()) || cursor.getId().equals(instance.getId())) {
          invalid();
        }
      }
    }
    if ("INACTIVE".equals(r.status())
        && instance.getId() != null
        && instanceRepository.findSceneLayout(sceneId).stream()
            .anyMatch(
                i ->
                    i.getParentInstance() != null
                        && i.getParentInstance().getId().equals(instance.getId())
                        && "ACTIVE".equals(i.getStatus()))) {
      invalid();
    }
    instance.setName(r.name());
    instance.setObjectDefinition(definition);
    instance.setSceneZone(zone);
    instance.setParentInstance(parent);
    instance.setCoordinateSpace(r.coordinateSpace());
    instance.setStatus(r.status());
    instance.setPosX(r.posX());
    instance.setPosY(r.posY());
    instance.setPosZ(r.posZ());
    instance.setRotX(r.rotX());
    instance.setRotY(r.rotY());
    instance.setRotZ(r.rotZ());
    instance.setScaleX(r.scaleX());
    instance.setScaleY(r.scaleY());
    instance.setScaleZ(r.scaleZ());
    instance.setPropertyOverrides(r.propertyOverrides());
  }

  private boolean finite(Double... values) {
    for (Double value : values) {
      if (value == null || !Double.isFinite(value)) {
        return false;
      }
    }
    return true;
  }

  private void invalid() {
    throw new AppException(ErrorCode.INVALID_REQUEST);
  }
}
