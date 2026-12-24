package com.lingolife.backend.world.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Reusable business/building archetype (e.g., COFFEE_SHOP, CONVENIENCE_STORE, HOTEL, BANK). */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "building_types",
    uniqueConstraints = @UniqueConstraint(name = "uk_building_types_code", columnNames = "code"))
public class BuildingType extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 60;
  private static final int NAME_MAX_LENGTH = 120;
  private static final int ICON_MAX_LENGTH = 40;
  private static final int CATEGORY_MAX_LENGTH = 60;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(nullable = false, length = NAME_MAX_LENGTH)
  private String name;

  @Size(max = ICON_MAX_LENGTH)
  @Column(name = "icon_key", length = ICON_MAX_LENGTH)
  private String iconKey;

  @Size(max = CATEGORY_MAX_LENGTH)
  @Column(name = "learning_category", length = CATEGORY_MAX_LENGTH)
  private String learningCategory;

  @Column(columnDefinition = "text")
  private String description;

  public BuildingType(
      String code, String name, String iconKey, String learningCategory, String description) {
    this.code = code;
    this.name = name;
    this.iconKey = iconKey;
    this.learningCategory = learningCategory;
    this.description = description;
  }

  @Override
  public String toString() {
    return "BuildingType[id=" + getId() + ", code=" + code + "]";
  }
}
