package com.lingolife.backend.world.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.embeddable.Vector3;
import com.lingolife.backend.world.enums.AssetType;
import com.lingolife.backend.world.enums.WorldEntityStatus;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Reusable 3D model, texture, HDRI, audio, or procedural asset reference. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "assets",
    uniqueConstraints = @UniqueConstraint(name = "uk_assets_code", columnNames = "code"),
    indexes = {
      @Index(name = "idx_assets_category_id", columnList = "category_id"),
      @Index(name = "idx_assets_asset_type", columnList = "asset_type")
    })
public class Asset extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 100;
  private static final int NAME_MAX_LENGTH = 150;
  private static final int TYPE_MAX_LENGTH = 24;
  private static final int URI_MAX_LENGTH = 500;
  private static final int PIVOT_MAX_LENGTH = 40;
  private static final int STATUS_MAX_LENGTH = 20;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "category_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_assets_category_id"))
  private AssetCategory category;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(nullable = false, length = NAME_MAX_LENGTH)
  private String name;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "asset_type", nullable = false, length = TYPE_MAX_LENGTH)
  private AssetType assetType;

  @NotBlank
  @Size(max = URI_MAX_LENGTH)
  @Column(nullable = false, length = URI_MAX_LENGTH)
  private String uri;

  @NotBlank
  @Size(max = PIVOT_MAX_LENGTH)
  @Column(name = "pivot_convention", nullable = false, length = PIVOT_MAX_LENGTH)
  private String pivotConvention = "BOTTOM_CENTER";

  @NotNull
  @Embedded
  @AttributeOverride(name = "x", column = @Column(name = "default_scale_x", nullable = false))
  @AttributeOverride(name = "y", column = @Column(name = "default_scale_y", nullable = false))
  @AttributeOverride(name = "z", column = @Column(name = "default_scale_z", nullable = false))
  private Vector3 defaultScale = new Vector3(1.0, 1.0, 1.0);

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = STATUS_MAX_LENGTH)
  private WorldEntityStatus status = WorldEntityStatus.ACTIVE;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(columnDefinition = "jsonb")
  private JsonNode metadata;

  public Asset(AssetCategory category, String code, String name, AssetType assetType, String uri) {
    this.category = category;
    this.code = code;
    this.name = name;
    this.assetType = assetType;
    this.uri = uri;
  }

  @Override
  public String toString() {
    return "Asset[id=" + getId() + ", code=" + code + ", type=" + assetType + "]";
  }
}
