export interface BudgetTask {
  id: string;

  priority: number;

  run: () => void;
}

export interface FrameBudgetOptions {
  mode?: "loading" | "moving" | "idle";

  cameraRotating?: boolean;
}

/**
 * Adaptive per-frame CPU budget scheduler for time-sliced background work
 * (texture generation, staged mounting, GPU warm-up).
 * Automatically defers background work when the main-thread frame time exceeds 18ms.
 */
export class FrameBudgetScheduler {
  private readonly queue = new Map<string, BudgetTask>();

  private lastFrameMs = 16.67;

  private frameNumber = 0;

  private lastMovingTaskFrame = Number.NEGATIVE_INFINITY;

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
   * Defers non-loading work when the previous frame exceeded the 18ms frame budget.
   */
  tick(
    baseBudgetMs: number,
    previousFrameMs: number,
    maxTasks = 4,
    options: FrameBudgetOptions = {},
  ): number {
    this.frameNumber += 1;
    this.lastFrameMs = previousFrameMs;
    if (this.queue.size === 0) return 0;

    const mode = options.mode ?? "idle";
    if (
      mode !== "loading" &&
      (options.cameraRotating || this.lastFrameMs > 18)
    ) {
      return 0;
    }

    if (
      mode === "moving" &&
      this.frameNumber - this.lastMovingTaskFrame < 3
    ) {
      return 0;
    }

    const effectiveBudgetMs =
      mode === "loading"
        ? baseBudgetMs
        : mode === "moving"
          ? Math.min(baseBudgetMs, 1.2)
          : Math.max(2.5, Math.min(baseBudgetMs, 3));
    const taskLimit =
      mode === "loading"
        ? maxTasks
        : mode === "moving"
          ? Math.min(maxTasks, 1)
          : Math.min(maxTasks, 2);

    const start = performance.now();
    let executed = 0;

    while (this.queue.size > 0 && executed < taskLimit) {
      if (performance.now() - start >= effectiveBudgetMs) {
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
      if (mode === "moving") this.lastMovingTaskFrame = this.frameNumber;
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
