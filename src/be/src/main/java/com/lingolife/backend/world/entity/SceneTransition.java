package com.lingolife.backend.world.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.enums.TransitionType;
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

@Entity
@Table(name = "scene_transitions")
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class SceneTransition extends BaseEntity {

  @Column(nullable = false, unique = true, length = 100)
  private String code;

  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  @Column(name = "prompt_label", length = 150)
  private String promptLabel;

  @Enumerated(EnumType.STRING)
  @Column(name = "transition_type", nullable = false, length = 24)
  private TransitionType transitionType;

  @Column(name = "trigger_x", nullable = false)
  private double triggerX;

  @Column(name = "trigger_y", nullable = false)
  private double triggerY;

  @Column(name = "trigger_z", nullable = false)
  private double triggerZ;

  @Column(name = "trigger_radius", nullable = false)
  private double triggerRadius;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "from_scene_id", nullable = false)
  private Scene fromScene;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "to_scene_id", nullable = false)
  private Scene toScene;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "target_spawn_point_id")
  private SpawnPoint targetSpawnPoint;
}
