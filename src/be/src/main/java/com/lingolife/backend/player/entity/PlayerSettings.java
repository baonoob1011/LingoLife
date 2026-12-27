package com.lingolife.backend.player.entity;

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
@Table(name = "player_settings")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class PlayerSettings extends BaseEntity {

  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "player_id", nullable = false, unique = true)
  @Setter(AccessLevel.NONE)
  private PlayerProfile player;

  @Builder.Default
  @Column(name = "master_volume", nullable = false)
  private int masterVolume = 100;

  @Builder.Default
  @Column(name = "music_volume", nullable = false)
  private int musicVolume = 70;

  @Builder.Default
  @Column(name = "sound_volume", nullable = false)
  private int soundVolume = 80;

  @Builder.Default
  @Column(name = "voice_volume", nullable = false)
  private int voiceVolume = 100;

  @Builder.Default
  @Column(name = "mouse_sensitivity", nullable = false)
  private double mouseSensitivity = 1.0;

  @Builder.Default
  @Column(name = "subtitles_enabled", nullable = false)
  private boolean subtitlesEnabled = true;

  @Builder.Default
  @Column(name = "interface_language", nullable = false, length = 20)
  private String interfaceLanguage = "en-US";
}
