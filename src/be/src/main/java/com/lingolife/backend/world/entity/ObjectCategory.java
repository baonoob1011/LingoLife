package com.lingolife.backend.world.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Hierarchical reusable taxonomy for 3D objects (e.g., FURNITURE, EQUIPMENT, MERCHANDISE). */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "object_categories",
    uniqueConstraints = @UniqueConstraint(name = "uk_object_categories_code", columnNames = "code"),
    indexes = @Index(name = "idx_object_categories_parent_id", columnList = "parent_category_id"))
public class ObjectCategory extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 80;
  private static final int NAME_MAX_LENGTH = 120;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(
      name = "parent_category_id",
      foreignKey = @ForeignKey(name = "fk_object_categories_parent_id"))
  private ObjectCategory parentCategory;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(nullable = false, length = NAME_MAX_LENGTH)
  private String name;

  @Column(columnDefinition = "text")
  private String description;

  public ObjectCategory(
      ObjectCategory parentCategory, String code, String name, String description) {
    this.parentCategory = parentCategory;
    this.code = code;
    this.name = name;
    this.description = description;
  }

  @Override
  public String toString() {
    return "ObjectCategory[id=" + getId() + ", code=" + code + "]";
  }
}
