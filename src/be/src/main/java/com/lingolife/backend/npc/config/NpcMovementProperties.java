package com.lingolife.backend.npc.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "npc.movement")
public record NpcMovementProperties(double walkSpeedMps) {}
