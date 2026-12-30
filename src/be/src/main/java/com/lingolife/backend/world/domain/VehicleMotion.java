package com.lingolife.backend.world.domain;

public record VehicleMotion(
    int index,
    String code,
    String kind,
    double x,
    double z,
    double yaw,
    double speed,
    boolean brake,
    double turn,
    boolean station,
    double doorOpen) {}
