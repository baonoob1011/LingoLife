package com.lingolife.backend.vocabulary.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.profile.entity.PlayerProfile;
import com.lingolife.backend.vocabulary.enums.ReviewType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "vocabulary_review_logs")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class VocabularyReviewLog extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "player_id", nullable = false)
  private PlayerProfile player;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "sense_id", nullable = false)
  private VocabularySense sense;

  @Enumerated(EnumType.STRING)
  @Column(name = "review_type", nullable = false, length = 24)
  private ReviewType reviewType;

  @Column(name = "is_correct")
  private Boolean correct;

  @Column(name = "reviewed_at", nullable = false)
  private Instant reviewedAt;
}
