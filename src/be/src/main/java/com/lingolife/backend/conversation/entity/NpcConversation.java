package com.lingolife.backend.conversation.entity;

import com.lingolife.backend.common.entity.BaseUuidEntity;
import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.enums.ConversationStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.Check;

/**
 * Persistent AI conversation session between one player and one NPC, supporting independent
 * conversation contexts for concurrent players.
 */
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_conversations",
    indexes = {
      @Index(name = "idx_npc_conversations_player_id", columnList = "player_id"),
      @Index(name = "idx_npc_conversations_npc_id", columnList = "npc_id"),
      @Index(name = "idx_npc_conversations_status", columnList = "status"),
      @Index(name = "idx_npc_conversations_last_activity", columnList = "last_activity_at"),
      @Index(name = "idx_npc_conversations_player_npc", columnList = "player_id, npc_id")
    })
@Check(
    name = "chk_npc_conversations_ended_after_start",
    constraints = "ended_at IS NULL OR ended_at >= started_at")
public class NpcConversation extends BaseUuidEntity {
  private static final int STATUS_MAX_LENGTH = 24;
  private static final int LEVEL_MAX_LENGTH = 8;

  /** Cross-module identifier referencing {@code npc_employees.id}. */
  @NotNull
  @Column(name = "npc_id", nullable = false)
  private Long npcId;

  /** Cross-module identifier referencing the player account ({@code users.id} / future players). */
  @NotNull
  @Column(name = "player_id", nullable = false)
  private UUID playerId;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = STATUS_MAX_LENGTH)
  private ConversationStatus status = ConversationStatus.ACTIVE;

  @Enumerated(EnumType.STRING)
  @Column(name = "english_level", length = LEVEL_MAX_LENGTH)
  private EnglishLevel englishLevel;

  @Column(columnDefinition = "text")
  private String summary;

  @Column(name = "started_at", nullable = false, updatable = false)
  private Instant startedAt;

  @Column(name = "ended_at")
  private Instant endedAt;

  @Column(name = "last_activity_at", nullable = false)
  private Instant lastActivityAt;

  public NpcConversation(Long npcId, UUID playerId, EnglishLevel englishLevel) {
    this.npcId = npcId;
    this.playerId = playerId;
    this.englishLevel = englishLevel;
    this.status = ConversationStatus.ACTIVE;
  }

  @Override
  @PrePersist
  protected void onCreate() {
    super.onCreate();
    if (this.startedAt == null) {
      this.startedAt = getCreatedAt();
    }
    if (this.lastActivityAt == null) {
      this.lastActivityAt = this.startedAt;
    }
    if (this.status == null) {
      this.status = ConversationStatus.ACTIVE;
    }
  }

  public Long getNpcId() {
    return npcId;
  }

  public void setNpcId(Long npcId) {
    this.npcId = npcId;
  }

  public UUID getPlayerId() {
    return playerId;
  }

  public void setPlayerId(UUID playerId) {
    this.playerId = playerId;
  }

  public ConversationStatus getStatus() {
    return status;
  }

  public void setStatus(ConversationStatus status) {
    this.status = status;
  }

  public EnglishLevel getEnglishLevel() {
    return englishLevel;
  }

  public void setEnglishLevel(EnglishLevel englishLevel) {
    this.englishLevel = englishLevel;
  }

  public String getSummary() {
    return summary;
  }

  public void setSummary(String summary) {
    this.summary = summary;
  }

  public Instant getStartedAt() {
    return startedAt;
  }

  public Instant getEndedAt() {
    return endedAt;
  }

  public void setEndedAt(Instant endedAt) {
    this.endedAt = endedAt;
  }

  public Instant getLastActivityAt() {
    return lastActivityAt;
  }

  public void setLastActivityAt(Instant lastActivityAt) {
    this.lastActivityAt = lastActivityAt;
  }

  @Override
  public String toString() {
    return "NpcConversation[id=" + getId() + ", npcId=" + npcId + ", status=" + status + "]";
  }
}
