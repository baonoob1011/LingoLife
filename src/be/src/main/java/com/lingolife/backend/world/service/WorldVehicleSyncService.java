package com.lingolife.backend.world.service;

import com.lingolife.backend.world.domain.VehicleMotion;
import java.util.List;

public interface WorldVehicleSyncService {

  List<VehicleMotion> snapshot(String worldCode);

  void updateStates(String worldCode, List<VehicleMotion> updates);

  void flushDirtyToDb();
}
