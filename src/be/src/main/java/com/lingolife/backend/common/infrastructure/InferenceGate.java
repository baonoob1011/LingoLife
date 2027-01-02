package com.lingolife.backend.common.infrastructure;

import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import lombok.extern.slf4j.Slf4j;

@Slf4j
public final class InferenceGate {
  private final Semaphore permits;
  private final AtomicInteger waiting = new AtomicInteger();
  private final int capacity;
  private final long waitMs;
  private final String stage;

  public InferenceGate(String stage, int workers, int capacity, long waitMs) {
    if (workers < 1 || capacity < 0 || waitMs < 0) throw new IllegalArgumentException(stage);
    this.stage = stage;
    this.capacity = capacity;
    this.waitMs = waitMs;
    permits = new Semaphore(workers, true);
  }

  public boolean acquire() throws InterruptedException {
    if (permits.tryAcquire(0, TimeUnit.MILLISECONDS)) return true;
    int depth = waiting.incrementAndGet();
    long start = System.nanoTime();
    boolean accepted = false;
    try {
      accepted = depth <= capacity && permits.tryAcquire(waitMs, TimeUnit.MILLISECONDS);
      return accepted;
    } finally {
      waiting.decrementAndGet();
      log.info(
          "stage={} depth={} waitUs={} accepted={}",
          stage,
          depth,
          (System.nanoTime() - start) / 1000,
          accepted);
    }
  }

  public boolean idleSlot() {
    try {
      return permits.tryAcquire(0, TimeUnit.MILLISECONDS);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      return false;
    }
  }

  public void release() {
    permits.release();
  }
}
