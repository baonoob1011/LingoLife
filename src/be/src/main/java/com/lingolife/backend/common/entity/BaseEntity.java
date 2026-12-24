package com.lingolife.backend.common.entity;

import jakarta.persistence.Column;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import java.time.Instant;
import java.util.Objects;
import lombok.Getter;
import org.hibernate.Hibernate;
import org.hibernate.annotations.ColumnDefault;

/**
 * Standard base entity with auto-increment {@code Long} primary key and UTC {@code created_at} /
 * {@code updated_at} timestamps.
 */
@MappedSuperclass
public abstract class BaseEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  @Getter
  private Long id;

  @Column(name = "created_at", nullable = false, updatable = false)
  @ColumnDefault("CURRENT_TIMESTAMP")
  @Getter
  private Instant createdAt;

  @Column(name = "updated_at", nullable = false)
  @ColumnDefault("CURRENT_TIMESTAMP")
  private Instant updatedAt;

  @Override
  public boolean equals(Object other) {
    if (this == other) {
      return true;
    }
    if (other == null || Hibernate.getClass(this) != Hibernate.getClass(other)) {
      return false;
    }
    return getId() != null && Objects.equals(getId(), ((BaseEntity) other).getId());
  }

  @Override
  public int hashCode() {
    return Hibernate.getClass(this).hashCode();
  }

  protected final void initializeTimestamps(Instant timestamp) {
    createdAt = Objects.requireNonNull(timestamp, "timestamp");
    updatedAt = timestamp;
  }

  @PrePersist
  protected void onCreate() {
    Instant now = Instant.now();
    if (createdAt == null) {
      createdAt = now;
    }
    if (updatedAt == null) {
      updatedAt = now;
    }
  }

  @PreUpdate
  protected void onUpdate() {
    updatedAt = Instant.now();
  }
}
