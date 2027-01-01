package com.lingolife.backend.npc.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.common.enums.DataVerificationStatus;
import com.lingolife.backend.world.entity.Building;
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
@Table(name = "npc_knowledge")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class NpcKnowledge extends BaseEntity {

  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "building_id")
  private Building building;

  @Column(nullable = false, columnDefinition = "text")
  private String content;

  @Builder.Default
  @Column(nullable = false, length = 35)
  private String language = "en-US";

  @Column(length = 50)
  private String category;

  @Column(length = 500)
  private String tags;

  @Column(name = "source_type", length = 24)
  private String sourceType;

  @Column(name = "source_url", length = 500)
  private String sourceUrl;

  @Column(name = "source_market", length = 16)
  private String sourceMarket;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(name = "verification_status", length = 24)
  private DataVerificationStatus verificationStatus = DataVerificationStatus.UNKNOWN;

  @Column(name = "verified_at")
  private Instant verifiedAt;

  @Column(name = "effective_from")
  private Instant effectiveFrom;

  @Column(name = "effective_until")
  private Instant effectiveUntil;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "npc_id")
  private Npc npc;

  @Builder.Default
  @Column(nullable = false)
  private int priority = 0;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "role_id")
  private NpcRole role;

  @Column(nullable = false, length = 100)
  private String topic;
}
