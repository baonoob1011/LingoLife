package com.lingolife.backend.profile.entity;

import com.lingolife.backend.avatar.entity.Avatar;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.DynamicUpdate;

@Entity
@Table(name = "player_profiles")
@DynamicUpdate
@Getter
@Builder
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class PlayerProfile extends BaseEntity {

  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "user_id", nullable = false, unique = true)
  private User user;

  @Column(name = "character_name")
  private String characterName;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(name = "english_level")
  private EnglishLevel englishLevel = EnglishLevel.A1;

  @Builder.Default
  @Column(name = "total_xp", nullable = false)
  private long totalXp = 0L;

  @Builder.Default
  @Column(name = "preferred_language", nullable = false)
  private String preferredLanguage = "en-US";

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "avatar_id")
  private Avatar avatar;

  @Builder.Default
  @Column(
      name = "character_configured",
      nullable = false,
      columnDefinition = "boolean default false")
  private boolean characterConfigured = false;
}
