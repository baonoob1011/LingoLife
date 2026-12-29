package com.lingolife.backend.world.service.impl;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.world.dto.response.WorldTimeResponse;
import com.lingolife.backend.world.entity.World;
import com.lingolife.backend.world.repository.WorldRepository;
import com.lingolife.backend.world.service.WorldTimeService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class WorldTimeServiceImpl implements WorldTimeService {

  public static final int DEFAULT_DAY_CYCLE_DURATION_SECONDS = 300;

  private final WorldRepository worldRepository;

  @Override
  @Transactional
  public WorldTimeResponse getWorldTime(Long worldId) {
    World world = requireWorld(worldId);
    long nowMs = System.currentTimeMillis();
    boolean dirty = false;

    int durationSeconds = resolveDurationSeconds(world);
    if (world.getDayCycleDurationSeconds() == null
        || world.getDayCycleDurationSeconds() != durationSeconds) {
      world.setDayCycleDurationSeconds(durationSeconds);
      dirty = true;
    }

    Long epochMs = world.getDayCycleEpochMs();
    if (epochMs == null || epochMs <= 0L) {
      epochMs = nowMs;
      world.setDayCycleEpochMs(epochMs);
      dirty = true;
    }

    if (dirty) {
      worldRepository.save(world);
    }

    return new WorldTimeResponse(world.getId(), epochMs, durationSeconds, nowMs);
  }

  @Override
  @Transactional
  public WorldTimeResponse setWorldPhase(Long worldId, double phase) {
    if (!Double.isFinite(phase)) {
      throw new AppException(ErrorCode.VALIDATION_ERROR, "World time phase must be finite");
    }
    World world = requireWorld(worldId);
    long nowMs = System.currentTimeMillis();
    int durationSeconds = resolveDurationSeconds(world);
    double normalized = normalizePhase(phase);
    long durationMs = durationSeconds * 1000L;
    long newEpochMs = nowMs - Math.round(normalized * durationMs);

    world.setDayCycleDurationSeconds(durationSeconds);
    world.setDayCycleEpochMs(newEpochMs);
    worldRepository.save(world);

    return new WorldTimeResponse(world.getId(), newEpochMs, durationSeconds, nowMs);
  }

  private World requireWorld(Long worldId) {
    return worldRepository
        .findById(worldId)
        .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND, "World not found"));
  }

  private int resolveDurationSeconds(World world) {
    Integer configured = world.getDayCycleDurationSeconds();
    return (configured == null || configured <= 0)
        ? DEFAULT_DAY_CYCLE_DURATION_SECONDS
        : configured;
  }

  private double normalizePhase(double phase) {
    double mod = phase % 1.0;
    return mod < 0.0 ? mod + 1.0 : mod;
  }
}
