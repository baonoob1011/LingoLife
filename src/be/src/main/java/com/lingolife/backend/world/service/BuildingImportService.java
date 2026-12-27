package com.lingolife.backend.world.service;

import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.entity.SpawnPoint;
import com.lingolife.backend.world.entity.World;

public interface BuildingImportService {
  void importCatalog(World world);

  void linkInterior(String buildingCode, Scene scene, SpawnPoint spawnPoint);
}
