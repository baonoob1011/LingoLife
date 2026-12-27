package com.lingolife.backend.npc.service;

import com.lingolife.backend.npc.domain.NpcMotion;
import java.util.List;

public interface NpcSimulationService {
  void initialize();

  void advance(double dtSeconds, long serverTick);

  List<NpcMotion> snapshotForScene(Long sceneId);
}
