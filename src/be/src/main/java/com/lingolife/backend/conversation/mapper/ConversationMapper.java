package com.lingolife.backend.conversation.mapper;

import com.lingolife.backend.conversation.dto.ConversationDtos.AllowedActionDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.ConversationMessageDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.ConversationSummaryDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.KnowledgeEntryDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.MemoryItemDto;
import com.lingolife.backend.conversation.entity.NpcAction;
import com.lingolife.backend.conversation.entity.NpcConversation;
import com.lingolife.backend.conversation.entity.NpcKnowledge;
import com.lingolife.backend.conversation.entity.NpcMemory;
import com.lingolife.backend.conversation.entity.NpcMessage;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface ConversationMapper {
  ConversationSummaryDto toSummaryDto(NpcConversation entity);

  @Mapping(target = "conversationId", source = "conversation.id")
  ConversationMessageDto toMessageDto(NpcMessage entity);

  KnowledgeEntryDto toKnowledgeDto(NpcKnowledge entity);

  AllowedActionDto toActionDto(NpcAction entity);

  MemoryItemDto toMemoryDto(NpcMemory entity);
}
