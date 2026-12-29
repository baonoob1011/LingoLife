package com.lingolife.backend.vocabulary.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "languages")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Language extends BaseEntity {
  @Column(name = "language_tag", nullable = false, unique = true, length = 35)
  private String languageTag;

  @Column(name = "display_name", nullable = false, length = 100)
  private String displayName;

  @Column(name = "native_name", nullable = false, length = 100)
  private String nativeName;

  @Builder.Default
  @Column(nullable = false)
  private boolean enabled = true;
}
