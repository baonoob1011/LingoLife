package com.lingolife.backend.npc.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.npc.enums.NpcType;
import com.lingolife.backend.world.entity.Building;
import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.entity.SpawnPoint;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "npcs")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Npc extends BaseEntity {

  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  @Column(columnDefinition = "text")
  private String backstory;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "building_id")
  private Building building;

  @Column(columnDefinition = "text")
  private String description;

  @Column(name = "interaction_radius", nullable = false)
  private double interactionRadius;

  @Builder.Default
  @Column(nullable = false, length = 10)
  private String language = "en-US";

  @Column(name = "model_asset_id")
  private Long modelAssetId;

  @Column(name = "model_key", nullable = false, length = 255)
  private String modelKey;

  @Column(nullable = false, length = 100)
  private String name;

  @Column(name = "npc_code", nullable = false, unique = true, length = 100)
  private String npcCode;

  @Enumerated(EnumType.STRING)
  @Column(name = "npc_type", nullable = false, length = 30)
  private NpcType npcType;

  @Column(columnDefinition = "text")
  private String personality;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "role_id", nullable = false)
  private NpcRole role;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "scene_id", nullable = false)
  private Scene scene;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "spawn_point_id")
  private SpawnPoint spawnPoint;

  @Column(name = "voice_key", length = 100)
  private String voiceKey;
}
