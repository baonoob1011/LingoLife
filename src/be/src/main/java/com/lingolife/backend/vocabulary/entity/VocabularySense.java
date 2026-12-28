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
    name = "vocabulary_senses",
    uniqueConstraints = @UniqueConstraint(columnNames = {"term_id", "sense_code"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class VocabularySense extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "term_id", nullable = false)
  private VocabularyTerm term;

  @Column(name = "sense_code", nullable = false, length = 80)
  private String senseCode;

  @Column(name = "definition_en", nullable = false, columnDefinition = "text")
  private String definitionEn;

  @Column(name = "context_note", nullable = true, columnDefinition = "text")
  private String contextNote;

  @Enumerated(EnumType.STRING)
  @Column(name = "cefr_level", length = 24)
  private CefrLevel cefrLevel;

  @Column(name = "difficulty_score")
  private Integer difficultyScore;

  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean active = true;
}
