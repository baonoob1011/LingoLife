package com.lingolife.backend.player.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.profile.entity.PlayerProfile;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "player_settings")
public class PlayerSettings extends BaseEntity {

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "player_id", nullable = false, unique = true)
    private PlayerProfile player;

    @Column(nullable = false)
    private int masterVolume = 100;

    @Column(nullable = false)
    private int musicVolume = 70;

    @Column(nullable = false)
    private int soundVolume = 80;

    @Column(nullable = false)
    private int voiceVolume = 100;

    @Column(nullable = false)
    private double mouseSensitivity = 1.0;

    @Column(nullable = false)
    private boolean subtitlesEnabled = true;

    @Column(nullable = false, length = 20)
    private String interfaceLanguage = "en-US";
}