package com.lingolife.backend.conversation.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.conversation.enums.MemoryType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;

/**
 * Long-term memory note an NPC retains about a player within an {@link NpcPlayerRelationship}.
 *
 * <p>Supports optional expiration ({@code expiresAt}) and soft deactivation ({@code active}) or
 * hard deletion for player privacy requests. Avoid storing unnecessary sensitive personal
 * information in {@code memoryContent}.
 */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_memories",
    indexes = {
      @Index(
          name = "idx_npc_memories_relationship_active",
          columnList = "relationship_id, is_active"),
      @Index(name = "idx_npc_memories_expires_at", columnList = "expires_at")
    })
@Check(name = "chk_npc_memories_importance", constraints = "importance >= 1 AND importance <= 5")
public class NpcMemory extends BaseEntity {
  private static final int TYPE_MAX_LENGTH = 30;
  private static final int MIN_IMPORTANCE = 1;
  private static final int MAX_IMPORTANCE = 5;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "relationship_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_npc_memories_relationship_id"))
  private NpcPlayerRelationship relationship;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "memory_type", nullable = false, length = TYPE_MAX_LENGTH)
  private MemoryType memoryType;

  @NotBlank
  @Column(name = "memory_content", nullable = false, columnDefinition = "text")
  private String memoryContent;

  @Min(MIN_IMPORTANCE)
  @Max(MAX_IMPORTANCE)
  @ColumnDefault("1")
  @Column(nullable = false)
  private short importance = MIN_IMPORTANCE;

  @ColumnDefault("true")
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  @Column(name = "expires_at")
  private Instant expiresAt;

  public NpcMemory(
      NpcPlayerRelationship relationship,
      MemoryType memoryType,
      String memoryContent,
      short importance,
      Instant expiresAt) {
    this.relationship = relationship;
    this.memoryType = memoryType;
    this.memoryContent = memoryContent;
    this.importance = importance;
    this.expiresAt = expiresAt;
  }

  @Override
  public String toString() {
    return "NpcMemory[id="
        + getId()
        + ", memoryType="
        + memoryType
        + ", importance="
        + importance
        + "]";
  }
}
