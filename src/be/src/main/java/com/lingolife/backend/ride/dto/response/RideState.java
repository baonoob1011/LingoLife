package com.lingolife.backend.ride.dto.response;

import java.util.List;

public record RideState(
    String phase,
    String target,
    String pending,
    String reply,
    String translation,
    String action,
    String source,
    String payment,
    int fare,
    int earned,
    double meters,
    long start,
    List<String> goals,
    List<String> words,
    List<String> examples,
    List<String> tips) {}
