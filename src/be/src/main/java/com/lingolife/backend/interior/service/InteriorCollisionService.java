package com.lingolife.backend.interior.service;

import com.lingolife.backend.interior.domain.InteriorCollider;
import java.util.List;

public interface InteriorCollisionService {
  List<InteriorCollider> forScene(Long sceneId);

  void invalidateAfterCommit(Long sceneId);
}
