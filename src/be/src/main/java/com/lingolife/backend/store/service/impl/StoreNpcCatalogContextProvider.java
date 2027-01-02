package com.lingolife.backend.store.service.impl;

import com.lingolife.backend.npc.domain.NpcCatalogContext;
import com.lingolife.backend.npc.service.NpcCatalogContextProvider;
import com.lingolife.backend.store.mapper.StoreNpcCatalogContextMapper;
import com.lingolife.backend.store.service.StoreBusinessService;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class StoreNpcCatalogContextProvider implements NpcCatalogContextProvider {

  private final StoreBusinessService storeBusinessService;

  private final StoreNpcCatalogContextMapper mapper;

  @Override
  public boolean hasAccessibleStore(Long buildingId) {
    return storeBusinessService.hasAccessibleStore(buildingId);
  }

  @Override
  public boolean hasActiveCatalogItems(Long buildingId) {
    return storeBusinessService.hasActiveCatalogItems(buildingId);
  }

  @Override
  public Optional<NpcCatalogContext> findActiveCatalogByBuildingId(Long buildingId, String locale) {
    return storeBusinessService.catalogByBuildingId(buildingId, locale).map(mapper::toContext);
  }
}
