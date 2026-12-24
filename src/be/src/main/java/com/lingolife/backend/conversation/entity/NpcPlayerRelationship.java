package com.lingolife.backend.conversation.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;

/**
 * Persistent familiarity and interaction summary between one NPC and one player, protected against
 * lost concurrent updates via optimistic locking ({@link Version}).
 */
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_player_relationships",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_npc_player_relationships_npc_player",
            columnNames = {"npc_id", "player_id"}),
    indexes = @Index(name = "idx_npc_player_relationships_player_id", columnList = "player_id"))
@Check(
    name = "chk_npc_player_relationships_familiarity",
    constraints = "familiarity_score >= 0 AND familiarity_score <= 100")
@Check(name = "chk_npc_player_relationships_interactions", constraints = "interaction_count >= 0")
public class NpcPlayerRelationship extends BaseEntity {
  private static final int MIN_FAMILIARITY = 0;
  private static final int MAX_FAMILIARITY = 100;

  /** Cross-module identifier referencing {@code npc_employees.id}. */
  @NotNull
  @Column(name = "npc_id", nullable = false)
  private Long npcId;

  /** Cross-module identifier referencing the player account ({@code users.id} / future players). */
  @NotNull
  @Column(name = "player_id", nullable = false)
  private UUID playerId;

  @Min(MIN_FAMILIARITY)
  @Max(MAX_FAMILIARITY)
  @ColumnDefault("0")
  @Column(name = "familiarity_score", nullable = false)
  private int familiarityScore;

  @Min(0)
  @ColumnDefault("0")
  @Column(name = "interaction_count", nullable = false)
  private int interactionCount;

  @Column(name = "first_interaction_at")
  private Instant firstInteractionAt;

  @Column(name = "last_interaction_at")
  private Instant lastInteractionAt;

  @Version
  @ColumnDefault("0")
  @Column(nullable = false)
  private long version;

  public NpcPlayerRelationship(Long npcId, UUID playerId) {
    this.npcId = npcId;
    this.playerId = playerId;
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

  public int getFamiliarityScore() {
    return familiarityScore;
  }

  public void setFamiliarityScore(int familiarityScore) {
    this.familiarityScore = familiarityScore;
  }

  public int getInteractionCount() {
    return interactionCount;
  }

  public void setInteractionCount(int interactionCount) {
    this.interactionCount = interactionCount;
  }

  public Instant getFirstInteractionAt() {
    return firstInteractionAt;
  }

  public void setFirstInteractionAt(Instant firstInteractionAt) {
    this.firstInteractionAt = firstInteractionAt;
  }

  public Instant getLastInteractionAt() {
    return lastInteractionAt;
  }

  public void setLastInteractionAt(Instant lastInteractionAt) {
    this.lastInteractionAt = lastInteractionAt;
  }

  public long getVersion() {
    return version;
  }

  @Override
  public String toString() {
    return "NpcPlayerRelationship[id="
        + getId()
        + ", npcId="
        + npcId
        + ", playerId="
        + playerId
        + "]";
  }
}
