package com.lingolife.backend.world.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.enums.ObjectStateScope;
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
import jakarta.persistence.Version;
import jakarta.validation.constraints.NotNull;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Discrete mutable state for an {@link ObjectInstance}, cleanly separated from static layout
 * configuration. Supports persistent world, shared runtime, and player-scoped state with optimistic
 * locking.
 */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "object_states",
    indexes = {
      @Index(name = "idx_object_states_instance_id", columnList = "object_instance_id"),
      @Index(name = "idx_object_states_player_id", columnList = "player_id")
    })
public class ObjectState extends BaseEntity {
  private static final int SCOPE_MAX_LENGTH = 24;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "object_instance_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_object_states_instance_id"))
  private ObjectInstance objectInstance;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "state_scope", nullable = false, length = SCOPE_MAX_LENGTH)
  private ObjectStateScope stateScope = ObjectStateScope.PERSISTENT_WORLD;

  /**
   * Cross-module identifier referencing {@code users.id} when {@code stateScope == PLAYER_SCOPED}.
   */
  @Column(name = "player_id")
  private Long playerId;

  @NotNull
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "state_payload", nullable = false, columnDefinition = "jsonb")
  private JsonNode statePayload;

  @Setter(AccessLevel.NONE)
  @Version
  @ColumnDefault("0")
  @Column(nullable = false)
  private long version;

  public ObjectState(
      ObjectInstance objectInstance,
      ObjectStateScope stateScope,
      Long playerId,
      JsonNode statePayload) {
    this.objectInstance = objectInstance;
    this.stateScope = stateScope;
    this.playerId = playerId;
    this.statePayload = statePayload;
  }

  @Override
  public String toString() {
    return "ObjectState[id=" + getId() + ", scope=" + stateScope + ", playerId=" + playerId + "]";
  }
}
