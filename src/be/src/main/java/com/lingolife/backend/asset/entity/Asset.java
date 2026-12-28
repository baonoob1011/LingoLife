package com.lingolife.backend.asset.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.Map;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "assets")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Asset extends BaseEntity {
  @Column(nullable = false, unique = true, length = 100)
  private String code;

  @Column(nullable = false, length = 150)
  private String name;

  @Column(name = "asset_type", nullable = false, length = 24)
  private String assetType;

  @Column(nullable = false, length = 500)
  private String uri;

  @Column(nullable = false, length = 20)
  private String status;

  @Column(name = "pivot_convention", nullable = false, length = 40)
  private String pivotConvention;

  @Column(name = "default_scale_x", nullable = false)
  private double defaultScaleX;

  @Column(name = "default_scale_y", nullable = false)
  private double defaultScaleY;

  @Column(name = "default_scale_z", nullable = false)
  private double defaultScaleZ;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "metadata")
  private Map<String, Object> metadata;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "category_id", nullable = false)
  private AssetCategory category;
}
