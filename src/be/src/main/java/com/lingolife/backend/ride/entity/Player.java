package com.lingolife.backend.ride.entity;

import java.util.UUID;

public record Player(UUID id, long revision, int wallet, int xp, Ride ride) {}
