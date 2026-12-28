package com.lingolife.backend.interior.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.Scene;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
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
@Table(
    name = "object_instances",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_object_instances_id_scene",
            columnNames = {"id", "scene_id"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class ObjectInstance extends BaseEntity {

  @Column(nullable = false, unique = true, length = 120)
  private String code;

  @Column(nullable = false, length = 150)
  private String name;

  @Column(name = "coordinate_space", nullable = false, length = 16)
  private String coordinateSpace;

  @Column(nullable = false, length = 20)
  private String status;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "scene_id", nullable = false)
  private Scene scene;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "scene_zone_id")
  private SceneZone sceneZone;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "object_definition_id", nullable = false)
  private ObjectDefinition objectDefinition;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "parent_instance_id")
  private ObjectInstance parentInstance;

  @Column(name = "pos_x", nullable = false)
  private double posX;

  @Column(name = "pos_y", nullable = false)
  private double posY;

  @Column(name = "pos_z", nullable = false)
  private double posZ;

  @Column(name = "rot_x", nullable = false)
  private double rotX;

  @Column(name = "rot_y", nullable = false)
  private double rotY;

  @Column(name = "rot_z", nullable = false)
  private double rotZ;

  @Column(name = "scale_x", nullable = false)
  private double scaleX;

  @Column(name = "scale_y", nullable = false)
  private double scaleY;

  @Column(name = "scale_z", nullable = false)
  private double scaleZ;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "property_overrides")
  private Map<String, Object> propertyOverrides;
}
