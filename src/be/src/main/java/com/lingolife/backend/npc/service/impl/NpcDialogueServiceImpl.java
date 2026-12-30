package com.lingolife.backend.npc.service.impl;

import com.lingolife.backend.npc.dto.request.NpcDialogueRequest;
import com.lingolife.backend.npc.dto.response.NpcDialogueResponse;
import com.lingolife.backend.npc.entity.Npc;
import com.lingolife.backend.npc.entity.NpcKnowledge;
import com.lingolife.backend.npc.repository.NpcKnowledgeRepository;
import com.lingolife.backend.npc.repository.NpcRepository;
import com.lingolife.backend.npc.service.NpcDialogueService;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class NpcDialogueServiceImpl implements NpcDialogueService {

  private static final String DEFAULT_MODE = "FREE_TALK";

  private static final String FALLBACK_PROVIDER = "db-grounded-retrieval";

  private static final int MIN_TOKEN_LENGTH = 3;

  private final NpcRepository npcRepository;

  private final NpcKnowledgeRepository npcKnowledgeRepository;

  @Override
  @Transactional(readOnly = true)
  public NpcDialogueResponse converse(String npcCode, NpcDialogueRequest request) {
    Npc npc =
        npcRepository
            .findByNpcCode(npcCode)
            .orElseThrow(
                () ->
                    new ResponseStatusException(HttpStatus.NOT_FOUND, "NPC not found: " + npcCode));

    List<NpcKnowledge> knowledge = new ArrayList<>();
    if (npc.getBuilding() != null) {
      knowledge.addAll(
          npcKnowledgeRepository.findByBuildingIdOrderByPriorityDesc(npc.getBuilding().getId()));
    }
    if (npc.getRole() != null) {
      knowledge.addAll(
          npcKnowledgeRepository.findByRoleIdOrderByPriorityDesc(npc.getRole().getId()));
    }

    String mode =
        request.mode() == null || request.mode().isBlank()
            ? DEFAULT_MODE
            : request.mode().trim().toUpperCase(Locale.ROOT);
    String roleCode = npc.getRole() != null ? npc.getRole().getRoleCode() : "UNKNOWN";
    List<String> topics = knowledge.stream().map(NpcKnowledge::getTopic).distinct().toList();
    String reply = selectBestGroundedReply(npc, request.message(), knowledge);

    return new NpcDialogueResponse(
        npc.getNpcCode(), npc.getName(), roleCode, reply, mode, FALLBACK_PROVIDER, topics);
  }

  private String selectBestGroundedReply(Npc npc, String rawMessage, List<NpcKnowledge> knowledge) {
    Set<String> queryTokens = tokenize(rawMessage);
    NpcKnowledge bestMatch =
        knowledge.stream()
            .filter(item -> item.getContent() != null && !item.getContent().isBlank())
            .max(
                Comparator.comparingInt(
                        (NpcKnowledge item) -> scoreKnowledgeMatch(item, queryTokens))
                    .thenComparingInt(NpcKnowledge::getPriority))
            .orElse(null);

    if (bestMatch != null && scoreKnowledgeMatch(bestMatch, queryTokens) > 0) {
      return bestMatch.getContent();
    }

    String place =
        npc.getBuilding() != null && npc.getBuilding().getDisplayName() != null
            ? npc.getBuilding().getDisplayName()
            : "here";
    return "Hi, I'm " + npc.getName() + "! Welcome to " + place + ". How can I help you today?";
  }

  private int scoreKnowledgeMatch(NpcKnowledge item, Set<String> queryTokens) {
    if (queryTokens.isEmpty()) {
      return 0;
    }
    Set<String> topicTokens = tokenize(item.getTopic());
    Set<String> contentTokens = tokenize(item.getContent());
    int score = 0;
    for (String token : queryTokens) {
      if (topicTokens.contains(token)) {
        score += 3;
      }
      if (contentTokens.contains(token)) {
        score += 1;
      }
    }
    return score;
  }

  private Set<String> tokenize(String text) {
    Set<String> tokens = new HashSet<>();
    if (text == null || text.isBlank()) {
      return tokens;
    }
    String[] parts = text.toLowerCase(Locale.ROOT).split("[^a-z0-9]+");
    for (String part : parts) {
      if (part.length() >= MIN_TOKEN_LENGTH) {
        tokens.add(part);
      }
    }
    return tokens;
  }
}
