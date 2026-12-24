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

/** Categorization of 3D models, textures, audio, and procedural asset definitions. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "asset_categories",
    uniqueConstraints = @UniqueConstraint(name = "uk_asset_categories_code", columnNames = "code"))
public class AssetCategory extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 80;
  private static final int NAME_MAX_LENGTH = 120;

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

  public AssetCategory(String code, String name, String description) {
    this.code = code;
    this.name = name;
    this.description = description;
  }

  @Override
  public String toString() {
    return "AssetCategory[id=" + getId() + ", code=" + code + "]";
  }
}
