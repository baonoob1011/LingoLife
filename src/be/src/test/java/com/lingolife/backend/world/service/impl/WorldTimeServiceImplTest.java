package com.lingolife.backend.world.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.world.dto.response.WorldTimeResponse;
import com.lingolife.backend.world.entity.World;
import com.lingolife.backend.world.repository.WorldRepository;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class WorldTimeServiceImplTest {

  @Mock private WorldRepository worldRepository;

  private WorldTimeServiceImpl service;

  @BeforeEach
  void setUp() {
    service = new WorldTimeServiceImpl(worldRepository);
  }

  @Test
  void getWorldTimeInitializesAndPersistsMissingEpoch() {
    World world =
        World.builder()
            .code("maple-city")
            .name("Maple City")
            .dayCycleDurationSeconds(null)
            .dayCycleEpochMs(null)
            .build();
    when(worldRepository.findById(1L)).thenReturn(Optional.of(world));
    when(worldRepository.save(any(World.class))).thenAnswer(inv -> inv.getArgument(0));

    WorldTimeResponse response = service.getWorldTime(1L);

    assertThat(response.dayCycleDurationSeconds())
        .isEqualTo(WorldTimeServiceImpl.DEFAULT_DAY_CYCLE_DURATION_SECONDS);
    assertThat(response.dayCycleEpochMs()).isPositive();
    assertThat(response.serverTimeMs()).isGreaterThanOrEqualTo(response.dayCycleEpochMs());
    verify(worldRepository).save(world);
  }

  @Test
  void getWorldTimeReusesPersistedEpochWithoutExtraWrites() {
    long existingEpoch = 1_700_000_000_000L;
    World world =
        World.builder()
            .code("maple-city")
            .name("Maple City")
            .dayCycleDurationSeconds(300)
            .dayCycleEpochMs(existingEpoch)
            .build();
    when(worldRepository.findById(1L)).thenReturn(Optional.of(world));

    WorldTimeResponse response = service.getWorldTime(1L);

    assertThat(response.dayCycleEpochMs()).isEqualTo(existingEpoch);
    assertThat(response.dayCycleDurationSeconds()).isEqualTo(300);
    verify(worldRepository, never()).save(any());
  }

  @Test
  void setWorldPhasePersistsEpochMatchingNormalizedPhase() {
    World world =
        World.builder()
            .code("maple-city")
            .name("Maple City")
            .dayCycleDurationSeconds(300)
            .dayCycleEpochMs(1_700_000_000_000L)
            .build();
    when(worldRepository.findById(1L)).thenReturn(Optional.of(world));
    when(worldRepository.save(any(World.class))).thenAnswer(inv -> inv.getArgument(0));

    WorldTimeResponse response = service.setWorldPhase(1L, 0.75);

    long expectedElapsedMs = Math.round(0.75 * 300_000L);
    assertThat(response.serverTimeMs() - response.dayCycleEpochMs()).isEqualTo(expectedElapsedMs);
    assertThat(world.getDayCycleEpochMs()).isEqualTo(response.dayCycleEpochMs());
    verify(worldRepository).save(world);
  }

  @Test
  void setWorldPhaseRejectsNonFinitePhase() {
    assertThatThrownBy(() -> service.setWorldPhase(1L, Double.NaN))
        .isInstanceOf(AppException.class)
        .extracting("errorCode")
        .isEqualTo(ErrorCode.VALIDATION_ERROR);
  }

  @Test
  void getWorldTimeThrowsWhenWorldMissing() {
    when(worldRepository.findById(99L)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.getWorldTime(99L))
        .isInstanceOf(AppException.class)
        .extracting("errorCode")
        .isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
  }
}
