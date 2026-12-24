package com.lingolife.backend.learning.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.learning.enums.LearningFeedbackType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.hibernate.annotations.Check;

/**
 * Structured grammar, vocabulary, communication, or pronunciation feedback item attached to an
 * {@link NpcLearningSession} and optionally to a specific {@code npc_messages} turn.
 *
 * <p><strong>Validation invariants for the future service layer:</strong>
 *
 * <ul>
 *   <li>{@link LearningFeedbackType#PRONUNCIATION} feedback must only be persisted when backed by
 *       actual speech assessment data.
 *   <li>When {@code messageId} is present, the service layer must verify that the message belongs
 *       to {@code learningSession.conversationId} (same player, same conversation).
 * </ul>
 */
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_learning_feedback",
    indexes = {
      @Index(name = "idx_npc_learning_feedback_session_id", columnList = "learning_session_id"),
      @Index(name = "idx_npc_learning_feedback_message_id", columnList = "message_id")
    })
@Check(
    name = "chk_npc_learning_feedback_score",
    constraints = "score IS NULL OR (score >= 0 AND score <= 100)")
public class NpcLearningFeedback extends BaseEntity {
  private static final int TYPE_MAX_LENGTH = 30;
  private static final int MIN_SCORE = 0;
  private static final int MAX_SCORE = 100;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "learning_session_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_npc_learning_feedback_session_id"))
  private NpcLearningSession learningSession;

  /** Cross-module identifier referencing {@code npc_messages.id}. */
  @Column(name = "message_id")
  private Long messageId;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "feedback_type", nullable = false, length = TYPE_MAX_LENGTH)
  private LearningFeedbackType feedbackType;

  @NotBlank
  @Column(name = "original_text", nullable = false, columnDefinition = "text")
  private String originalText;

  @Column(name = "corrected_text", columnDefinition = "text")
  private String correctedText;

  @Column(columnDefinition = "text")
  private String explanation;

  @Column(name = "suggested_response", columnDefinition = "text")
  private String suggestedResponse;

  @Min(MIN_SCORE)
  @Max(MAX_SCORE)
  @Column
  private Integer score;

  public NpcLearningFeedback(
      NpcLearningSession learningSession,
      Long messageId,
      LearningFeedbackType feedbackType,
      String originalText,
      String correctedText,
      String explanation,
      String suggestedResponse,
      Integer score) {
    this.learningSession = learningSession;
    this.messageId = messageId;
    this.feedbackType = feedbackType;
    this.originalText = originalText;
    this.correctedText = correctedText;
    this.explanation = explanation;
    this.suggestedResponse = suggestedResponse;
    this.score = score;
  }

  public NpcLearningSession getLearningSession() {
    return learningSession;
  }

  public void setLearningSession(NpcLearningSession learningSession) {
    this.learningSession = learningSession;
  }

  public Long getMessageId() {
    return messageId;
  }

  public void setMessageId(Long messageId) {
    this.messageId = messageId;
  }

  public LearningFeedbackType getFeedbackType() {
    return feedbackType;
  }

  public void setFeedbackType(LearningFeedbackType feedbackType) {
    this.feedbackType = feedbackType;
  }

  public String getOriginalText() {
    return originalText;
  }

  public void setOriginalText(String originalText) {
    this.originalText = originalText;
  }

  public String getCorrectedText() {
    return correctedText;
  }

  public void setCorrectedText(String correctedText) {
    this.correctedText = correctedText;
  }

  public String getExplanation() {
    return explanation;
  }

  public void setExplanation(String explanation) {
    this.explanation = explanation;
  }

  public String getSuggestedResponse() {
    return suggestedResponse;
  }

  public void setSuggestedResponse(String suggestedResponse) {
    this.suggestedResponse = suggestedResponse;
  }

  public Integer getScore() {
    return score;
  }

  public void setScore(Integer score) {
    this.score = score;
  }

  @Override
  public String toString() {
    return "NpcLearningFeedback[id="
        + getId()
        + ", feedbackType="
        + feedbackType
        + ", score="
        + score
        + "]";
  }
}
