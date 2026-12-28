package com.lingolife.backend.multiplayer.checkpoint;

import com.lingolife.backend.checkpoint.entity.PlayerCheckpoint;
import com.lingolife.backend.checkpoint.repository.PlayerCheckpointRepository;
import com.lingolife.backend.multiplayer.domain.PlayerRuntimeState;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Asynchronous, bounded-queue checkpoint writer with stale-write protection and optimistic locking.
 *
 * <p>Note: An unexpected process crash may lose movement since the last persisted checkpoint.
 */
@Component
@RequiredArgsConstructor
public class AsyncCheckpointPersistenceService {

  private static final Logger LOG =
      LoggerFactory.getLogger(AsyncCheckpointPersistenceService.class);

  private static final int MAX_QUEUE_CAPACITY = 512;

  private final PlayerCheckpointRepository checkpointRepository;

  private final PlatformTransactionManager transactionManager;

  private final ArrayBlockingQueue<CheckpointWriteTask> queue =
      new ArrayBlockingQueue<>(MAX_QUEUE_CAPACITY);

  private final Map<Long, Long> lastPersistedSeqByPlayer = new ConcurrentHashMap<>();

  private final AtomicLong totalWrites = new AtomicLong(0L);

  private TransactionTemplate transactionTemplate;

  private ExecutorService worker;

  private volatile boolean running = true;

  @PostConstruct
  void startWorker() {
    this.transactionTemplate = new TransactionTemplate(transactionManager);
    this.worker =
        Executors.newSingleThreadExecutor(
            r -> {
              Thread t = new Thread(r, "checkpoint-writer");
              t.setDaemon(true);
              return t;
            });
    this.worker.submit(this::drainLoop);
  }

  public boolean enqueueSave(PlayerRuntimeState state) {
    CheckpointWriteTask task = snapshotTask(state);
    if (isStale(task)) {
      return false;
    }
    return queue.offer(task);
  }

  public boolean saveSyncBestEffort(PlayerRuntimeState state) {
    return persistTask(snapshotTask(state));
  }

  public boolean persistTask(CheckpointWriteTask task) {
    if (isStale(task)) {
      return false;
    }
    TransactionTemplate tx =
        transactionTemplate != null
            ? transactionTemplate
            : new TransactionTemplate(transactionManager);
    for (int attempt = 0; attempt < 2; attempt++) {
      try {
        Boolean written =
            tx.execute(
                status -> {
                  if (isStale(task)) {
                    return false;
                  }
                  PlayerCheckpoint checkpoint =
                      checkpointRepository.findByPlayerId(task.playerId()).orElse(null);
                  if (checkpoint == null
                      || task.sceneId() == null
                      || !Double.isFinite(task.positionX())
                      || !Double.isFinite(task.positionY())
                      || !Double.isFinite(task.positionZ())
                      || !Double.isFinite(task.rotationY())) {
                    return false;
                  }
                  checkpoint.setSceneId(task.sceneId());
                  checkpoint.setPositionX(task.positionX());
                  checkpoint.setPositionY(task.positionY());
                  checkpoint.setPositionZ(task.positionZ());
                  checkpoint.setRotationY(task.rotationY());
                  checkpointRepository.saveAndFlush(checkpoint);
                  return true;
                });
        if (Boolean.TRUE.equals(written)) {
          lastPersistedSeqByPlayer.merge(task.playerId(), task.sequence(), Math::max);
          totalWrites.incrementAndGet();
          return true;
        }
        return false;
      } catch (ObjectOptimisticLockingFailureException ex) {
        LOG.debug(
            "Optimistic lock retry for checkpoint playerId={} attempt={}",
            task.playerId(),
            attempt + 1);
      } catch (RuntimeException ex) {
        LOG.warn(
            "Failed to persist checkpoint for playerId={}: {}", task.playerId(), ex.getMessage());
        return false;
      }
    }
    return false;
  }

  public long getTotalWrites() {
    return totalWrites.get();
  }

  public void resetSequenceForTest(Long playerId) {
    lastPersistedSeqByPlayer.remove(playerId);
  }

  private boolean isStale(CheckpointWriteTask task) {
    Long latest = lastPersistedSeqByPlayer.get(task.playerId());
    return latest != null && task.sequence() <= latest;
  }

  private static CheckpointWriteTask snapshotTask(PlayerRuntimeState state) {
    return new CheckpointWriteTask(
        state.getPlayerId(),
        state.getSceneId(),
        state.getPositionX(),
        state.getPositionY(),
        state.getPositionZ(),
        state.getRotationY(),
        state.currentCheckpointSeq());
  }

  private void drainLoop() {
    while (running || !queue.isEmpty()) {
      try {
        CheckpointWriteTask task = queue.poll(250, TimeUnit.MILLISECONDS);
        if (task != null) {
          persistTask(task);
        }
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
        break;
      }
    }
  }

  @PreDestroy
  public void shutdown() {
    running = false;
    if (worker != null) {
      worker.shutdown();
      try {
        worker.awaitTermination(3, TimeUnit.SECONDS);
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
      }
    }
  }

  public record CheckpointWriteTask(
      Long playerId,
      Long sceneId,
      double positionX,
      double positionY,
      double positionZ,
      double rotationY,
      long sequence) {}
}
