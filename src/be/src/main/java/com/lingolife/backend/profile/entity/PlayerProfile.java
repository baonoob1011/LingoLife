package com.lingolife.backend.profile.entity;

import com.lingolife.backend.avatar.entity.Avatar;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.user.entity.User;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "player_profiles")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PlayerProfile extends BaseEntity {
  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "user_id", nullable = false, unique = true)
  private User user;

  private String characterName;

  @Enumerated(EnumType.STRING)
  private EnglishLevel englishLevel;

  @Column(nullable = false)
  private long totalXp;

  @Column(nullable = false)
  private String preferredLanguage = "en-US";

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "avatar_id")
  private Avatar avatar;
}
