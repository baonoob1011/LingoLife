package com.lingolife.backend.checkpoint.entity;

import com.lingolife.backend.character.entity.PlayerCharacter;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.profile.entity.PlayerProfile;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "player_checkpoints")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class PlayerCheckpoint extends BaseEntity {

  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "player_id", nullable = false, unique = true)
  @Setter(AccessLevel.NONE)
  private PlayerProfile player;

  @OneToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "player_character_id", unique = true)
  private PlayerCharacter character;

  @Column(name = "scene_id", nullable = false)
  private Long sceneId;

  @Column(name = "position_x", nullable = false)
  private double positionX;

  @Column(name = "position_y", nullable = false)
  private double positionY;

  @Column(name = "position_z", nullable = false)
  private double positionZ;

  @Column(name = "rotation_y", nullable = false)
  private double rotationY;
}
