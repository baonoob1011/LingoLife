package com.lingolife.backend.npc.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record NpcDialogueRequest(
    @NotBlank @Size(max = 500) String message,
    @Size(max = 32) String mode,
    @Size(max = 8) String cefrLevel,
    @Size(max = 35) String locale,
    @Size(max = 500) String previousQuestion) {
  public NpcDialogueRequest(String message, String mode, String cefrLevel, String locale) {
    this(message, mode, cefrLevel, locale, null);
  }
}
