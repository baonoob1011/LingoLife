package com.lingolife.backend.store.dto.response;

import com.lingolife.backend.store.enums.NpcWorkStatus;

public record WorkResponse(
    Long id, Long orderId, Long assignmentId, Long routineId, NpcWorkStatus status) {}
