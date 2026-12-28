package com.lingolife.backend.vocabulary.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.profile.entity.PlayerProfile;
import com.lingolife.backend.vocabulary.enums.MasteryStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "player_vocabulary_progress",
    uniqueConstraints = @UniqueConstraint(columnNames = {"player_id", "sense_id"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class PlayerVocabularyProgress extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "player_id", nullable = false)
  private PlayerProfile player;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "sense_id", nullable = false)
  private VocabularySense sense;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(name = "mastery_status", nullable = false, length = 24)
  private MasteryStatus masteryStatus = MasteryStatus.NEW;

  @Builder.Default
  @Column(name = "times_seen", nullable = false)
  private long timesSeen = 0;

  @Builder.Default
  @Column(name = "times_correct", nullable = false)
  private long timesCorrect = 0;

  @Builder.Default
  @Column(name = "times_incorrect", nullable = false)
  private long timesIncorrect = 0;

  @Column(name = "first_seen_at")
  private Instant firstSeenAt;

  @Column(name = "last_reviewed_at")
  private Instant lastReviewedAt;

  @Column(name = "next_review_at")
  private Instant nextReviewAt;
}
