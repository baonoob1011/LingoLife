package com.lingolife.backend.interior.entity;

import com.lingolife.backend.common.entity.BaseEntity;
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
    name = "object_definition_translations",
    uniqueConstraints = @UniqueConstraint(columnNames = {"object_definition_id", "language_tag"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class ObjectDefinitionTranslation extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "object_definition_id", nullable = false)
  private ObjectDefinition objectDefinition;

  @Column(name = "language_tag", nullable = false, length = 35)
  private String languageTag;

  @Column(name = "display_name", nullable = false, length = 150)
  private String displayName;

  @Column(columnDefinition = "text")
  private String description;
}
