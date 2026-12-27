package com.lingolife.backend.character.entity;

import com.lingolife.backend.common.entity.BaseEntity;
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
@Table(name = "character_appearances")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class CharacterAppearance extends BaseEntity {

  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "player_character_id", nullable = false, unique = true, updatable = false)
  @Setter(AccessLevel.NONE)
  private PlayerCharacter playerCharacter;

  @Builder.Default
  @Column(name = "skin_color", nullable = false, length = 7)
  private String skinColor = "#E0AC69";

  @Builder.Default
  @Column(name = "eye_color", nullable = false, length = 7)
  private String eyeColor = "#634E34";
}
