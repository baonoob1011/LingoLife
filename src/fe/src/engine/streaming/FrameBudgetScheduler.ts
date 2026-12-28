export interface BudgetTask {
  id: string;

  priority: number;

  run: () => void;
}

/**
 * Adaptive per-frame CPU budget scheduler for time-sliced background work
 * (texture generation, staged mounting, GPU warm-up).
 * Automatically throttles background work when main-thread frame time exceeds 16.67ms.
 */
export class FrameBudgetScheduler {
  private readonly queue = new Map<string, BudgetTask>();

  private lastFrameMs = 16.67;

  enqueue(id: string, priority: number, run: () => void): void {
    const existing = this.queue.get(id);
    if (existing) {
      if (priority > existing.priority) existing.priority = priority;
      return;
    }
    this.queue.set(id, { id, priority, run });
  }

  cancel(id: string): void {
    this.queue.delete(id);
  }

  has(id: string): boolean {
    return this.queue.has(id);
  }

  get size(): number {
    return this.queue.size;
  }

  /**
   * Executes queued tasks within the remaining frame CPU budget.
   * Reduces budget automatically when previous frame time was > 16.67ms.
   */
  tick(baseBudgetMs: number, previousFrameMs: number, maxTasks = 4): number {
    this.lastFrameMs = previousFrameMs;
    if (this.queue.size === 0) return 0;

    // Back off background work when the main thread is busy
    const effectiveBudgetMs =
      this.lastFrameMs > 34
        ? 0.4
        : this.lastFrameMs > 20
          ? baseBudgetMs * 0.5
          : baseBudgetMs;

    const start = performance.now();
    let executed = 0;

    while (this.queue.size > 0 && executed < maxTasks) {
      if (executed > 0 && performance.now() - start >= effectiveBudgetMs) {
        break;
      }
      let best: BudgetTask | null = null;
      for (const task of this.queue.values()) {
        if (!best || task.priority > best.priority) {
          best = task;
        }
      }
      if (!best) break;
      this.queue.delete(best.id);
      try {
        best.run();
      } catch (err) {
        console.warn(`[Streaming] Budget task "${best.id}" failed:`, err);
      }
      executed += 1;
      if (performance.now() - start >= effectiveBudgetMs) {
        break;
      }
    }

    return executed;
  }

  clear(): void {
    this.queue.clear();
  }
}

export const frameBudgetScheduler = new FrameBudgetScheduler();
