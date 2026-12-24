package com.lingolife.backend.npc.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;

/**
 * Reusable ordered work routine configured per {@link NpcRole} and optionally referenced by {@link
 * NpcSchedule}. Individual steps are stored in {@link NpcRoutineStep}.
 */
@Getter
@Setter
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_routines",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_npc_routines_role_code",
            columnNames = {"role_id", "routine_code"}),
    indexes = @Index(name = "idx_npc_routines_role_id", columnList = "role_id"))
public class NpcRoutine extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 100;
  private static final int NAME_MAX_LENGTH = 100;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "role_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_npc_routines_role_id"))
  private NpcRole role;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(name = "routine_code", nullable = false, length = CODE_MAX_LENGTH)
  private String routineCode;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(name = "routine_name", nullable = false, length = NAME_MAX_LENGTH)
  private String routineName;

  @Column(columnDefinition = "text")
  private String description;

  @ColumnDefault("true")
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  public NpcRoutine(NpcRole role, String routineCode, String routineName, String description) {
    this.role = role;
    this.routineCode = routineCode;
    this.routineName = routineName;
    this.description = description;
  }

  @Override
  public String toString() {
    return "NpcRoutine[id=" + getId() + ", routineCode=" + routineCode + "]";
  }
}
