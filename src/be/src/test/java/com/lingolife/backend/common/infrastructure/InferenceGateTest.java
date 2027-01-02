package com.lingolife.backend.common.infrastructure;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

class InferenceGateTest {
  @Test
  void boundsBurstAndRecovers() throws Exception {
    var gate = new InferenceGate("burst", 1, 8, 5000);
    assertTrue(gate.acquire());
    var rejected = new CountDownLatch(92);
    try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
      var jobs =
          java.util.stream.IntStream.range(0, 100)
              .mapToObj(
                  i ->
                      pool.submit(
                          () -> {
                            if (!gate.acquire()) {
                              rejected.countDown();
                              return false;
                            }
                            gate.release();
                            return true;
                          }))
              .toList();
      assertTrue(rejected.await(3, TimeUnit.SECONDS));
      gate.release();
      int accepted = 0;
      for (var job : jobs) if (job.get()) accepted++;
      assertEquals(8, accepted);
    }
    assertTrue(gate.acquire());
    gate.release();
  }
}
