package com.lingolife.backend.conversation.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;

/**
 * Static domain knowledge entry scoped to exactly one owner: an individual NPC ({@code npcId}), a
 * shared role ({@code roleId}), or a building ({@code buildingId}).
 *
 * <p>Role- and building-level entries avoid duplicating shared knowledge per NPC. Dynamic business
 * values such as live product prices or inventory quantities must never be stored here.
 */
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_knowledge",
    indexes = {
      @Index(name = "idx_npc_knowledge_npc_id", columnList = "npc_id"),
      @Index(name = "idx_npc_knowledge_role_id", columnList = "role_id"),
      @Index(name = "idx_npc_knowledge_building_id", columnList = "building_id")
    })
@Check(
    name = "chk_npc_knowledge_single_owner",
    constraints =
        "(CASE WHEN npc_id IS NOT NULL THEN 1 ELSE 0 END"
            + " + CASE WHEN role_id IS NOT NULL THEN 1 ELSE 0 END"
            + " + CASE WHEN building_id IS NOT NULL THEN 1 ELSE 0 END) = 1")
@Check(name = "chk_npc_knowledge_priority", constraints = "priority >= 0")
public class NpcKnowledge extends BaseEntity {
  private static final int TOPIC_MAX_LENGTH = 100;
  private static final int LANGUAGE_MAX_LENGTH = 10;

  /** Cross-module identifier referencing {@code npc_employees.id}. */
  @Column(name = "npc_id")
  private Long npcId;

  /** Cross-module identifier referencing {@code npc_roles.id}. */
  @Column(name = "role_id")
  private Long roleId;

  /** Cross-module identifier referencing the building in the world module. */
  @Column(name = "building_id")
  private Long buildingId;

  @NotBlank
  @Size(max = TOPIC_MAX_LENGTH)
  @Column(nullable = false, length = TOPIC_MAX_LENGTH)
  private String topic;

  @NotBlank
  @Column(nullable = false, columnDefinition = "text")
  private String content;

  @NotBlank
  @Size(max = LANGUAGE_MAX_LENGTH)
  @Column(nullable = false, length = LANGUAGE_MAX_LENGTH)
  private String language;

  @Min(0)
  @ColumnDefault("0")
  @Column(nullable = false)
  private int priority;

  @ColumnDefault("true")
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  private NpcKnowledge(
      Long npcId,
      Long roleId,
      Long buildingId,
      String topic,
      String content,
      String language,
      int priority) {
    this.npcId = npcId;
    this.roleId = roleId;
    this.buildingId = buildingId;
    this.topic = topic;
    this.content = content;
    this.language = language;
    this.priority = priority;
  }

  public static NpcKnowledge forNpc(
      Long npcId, String topic, String content, String language, int priority) {
    return new NpcKnowledge(npcId, null, null, topic, content, language, priority);
  }

  public static NpcKnowledge forRole(
      Long roleId, String topic, String content, String language, int priority) {
    return new NpcKnowledge(null, roleId, null, topic, content, language, priority);
  }

  public static NpcKnowledge forBuilding(
      Long buildingId, String topic, String content, String language, int priority) {
    return new NpcKnowledge(null, null, buildingId, topic, content, language, priority);
  }

  public Long getNpcId() {
    return npcId;
  }

  public void setNpcId(Long npcId) {
    this.npcId = npcId;
  }

  public Long getRoleId() {
    return roleId;
  }

  public void setRoleId(Long roleId) {
    this.roleId = roleId;
  }

  public Long getBuildingId() {
    return buildingId;
  }

  public void setBuildingId(Long buildingId) {
    this.buildingId = buildingId;
  }

  public String getTopic() {
    return topic;
  }

  public void setTopic(String topic) {
    this.topic = topic;
  }

  public String getContent() {
    return content;
  }

  public void setContent(String content) {
    this.content = content;
  }

  public String getLanguage() {
    return language;
  }

  public void setLanguage(String language) {
    this.language = language;
  }

  public int getPriority() {
    return priority;
  }

  public void setPriority(int priority) {
    this.priority = priority;
  }

  public boolean isActive() {
    return active;
  }

  public void setActive(boolean active) {
    this.active = active;
  }

  @Override
  public String toString() {
    return "NpcKnowledge[id=" + getId() + ", topic=" + topic + "]";
  }
}
