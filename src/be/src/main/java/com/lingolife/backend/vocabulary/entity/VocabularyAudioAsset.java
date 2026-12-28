package com.lingolife.backend.vocabulary.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.vocabulary.enums.VocabularyAudioSourceType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigDecimal;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "vocabulary_audio_assets",
    uniqueConstraints = @UniqueConstraint(columnNames = {"storage_key"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class VocabularyAudioAsset extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "pronunciation_id")
  private VocabularyPronunciation pronunciation;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "example_id")
  private VocabularyExample example;

  @Column(name = "storage_key", nullable = false, length = 500)
  private String storageKey;

  @Column(name = "mime_type", nullable = false, length = 100)
  private String mimeType;

  @Column(name = "duration_ms", nullable = false)
  private Long durationMs;

  @Enumerated(EnumType.STRING)
  @Column(name = "source_type", nullable = false, length = 24)
  private VocabularyAudioSourceType sourceType;

  @Builder.Default
  @Column(name = "speech_rate", nullable = false, precision = 4, scale = 2)
  private BigDecimal speechRate = BigDecimal.ONE;

  @Column(name = "voice_key", nullable = true, length = 150)
  private String voiceKey;

  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean active = true;
}
