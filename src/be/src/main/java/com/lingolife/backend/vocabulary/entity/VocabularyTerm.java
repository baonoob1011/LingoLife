package com.lingolife.backend.vocabulary.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.vocabulary.enums.PartOfSpeech;
import com.lingolife.backend.vocabulary.enums.VocabularyTermType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
    name = "vocabulary_terms",
    uniqueConstraints =
        @UniqueConstraint(columnNames = {"normalized_term", "language_code", "part_of_speech"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class VocabularyTerm extends BaseEntity {
  @Column(name = "term", nullable = false, length = 500)
  private String term;

  @Column(name = "normalized_term", nullable = false, length = 500)
  private String normalizedTerm;

  @Column(name = "language_code", nullable = false, length = 35)
  private String languageCode;

  @Enumerated(EnumType.STRING)
  @Column(name = "term_type", nullable = false, length = 24)
  private VocabularyTermType termType;

  @Enumerated(EnumType.STRING)
  @Column(name = "part_of_speech", length = 24)
  private PartOfSpeech partOfSpeech;

  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean active = true;
}
