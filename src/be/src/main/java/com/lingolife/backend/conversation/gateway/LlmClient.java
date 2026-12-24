package com.lingolife.backend.conversation.gateway;

import com.lingolife.backend.conversation.dto.ConversationDtos.LlmCoachContext;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmCoachReply;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmTurnContext;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmTurnReply;

/** Gateway interface abstracting remote LLM providers and offline fallback behavior. */
public interface LlmClient {
  LlmTurnReply generateNpcTurn(LlmTurnContext context);

  LlmCoachReply generateCoachAnswer(LlmCoachContext context);
}
