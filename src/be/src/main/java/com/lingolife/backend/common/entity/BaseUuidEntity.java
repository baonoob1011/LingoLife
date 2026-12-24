package com.lingolife.backend.common.entity;

import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;
import java.util.Objects;
import java.util.UUID;
import org.hibernate.Hibernate;

/**
 * Standard base entity with {@code UUID} primary key and UTC {@code created_at} / {@code
 * updated_at} timestamps inherited from {@link AuditableEntity}.
 */
@MappedSuperclass
public abstract class BaseUuidEntity extends AuditableEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  private UUID id;

  public UUID getId() {
    return id;
  }

  @Override
  public boolean equals(Object other) {
    if (this == other) {
      return true;
    }
    if (other == null || Hibernate.getClass(this) != Hibernate.getClass(other)) {
      return false;
    }
    BaseUuidEntity that = (BaseUuidEntity) other;
    return id != null && Objects.equals(id, that.getId());
  }

  @Override
  public int hashCode() {
    return Hibernate.getClass(this).hashCode();
  }
}
