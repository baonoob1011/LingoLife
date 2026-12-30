package com.lingolife.backend.admin.service.impl;

import com.lingolife.backend.admin.dto.response.AdminNpcKnowledgeResponse;
import com.lingolife.backend.admin.dto.response.AdminNpcResponse;
import com.lingolife.backend.admin.mapper.AdminNpcMapper;
import com.lingolife.backend.admin.service.AdminNpcService;
import com.lingolife.backend.npc.repository.NpcKnowledgeRepository;
import com.lingolife.backend.npc.repository.NpcRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminNpcServiceImpl implements AdminNpcService {

  private final NpcRepository npcRepository;

  private final NpcKnowledgeRepository npcKnowledgeRepository;

  private final AdminNpcMapper adminNpcMapper;

  @Override
  @Transactional(readOnly = true)
  public List<AdminNpcResponse> listNpcs() {
    return npcRepository.findAllWithSceneBindings().stream()
        .map(adminNpcMapper::toResponse)
        .toList();
  }

  @Override
  @Transactional(readOnly = true)
  public List<AdminNpcKnowledgeResponse> listKnowledge() {
    return npcKnowledgeRepository.findAllWithBindings().stream()
        .map(adminNpcMapper::toKnowledgeResponse)
        .toList();
  }
}
