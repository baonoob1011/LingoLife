package com.lingolife.backend.npc.service.impl;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.DomainException;
import com.lingolife.backend.npc.dto.response.NpcEmployeeResponse;
import com.lingolife.backend.npc.dto.response.NpcPromptProfileResponse;
import com.lingolife.backend.npc.mapper.NpcMapper;
import com.lingolife.backend.npc.repository.NpcEmployeeRepository;
import com.lingolife.backend.npc.service.NpcDirectoryService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NpcDirectoryServiceImpl implements NpcDirectoryService {
  private final NpcEmployeeRepository employeeRepository;
  private final NpcMapper npcMapper;

  @Override
  @Cacheable(cacheNames = "npcByBuilding", key = "#buildingId")
  public List<NpcEmployeeResponse> listByBuilding(Long buildingId) {
    return employeeRepository.findByBuildingIdAndActiveTrueOrderByIdAsc(buildingId).stream()
        .map(npcMapper::toEmployeeDto)
        .toList();
  }

  @Override
  @Cacheable(cacheNames = "npcById", key = "#npcId")
  public NpcEmployeeResponse getById(Long npcId) {
    return employeeRepository
        .findByIdAndActiveTrue(npcId)
        .map(npcMapper::toEmployeeDto)
        .orElseThrow(() -> new DomainException(ErrorCode.NPC_NOT_FOUND));
  }

  @Override
  @Cacheable(cacheNames = "npcByCode", key = "#npcCode")
  public NpcEmployeeResponse getByCode(String npcCode) {
    return employeeRepository
        .findByNpcCodeAndActiveTrue(npcCode)
        .map(npcMapper::toEmployeeDto)
        .orElseThrow(() -> new DomainException(ErrorCode.NPC_NOT_FOUND));
  }

  @Override
  @Cacheable(cacheNames = "npcPromptProfile", key = "#npcId")
  public NpcPromptProfileResponse getPromptProfile(Long npcId) {
    return employeeRepository
        .findByIdAndActiveTrue(npcId)
        .map(npcMapper::toPromptProfileDto)
        .orElseThrow(() -> new DomainException(ErrorCode.NPC_NOT_FOUND));
  }
}
