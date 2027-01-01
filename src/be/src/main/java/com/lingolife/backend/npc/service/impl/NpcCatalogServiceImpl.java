package com.lingolife.backend.npc.service.impl;

import com.lingolife.backend.common.enums.DataVerificationStatus;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.npc.dto.response.NpcDialogueScriptResponse;
import com.lingolife.backend.npc.dto.response.NpcResponse;
import com.lingolife.backend.npc.entity.NpcKnowledge;
import com.lingolife.backend.npc.mapper.NpcMapper;
import com.lingolife.backend.npc.repository.NpcKnowledgeRepository;
import com.lingolife.backend.npc.repository.NpcRepository;
import com.lingolife.backend.npc.service.NpcCatalogService;
import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.enums.WorldStatus;
import com.lingolife.backend.world.repository.SceneRepository;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class NpcCatalogServiceImpl implements NpcCatalogService {

  private static final Logger LOG = LoggerFactory.getLogger(NpcCatalogServiceImpl.class);

  private final NpcRepository npcRepository;

  private final NpcKnowledgeRepository npcKnowledgeRepository;

  private final SceneRepository sceneRepository;

  private final NpcMapper npcMapper;

  @Override
  @Transactional(readOnly = true)
  public List<NpcResponse> findActiveByWorldAndScene(Long worldId, Long sceneId) {
    Scene scene =
        sceneRepository
            .findByIdWithWorld(sceneId)
            .filter(candidate -> candidate.getWorld().getId().equals(worldId))
            .filter(candidate -> candidate.getStatus() == WorldStatus.ACTIVE)
            .filter(candidate -> candidate.getWorld().getStatus() == WorldStatus.ACTIVE)
            .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));

    return findActiveForScene(worldId, scene);
  }

  @Override
  @Transactional(readOnly = true)
  public List<NpcResponse> findActiveByWorldAndSceneCode(Long worldId, String sceneCode) {
    Scene scene =
        sceneRepository
            .findByCodeWithWorld(sceneCode)
            .filter(candidate -> candidate.getWorld().getId().equals(worldId))
            .filter(candidate -> candidate.getStatus() == WorldStatus.ACTIVE)
            .filter(candidate -> candidate.getWorld().getStatus() == WorldStatus.ACTIVE)
            .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
    return findActiveForScene(worldId, scene);
  }

  @Override
  @Transactional(readOnly = true)
  public List<NpcDialogueScriptResponse> findDialogueScriptsByBuilding(
      Long buildingId, String locale) {
    if (buildingId == null) {
      return List.of();
    }
    String requestedLocale = normalizeLocale(locale);
    List<NpcKnowledge> buildingKnowledge =
        npcKnowledgeRepository.findByBuildingIdOrderByPriorityDesc(buildingId);
    Instant now = Instant.now();
    List<NpcKnowledge> scripts = dialogueScripts(buildingKnowledge, requestedLocale, now);
    if (scripts.isEmpty() && !requestedLocale.equals("en-US")) {
      scripts =
          dialogueScripts(
              buildingKnowledge, Locale.forLanguageTag(requestedLocale).getLanguage(), now);
      if (scripts.isEmpty()) {
        scripts = dialogueScripts(buildingKnowledge, "en-US", now);
      }
    }
    return scripts.stream().map(npcMapper::toDialogueScriptResponse).toList();
  }

  private List<NpcKnowledge> dialogueScripts(
      List<NpcKnowledge> knowledge, String locale, Instant now) {
    return knowledge.stream()
        .filter(NpcKnowledge::isActive)
        .filter(item -> isDialogueScript(item.getCategory()))
        .filter(
            item ->
                item.getVerificationStatus() == DataVerificationStatus.VERIFIED
                    || item.getVerificationStatus() == DataVerificationStatus.SIMULATED)
        .filter(item -> item.getEffectiveFrom() == null || !item.getEffectiveFrom().isAfter(now))
        .filter(item -> item.getEffectiveUntil() == null || item.getEffectiveUntil().isAfter(now))
        .filter(
            item ->
                item.getLanguage().equalsIgnoreCase(locale)
                    || (!locale.contains("-")
                        && Locale.forLanguageTag(item.getLanguage())
                            .getLanguage()
                            .equalsIgnoreCase(locale)))
        .toList();
  }

  private List<NpcResponse> findActiveForScene(Long worldId, Scene scene) {
    long missingSpawnCount = npcRepository.countActiveWithoutSpawn(worldId, scene.getId());
    if (missingSpawnCount > 0) {
      LOG.warn(
          "Skipped {} active NPC records without spawn points in scene {}",
          missingSpawnCount,
          scene.getCode());
    }

    return npcRepository.findActiveForScene(worldId, scene.getId(), WorldStatus.ACTIVE).stream()
        .map(npcMapper::toResponse)
        .toList();
  }

  private String normalizeLocale(String locale) {
    if (locale == null || locale.isBlank()) {
      return "en-US";
    }
    Locale parsed = Locale.forLanguageTag(locale.trim());
    if (parsed.getCountry().isBlank()) {
      return switch (parsed.getLanguage().toLowerCase(Locale.ROOT)) {
        case "en" -> "en-US";
        case "vi" -> "vi-VN";
        case "ja" -> "ja-JP";
        case "zh" -> "zh-CN";
        default -> parsed.toLanguageTag();
      };
    }
    return parsed.toLanguageTag();
  }

  private boolean isDialogueScript(String category) {
    return category != null && category.startsWith("DIALOGUE_SCRIPT_");
  }
}
