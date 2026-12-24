package com.lingolife.backend.conversation.mapper;

import com.lingolife.backend.conversation.dto.response.AllowedActionResponse;
import com.lingolife.backend.conversation.dto.response.ConversationMessageResponse;
import com.lingolife.backend.conversation.dto.response.ConversationSummaryResponse;
import com.lingolife.backend.conversation.dto.response.KnowledgeEntryResponse;
import com.lingolife.backend.conversation.dto.response.MemoryItemResponse;
import com.lingolife.backend.conversation.entity.NpcAction;
import com.lingolife.backend.conversation.entity.NpcConversation;
import com.lingolife.backend.conversation.entity.NpcKnowledge;
import com.lingolife.backend.conversation.entity.NpcMemory;
import com.lingolife.backend.conversation.entity.NpcMessage;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface ConversationMapper {
  ConversationSummaryResponse toSummaryDto(NpcConversation entity);

  @Mapping(target = "conversationId", source = "conversation.id")
  ConversationMessageResponse toMessageDto(NpcMessage entity);

  KnowledgeEntryResponse toKnowledgeDto(NpcKnowledge entity);

  AllowedActionResponse toActionDto(NpcAction entity);

  MemoryItemResponse toMemoryDto(NpcMemory entity);
}
