package com.lingolife.backend.conversation.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.conversation.enums.MessageSender;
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
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.hibernate.annotations.Check;

/**
 * Single persisted turn in an {@link NpcConversation}, ordered deterministically by {@code
 * sequenceNumber}. Never expose this entity directly through REST APIs; map to a DTO instead.
 */
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_messages",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_npc_messages_conversation_seq",
            columnNames = {"conversation_id", "sequence_number"}),
    indexes =
        @Index(
            name = "idx_npc_messages_conversation_created",
            columnList = "conversation_id, created_at"))
@Check(name = "chk_npc_messages_sequence_positive", constraints = "sequence_number >= 1")
public class NpcMessage extends BaseEntity {
  private static final int SENDER_MAX_LENGTH = 20;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "conversation_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_npc_messages_conversation_id"))
  private NpcConversation conversation;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = SENDER_MAX_LENGTH)
  private MessageSender sender;

  @NotBlank
  @Column(nullable = false, columnDefinition = "text")
  private String content;

  @Column(name = "translated_content", columnDefinition = "text")
  private String translatedContent;

  @Column(name = "grammar_feedback", columnDefinition = "text")
  private String grammarFeedback;

  @Column(name = "suggested_response", columnDefinition = "text")
  private String suggestedResponse;

  @Min(1)
  @Column(name = "sequence_number", nullable = false)
  private int sequenceNumber;

  public NpcMessage(
      NpcConversation conversation, MessageSender sender, String content, int sequenceNumber) {
    this.conversation = conversation;
    this.sender = sender;
    this.content = content;
    this.sequenceNumber = sequenceNumber;
  }

  public NpcConversation getConversation() {
    return conversation;
  }

  public void setConversation(NpcConversation conversation) {
    this.conversation = conversation;
  }

  public MessageSender getSender() {
    return sender;
  }

  public void setSender(MessageSender sender) {
    this.sender = sender;
  }

  public String getContent() {
    return content;
  }

  public void setContent(String content) {
    this.content = content;
  }

  public String getTranslatedContent() {
    return translatedContent;
  }

  public void setTranslatedContent(String translatedContent) {
    this.translatedContent = translatedContent;
  }

  public String getGrammarFeedback() {
    return grammarFeedback;
  }

  public void setGrammarFeedback(String grammarFeedback) {
    this.grammarFeedback = grammarFeedback;
  }

  public String getSuggestedResponse() {
    return suggestedResponse;
  }

  public void setSuggestedResponse(String suggestedResponse) {
    this.suggestedResponse = suggestedResponse;
  }

  public int getSequenceNumber() {
    return sequenceNumber;
  }

  public void setSequenceNumber(int sequenceNumber) {
    this.sequenceNumber = sequenceNumber;
  }

  @Override
  public String toString() {
    return "NpcMessage[id=" + getId() + ", sender=" + sender + ", seq=" + sequenceNumber + "]";
  }
}
