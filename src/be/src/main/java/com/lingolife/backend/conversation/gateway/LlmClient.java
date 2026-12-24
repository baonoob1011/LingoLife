package com.lingolife.backend.conversation.gateway;

import com.lingolife.backend.conversation.dto.request.LlmCoachRequest;
import com.lingolife.backend.conversation.dto.request.LlmTurnRequest;
import com.lingolife.backend.conversation.dto.response.LlmCoachResponse;
import com.lingolife.backend.conversation.dto.response.LlmTurnResponse;

/** Gateway interface abstracting remote LLM providers and offline fallback behavior. */
public interface LlmClient {
  LlmTurnResponse generateNpcTurn(LlmTurnRequest context);

  LlmCoachResponse generateCoachAnswer(LlmCoachRequest context);
}
