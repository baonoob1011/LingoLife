package com.lingolife.backend.learning.entity;

import com.lingolife.backend.common.entity.BaseUuidEntity;
import com.lingolife.backend.learning.enums.LearningSessionStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;

/**
 * Single player attempt of an {@link NpcLearningScenario}, optionally linked to an {@code
 * npc_conversations} record.
 *
 * <p><strong>Cross-player isolation invariant:</strong> When linking {@code conversationId}, the
 * service layer must verify that {@code conversation.playerId.equals(session.playerId)} so learning
 * sessions, conversations and messages always belong to the same player.
 */
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_learning_sessions",
    indexes = {
      @Index(name = "idx_npc_learning_sessions_player_id", columnList = "player_id"),
      @Index(name = "idx_npc_learning_sessions_scenario_id", columnList = "scenario_id"),
      @Index(name = "idx_npc_learning_sessions_conversation_id", columnList = "conversation_id"),
      @Index(name = "idx_npc_learning_sessions_status", columnList = "status")
    })
@Check(
    name = "chk_npc_learning_sessions_score",
    constraints = "score IS NULL OR (score >= 0 AND score <= 100)")
@Check(
    name = "chk_npc_learning_sessions_completed_after_start",
    constraints = "completed_at IS NULL OR completed_at >= started_at")
public class NpcLearningSession extends BaseUuidEntity {
  private static final int STATUS_MAX_LENGTH = 24;
  private static final int MIN_SCORE = 0;
  private static final int MAX_SCORE = 100;

  /** Cross-module identifier referencing the player account ({@code users.id} / future players). */
  @NotNull
  @Column(name = "player_id", nullable = false)
  private UUID playerId;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "scenario_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_npc_learning_sessions_scenario_id"))
  private NpcLearningScenario scenario;

  /** Cross-module identifier referencing {@code npc_conversations.id}. */
  @Column(name = "conversation_id")
  private UUID conversationId;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = STATUS_MAX_LENGTH)
  private LearningSessionStatus status = LearningSessionStatus.IN_PROGRESS;

  @Min(MIN_SCORE)
  @Max(MAX_SCORE)
  @Column
  private Integer score;

  @Column(name = "started_at", nullable = false, updatable = false)
  private Instant startedAt;

  @Column(name = "completed_at")
  private Instant completedAt;

  @Version
  @ColumnDefault("0")
  @Column(nullable = false)
  private long version;

  public NpcLearningSession(UUID playerId, NpcLearningScenario scenario, UUID conversationId) {
    this.playerId = playerId;
    this.scenario = scenario;
    this.conversationId = conversationId;
    this.status = LearningSessionStatus.IN_PROGRESS;
  }

  @Override
  @PrePersist
  protected void onCreate() {
    super.onCreate();
    if (this.startedAt == null) {
      this.startedAt = getCreatedAt();
    }
    if (this.status == null) {
      this.status = LearningSessionStatus.IN_PROGRESS;
    }
  }

  public UUID getPlayerId() {
    return playerId;
  }

  public void setPlayerId(UUID playerId) {
    this.playerId = playerId;
  }

  public NpcLearningScenario getScenario() {
    return scenario;
  }

  public void setScenario(NpcLearningScenario scenario) {
    this.scenario = scenario;
  }

  public UUID getConversationId() {
    return conversationId;
  }

  public void setConversationId(UUID conversationId) {
    this.conversationId = conversationId;
  }

  public LearningSessionStatus getStatus() {
    return status;
  }

  public void setStatus(LearningSessionStatus status) {
    this.status = status;
  }

  public Integer getScore() {
    return score;
  }

  public void setScore(Integer score) {
    this.score = score;
  }

  public Instant getStartedAt() {
    return startedAt;
  }

  public Instant getCompletedAt() {
    return completedAt;
  }

  public void setCompletedAt(Instant completedAt) {
    this.completedAt = completedAt;
  }

  public long getVersion() {
    return version;
  }

  @Override
  public String toString() {
    return "NpcLearningSession[id="
        + getId()
        + ", playerId="
        + playerId
        + ", status="
        + status
        + "]";
  }
}
