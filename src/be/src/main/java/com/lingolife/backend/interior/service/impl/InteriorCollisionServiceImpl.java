package com.lingolife.backend.interior.service.impl;

import com.lingolife.backend.interior.domain.InteriorCollider;
import com.lingolife.backend.interior.helper.InteriorTransforms;
import com.lingolife.backend.interior.repository.ObjectInstanceRepository;
import com.lingolife.backend.interior.service.InteriorCollisionService;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
@RequiredArgsConstructor
public class InteriorCollisionServiceImpl implements InteriorCollisionService {
  private static final Pattern LOCAL_MODEL =
      Pattern.compile("^/assets/[A-Za-z0-9_./-]+\\.(glb|gltf)$", Pattern.CASE_INSENSITIVE);

  private final ObjectInstanceRepository instances;

  private final Map<Long, List<InteriorCollider>> cache = new ConcurrentHashMap<>();

  @Override
  public List<InteriorCollider> forScene(Long sceneId) {
    return cache.computeIfAbsent(sceneId, this::load);
  }

  private List<InteriorCollider> load(Long sceneId) {
    var objects = instances.findSceneLayout(sceneId);
    var transforms = new InteriorTransforms(objects);
    List<InteriorCollider> colliders = new ArrayList<>();
    for (var object : objects) {
      if (!"ACTIVE".equals(object.getStatus())) {
        continue;
      }
      var properties = object.getObjectDefinition().getDefaultProperties();
      var asset = object.getObjectDefinition().getAsset();
      if (asset != null
          && (!"ACTIVE".equals(asset.getStatus())
              || !("GLB".equals(asset.getAssetType()) || "GLTF".equals(asset.getAssetType()))
              || !LOCAL_MODEL.matcher(asset.getUri()).matches()
              || asset.getUri().contains(".."))) {
        continue;
      }
      if (properties == null
          || !(properties.get("collider") instanceof Map<?, ?> shape)
          || !(shape.get("halfX") instanceof Number x)
          || !(shape.get("halfZ") instanceof Number z)) {
        continue;
      }
      double halfX = x.doubleValue(), halfZ = z.doubleValue();
      if (!Double.isFinite(halfX) || !Double.isFinite(halfZ) || halfX <= 0 || halfZ <= 0) {
        continue;
      }
      var collider = transforms.collider(object, halfX, halfZ);
      if (collider != null) {
        colliders.add(collider);
      }
    }
    return List.copyOf(colliders);
  }

  @Override
  public void invalidateAfterCommit(Long sceneId) {
    if (!TransactionSynchronizationManager.isSynchronizationActive()) {
      cache.remove(sceneId);
      return;
    }
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCommit() {
            cache.remove(sceneId);
          }
        });
  }
}
