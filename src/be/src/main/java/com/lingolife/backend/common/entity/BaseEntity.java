package com.lingolife.backend.common.entity;

import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;
import java.util.Objects;
import org.hibernate.Hibernate;

/**
 * Standard base entity with auto-increment {@code Long} primary key and UTC {@code created_at} /
 * {@code updated_at} timestamps inherited from {@link AuditableEntity}.
 */
@MappedSuperclass
public abstract class BaseEntity extends AuditableEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  public Long getId() {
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
    BaseEntity that = (BaseEntity) other;
    return id != null && Objects.equals(id, that.getId());
  }

  @Override
  public int hashCode() {
    return Hibernate.getClass(this).hashCode();
  }
}
