package com.lingolife.backend.character.entity;

import com.lingolife.backend.avatar.entity.Avatar;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "player_characters",
    uniqueConstraints =
        @UniqueConstraint(name = "uk_player_characters_user_id", columnNames = "user_id"))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class PlayerCharacter extends BaseEntity {

  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "user_id", nullable = false, updatable = false)
  private User user;

  @Column(name = "display_name", nullable = false, length = 40)
  private String displayName;

  @Column(name = "model_key", nullable = false, length = 100)
  private String modelKey;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "avatar_id")
  private Avatar avatar;
}
