package com.lingolife.backend.world.service;

import com.lingolife.backend.world.dto.response.BuildingEntranceResponse;
import com.lingolife.backend.world.dto.response.BuildingResponse;
import java.util.List;

public interface BuildingCatalogService {
  List<BuildingResponse> findByWorld(String worldCode);

  BuildingResponse findByCode(String code);

  List<BuildingEntranceResponse> findEntrances(String code);
}
