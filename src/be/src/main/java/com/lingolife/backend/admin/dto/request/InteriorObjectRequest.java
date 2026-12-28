package com.lingolife.backend.admin.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.Map;

public record InteriorObjectRequest(
    @NotBlank @Size(max = 120) String code,
    @NotBlank @Size(max = 150) String name,
    @NotNull Long definitionId,
    Long zoneId,
    Long parentId,
    @NotBlank String coordinateSpace,
    @NotBlank String status,
    @NotNull Double posX,
    @NotNull Double posY,
    @NotNull Double posZ,
    @NotNull Double rotX,
    @NotNull Double rotY,
    @NotNull Double rotZ,
    @NotNull @Positive Double scaleX,
    @NotNull @Positive Double scaleY,
    @NotNull @Positive Double scaleZ,
    Long version,
    Map<String, Object> propertyOverrides) {}
