package com.lingolife.backend.npc.service;

import com.lingolife.backend.npc.domain.NpcCatalogContext;
import java.util.Optional;

public interface NpcCatalogContextProvider {
  Optional<NpcCatalogContext> findActiveCatalogByBuildingId(Long buildingId, String locale);
}
