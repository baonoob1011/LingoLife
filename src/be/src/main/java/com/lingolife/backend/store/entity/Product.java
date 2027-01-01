package com.lingolife.backend.store.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.common.enums.DataVerificationStatus;
import com.lingolife.backend.interior.entity.ObjectDefinition;
import com.lingolife.backend.store.enums.ProductStatus;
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
@Table(name = "products")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Product extends BaseEntity {
  @Column(name = "code", nullable = false, unique = true, length = 100)
  private String code;

  @Column(name = "name", nullable = false, length = 150)
  private String name;

  @Column(name = "description", columnDefinition = "text")
  private String description;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(name = "status", nullable = false, length = 24)
  private ProductStatus status = ProductStatus.ACTIVE;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "object_definition_id")
  private ObjectDefinition objectDefinition;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "category_id")
  private ProductCategory category;

  @Column(name = "source_type", length = 24)
  private String sourceType;

  @Column(name = "source_market", length = 16)
  private String sourceMarket;

  @Column(name = "source_url", length = 500)
  private String sourceUrl;

  @Enumerated(EnumType.STRING)
  @Column(name = "verification_status", length = 24)
  private DataVerificationStatus verificationStatus;

  @Column(name = "verified_at")
  private Instant verifiedAt;

  @Column(name = "effective_from")
  private Instant effectiveFrom;

  @Column(name = "effective_until")
  private Instant effectiveUntil;
}
