package com.lingolife.backend.npc.dto.response;

import com.lingolife.backend.common.enums.DataVerificationStatus;

public record NpcDialogueScriptResponse(
    String stage, String content, String language, DataVerificationStatus verificationStatus) {}
