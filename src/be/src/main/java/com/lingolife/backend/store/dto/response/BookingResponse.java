package com.lingolife.backend.store.dto.response;

import com.lingolife.backend.store.enums.BookingStatus;
import java.time.Instant;

public record BookingResponse(
    Long id, Long resourceId, Instant startAt, Instant endAt, BookingStatus status) {}
