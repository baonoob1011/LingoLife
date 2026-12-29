package com.lingolife.backend.vocabulary.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.vocabulary.enums.CefrLevel;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
    name = "vocabulary_examples",
    uniqueConstraints = @UniqueConstraint(columnNames = {"sense_id", "language_code", "sentence"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class VocabularyExample extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "sense_id", nullable = false)
  private VocabularySense sense;

  @Column(name = "sentence", nullable = false, columnDefinition = "text")
  private String sentence;

  @Column(name = "language_code", nullable = false, length = 35)
  private String languageCode;

  @Column(name = "context", nullable = true, columnDefinition = "text")
  private String context;

  @Enumerated(EnumType.STRING)
  @Column(name = "cefr_level", length = 24)
  private CefrLevel cefrLevel;

  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean active = true;
}
