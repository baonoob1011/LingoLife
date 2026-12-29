package com.lingolife.backend.vocabulary.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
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
    name = "vocabulary_translations",
    uniqueConstraints =
        @UniqueConstraint(columnNames = {"sense_id", "language_code", "translated_text"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class VocabularyTranslation extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "sense_id", nullable = false)
  private VocabularySense sense;

  @Column(name = "language_code", nullable = false, length = 35)
  private String languageCode;

  @Column(name = "translated_text", nullable = false, columnDefinition = "text")
  private String translatedText;

  @Builder.Default
  @Column(name = "is_preferred", nullable = false)
  private boolean preferred = false;

  @Column(name = "note", nullable = true, columnDefinition = "text")
  private String note;
}
