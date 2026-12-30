package com.lingolife.backend.world.service;

import com.lingolife.backend.world.dto.response.WorldVehicleResponse;
import java.util.List;

public interface WorldVehicleService {

  List<WorldVehicleResponse> findByWorld(String worldCode);
}
