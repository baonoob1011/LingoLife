package com.lingolife.backend.vocabulary.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
@Table(name = "vocabulary_pronunciations")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class VocabularyPronunciation extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "term_id", nullable = false)
  private VocabularyTerm term;

  @Column(name = "locale_code", nullable = false, length = 35)
  private String localeCode;

  @Column(name = "ipa", nullable = true, length = 200)
  private String ipa;

  @Column(name = "phonetic_text", nullable = true, length = 500)
  private String phoneticText;

  @Builder.Default
  @Column(name = "is_default", nullable = false)
  private boolean defaultPronunciation = false;
}
