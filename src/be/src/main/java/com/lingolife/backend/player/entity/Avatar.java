package com.lingolife.backend.avatar.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "avatars")
public class Avatar extends BaseEntity {

    @Column(nullable = false, unique = true, length = 50)
    private String code;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(nullable = false, length = 1000)
    private String modelUrl;

    @Column(length = 1000)
    private String thumbnailUrl;

    @Column(nullable = false)
    private boolean active = true;
}