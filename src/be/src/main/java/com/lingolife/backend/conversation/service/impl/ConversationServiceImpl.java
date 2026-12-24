package com.lingolife.backend.conversation.service.impl;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.DomainException;
import com.lingolife.backend.conversation.dto.ConversationDtos.ActionInvocationDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.AllowedActionDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.ConversationMessageDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.ConversationSummaryDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.KnowledgeEntryDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmCoachContext;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmCoachReply;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmTurnContext;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmTurnReply;
import com.lingolife.backend.conversation.dto.ConversationDtos.MemoryItemDto;
import com.lingolife.backend.conversation.entity.NpcConversation;
import com.lingolife.backend.conversation.entity.NpcMemory;
import com.lingolife.backend.conversation.entity.NpcMessage;
import com.lingolife.backend.conversation.entity.NpcPlayerRelationship;
import com.lingolife.backend.conversation.enums.ConversationStatus;
import com.lingolife.backend.conversation.enums.MemoryType;
import com.lingolife.backend.conversation.enums.MessageSender;
import com.lingolife.backend.conversation.gateway.LlmClient;
import com.lingolife.backend.conversation.mapper.ConversationMapper;
import com.lingolife.backend.conversation.repository.NpcActionRepository;
import com.lingolife.backend.conversation.repository.NpcConversationRepository;
import com.lingolife.backend.conversation.repository.NpcKnowledgeRepository;
import com.lingolife.backend.conversation.repository.NpcMemoryRepository;
import com.lingolife.backend.conversation.repository.NpcMessageRepository;
import com.lingolife.backend.conversation.repository.NpcPlayerRelationshipRepository;
import com.lingolife.backend.conversation.service.ConversationService;
import com.lingolife.backend.conversation.service.PlayerRateLimiter;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class ConversationServiceImpl implements ConversationService {
  private static final int MAX_ACTIVE_MEMORIES = 6;
  private static final int MIN_IMPORTANCE = 1;
  private static final int MAX_IMPORTANCE = 5;
  private static final int MAX_FAMILIARITY = 100;
  private static final int FAMILIARITY_STEP = 2;

  private final NpcConversationRepository conversationRepository;
  private final NpcMessageRepository messageRepository;
  private final NpcKnowledgeRepository knowledgeRepository;
  private final NpcActionRepository actionRepository;
  private final NpcPlayerRelationshipRepository relationshipRepository;
  private final NpcMemoryRepository memoryRepository;
  private final ConversationMapper mapper;
  private final LlmClient llmClient;
  private final PlayerRateLimiter rateLimiter;

  @Override
  public ConversationSummaryDto openConversation(Long npcId, UUID playerId, EnglishLevel level) {
    NpcConversation conversation =
        new NpcConversation(npcId, playerId, level != null ? level : EnglishLevel.A2);
    NpcConversation saved = conversationRepository.save(conversation);
    touchRelationship(npcId, playerId);
    return mapper.toSummaryDto(saved);
  }

  @Override
  @Transactional(readOnly = true)
  public ConversationSummaryDto getConversation(UUID conversationId, UUID playerId) {
    return mapper.toSummaryDto(requireOwnedConversation(conversationId, playerId));
  }

  @Override
  @Transactional(readOnly = true)
  public List<ConversationMessageDto> listRecentMessages(UUID conversationId, UUID playerId) {
    requireOwnedConversation(conversationId, playerId);
    List<NpcMessage> desc =
        messageRepository.findTop12ByConversationIdOrderBySequenceNumberDesc(conversationId);
    List<ConversationMessageDto> chronological = new ArrayList<>(desc.size());
    for (int i = desc.size() - 1; i >= 0; i--) {
      chronological.add(mapper.toMessageDto(desc.get(i)));
    }
    return chronological;
  }

  @Override
  @Transactional(readOnly = true)
  public List<ConversationMessageDto> listAllMessages(UUID conversationId, UUID playerId) {
    requireOwnedConversation(conversationId, playerId);
    return messageRepository.findByConversationIdOrderBySequenceNumberAsc(conversationId).stream()
        .map(mapper::toMessageDto)
        .toList();
  }

  @Override
  public ConversationMessageDto recordPlayerMessage(
      UUID conversationId, UUID playerId, String content) {
    NpcConversation conversation = requireActiveOwnedConversation(conversationId, playerId);
    int nextSeq = messageRepository.findMaxSequenceNumberByConversationId(conversationId) + 1;
    NpcMessage msg = new NpcMessage(conversation, MessageSender.PLAYER, content.trim(), nextSeq);
    conversation.setLastActivityAt(Instant.now());
    conversationRepository.save(conversation);
    return mapper.toMessageDto(messageRepository.save(msg));
  }

  @Override
  public ConversationMessageDto recordNpcMessage(
      UUID conversationId,
      UUID playerId,
      String content,
      String translatedContent,
      String grammarFeedback,
      String suggestedResponse) {
    NpcConversation conversation = requireActiveOwnedConversation(conversationId, playerId);
    int nextSeq = messageRepository.findMaxSequenceNumberByConversationId(conversationId) + 1;
    NpcMessage msg = new NpcMessage(conversation, MessageSender.NPC, content, nextSeq);
    msg.setTranslatedContent(translatedContent);
    msg.setGrammarFeedback(grammarFeedback);
    msg.setSuggestedResponse(suggestedResponse);
    conversation.setLastActivityAt(Instant.now());
    conversationRepository.save(conversation);
    return mapper.toMessageDto(messageRepository.save(msg));
  }

  @Override
  public ConversationSummaryDto endConversation(
      UUID conversationId, UUID playerId, String summary) {
    NpcConversation conversation = requireOwnedConversation(conversationId, playerId);
    if (conversation.getStatus() == ConversationStatus.ACTIVE) {
      conversation.setStatus(ConversationStatus.COMPLETED);
      Instant now = Instant.now();
      conversation.setEndedAt(now);
      conversation.setLastActivityAt(now);
      if (summary != null && !summary.isBlank()) {
        conversation.setSummary(summary.trim());
      }
      conversationRepository.save(conversation);
    }
    return mapper.toSummaryDto(conversation);
  }

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = "npcKnowledge", key = "#npcId + ':' + #roleId + ':' + #buildingId")
  public List<KnowledgeEntryDto> loadEffectiveKnowledge(Long npcId, Long roleId, Long buildingId) {
    return knowledgeRepository.findEffectiveKnowledge(npcId, roleId, buildingId).stream()
        .map(mapper::toKnowledgeDto)
        .toList();
  }

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = "npcActions", key = "#roleId")
  public List<AllowedActionDto> loadAllowedActions(Long roleId) {
    return actionRepository.findByRoleIdAndActiveTrueOrderByIdAsc(roleId).stream()
        .map(mapper::toActionDto)
        .toList();
  }

  @Override
  @Transactional(readOnly = true)
  public List<MemoryItemDto> loadActiveMemories(Long npcId, UUID playerId) {
    return relationshipRepository
        .findByNpcIdAndPlayerId(npcId, playerId)
        .map(
            rel ->
                memoryRepository
                    .findActiveMemories(
                        rel.getId(), Instant.now(), PageRequest.of(0, MAX_ACTIVE_MEMORIES))
                    .stream()
                    .map(mapper::toMemoryDto)
                    .toList())
        .orElse(Collections.emptyList());
  }

  @Override
  public void recordMemory(
      Long npcId, UUID playerId, MemoryType memoryType, String content, short importance) {
    if (content == null || content.isBlank()) {
      return;
    }
    String clean = content.trim();
    NpcPlayerRelationship rel = touchRelationship(npcId, playerId);
    if (memoryRepository.existsByRelationshipIdAndMemoryTypeAndMemoryContentIgnoreCaseAndActiveTrue(
        rel.getId(), memoryType, clean)) {
      return;
    }
    short bounded = (short) Math.max(MIN_IMPORTANCE, Math.min(MAX_IMPORTANCE, importance));
    memoryRepository.save(new NpcMemory(rel, memoryType, clean, bounded, null));
  }

  @Override
  @Transactional(propagation = Propagation.NOT_SUPPORTED)
  public void enforceRateLimit(UUID playerId) {
    rateLimiter.checkAndConsume(playerId);
  }

  @Override
  @Transactional(propagation = Propagation.NOT_SUPPORTED)
  public LlmTurnReply generateNpcReply(LlmTurnContext context) {
    LlmTurnReply raw = llmClient.generateNpcTurn(context);
    ActionInvocationDto verifiedAction =
        sanitizeAllowlistedAction(raw.action(), context.allowedActions());
    return new LlmTurnReply(
        raw.reply(),
        raw.translatedContent(),
        raw.suggestedResponses(),
        raw.grammarFeedback(),
        verifiedAction,
        raw.completedObjectiveCodes(),
        raw.matchedVocabulary(),
        raw.provider());
  }

  @Override
  @Transactional(propagation = Propagation.NOT_SUPPORTED)
  public LlmCoachReply generateCoachReply(LlmCoachContext context) {
    return llmClient.generateCoachAnswer(context);
  }

  private ActionInvocationDto sanitizeAllowlistedAction(
      ActionInvocationDto candidate, List<AllowedActionDto> allowedActions) {
    if (candidate == null || candidate.actionCode() == null || allowedActions == null) {
      return null;
    }
    Set<String> allowlist =
        allowedActions.stream().map(AllowedActionDto::actionCode).collect(Collectors.toSet());
    return allowlist.contains(candidate.actionCode()) ? candidate : null;
  }

  private NpcConversation requireOwnedConversation(UUID conversationId, UUID playerId) {
    return conversationRepository
        .findByIdAndPlayerId(conversationId, playerId)
        .orElseThrow(() -> new DomainException(ErrorCode.CONVERSATION_NOT_FOUND));
  }

  private NpcConversation requireActiveOwnedConversation(UUID conversationId, UUID playerId) {
    NpcConversation conversation = requireOwnedConversation(conversationId, playerId);
    if (conversation.getStatus() != ConversationStatus.ACTIVE) {
      throw new DomainException(ErrorCode.CONVERSATION_ALREADY_CLOSED);
    }
    return conversation;
  }

  private NpcPlayerRelationship touchRelationship(Long npcId, UUID playerId) {
    Instant now = Instant.now();
    NpcPlayerRelationship rel =
        relationshipRepository
            .findByNpcIdAndPlayerId(npcId, playerId)
            .orElseGet(
                () -> {
                  NpcPlayerRelationship created = new NpcPlayerRelationship(npcId, playerId);
                  created.setFirstInteractionAt(now);
                  return created;
                });
    rel.setInteractionCount(rel.getInteractionCount() + 1);
    rel.setFamiliarityScore(
        Math.min(MAX_FAMILIARITY, rel.getFamiliarityScore() + FAMILIARITY_STEP));
    rel.setLastInteractionAt(now);
    return relationshipRepository.save(rel);
  }
}
