package com.lingolife.backend.store.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.interior.entity.ObjectInstance;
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
    name = "service_resources",
    uniqueConstraints = {@UniqueConstraint(columnNames = {"store_service_id", "code"})})
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class ServiceResource extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "store_service_id", nullable = false)
  private StoreService storeService;

  @Column(name = "code", nullable = false, length = 80)
  private String code;

  @Column(name = "name", nullable = false, length = 150)
  private String name;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "object_instance_id")
  private ObjectInstance objectInstance;

  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean active = true;
}
