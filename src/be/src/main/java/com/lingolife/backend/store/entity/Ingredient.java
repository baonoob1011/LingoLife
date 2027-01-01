package com.lingolife.backend.store.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.common.enums.DataVerificationStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "ingredients")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Ingredient extends BaseEntity {
  @Column(name = "code", nullable = false, unique = true, length = 100)
  private String code;

  @Column(name = "name", nullable = false, length = 150)
  private String name;

  @Enumerated(EnumType.STRING)
  @Column(name = "verification_status", nullable = false, length = 24)
  private DataVerificationStatus verificationStatus;

  @Column(name = "source_type", nullable = false, length = 24)
  private String sourceType;

  @Column(name = "source_market", length = 16)
  private String sourceMarket;

  @Column(name = "source_url", length = 500)
  private String sourceUrl;
}
