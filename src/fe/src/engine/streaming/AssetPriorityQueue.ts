import { assetCacheManager } from "./AssetCacheManager";
import { streamingMetrics } from "./ChunkLifecycleManager";
import {
  disposeStreamedAsset,
  loadStreamedAsset,
  type StreamedAsset,
} from "./StreamedAssetLoader";

export type AssetKind = "glb" | "texture" | "hdri";

interface QueuedAsset {
  url: string;

  kind: AssetKind;

  priority: number;

  retries: number;

  readyAt: number;
}

interface ActiveAsset {
  item: QueuedAsset;

  controller: AbortController;
}

type AssetLoader = (
  kind: AssetKind,
  url: string,
  signal: AbortSignal,
) => Promise<StreamedAsset>;

interface QueueOptions {
  load?: AssetLoader;

  dispose?: (asset: StreamedAsset) => void;

  timeoutMs?: number;

  retryDelayMs?: number;
}

const MAX_RETRIES = 2;
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_RETRY_DELAY_MS = 500;

function assetKey(kind: AssetKind, url: string): string {
  return `${kind}:${url.trim()}`;
}

/** Limits complete asset jobs, including parsing. Dependencies may issue additional HTTP requests. */
export class AssetPriorityQueue {
  private readonly pending = new Map<string, QueuedAsset>();

  private readonly loading = new Map<string, ActiveAsset>();

  private readonly loaded = new Map<string, StreamedAsset>();

  private readonly failed = new Set<string>();

  private readonly owners = new Map<string, Set<string>>();

  private readonly priorities = new Map<string, Map<string, number>>();

  private readonly direct = new Set<string>();

  private readonly lastUsed = new Map<string, number>();

  private readonly listeners = new Set<() => void>();

  private readonly retryTimers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();

  private readonly load: AssetLoader;

  private readonly dispose: (asset: StreamedAsset) => void;

  private readonly timeoutMs: number;

  private readonly retryDelayMs: number;

  private maxConcurrent = 3;

  private maxCachedUrls = 96;

  private queueHits = 0;

  private queueMisses = 0;

  private peakLoading = 0;

  constructor(options: QueueOptions = {}) {
    this.load = options.load ?? loadStreamedAsset;
    this.dispose = options.dispose ?? disposeStreamedAsset;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.retryDelayMs = options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private notify(): void {
    for (const listener of this.listeners) listener();
  }

  getAsset(url: string, kind: AssetKind = "glb"): StreamedAsset | undefined {
    return this.loaded.get(assetKey(kind, url));
  }

  setMaxConcurrent(limit: number): void {
    this.maxConcurrent = Math.max(1, Math.min(6, Math.floor(limit)));
  }

  setMaxCachedUrls(limit: number): void {
    this.maxCachedUrls = Math.max(16, limit);
    this.evictUnreferenced();
  }

  isLoaded(url: string, kind: AssetKind = "glb"): boolean {
    return this.loaded.has(assetKey(kind, url));
  }

  getRefCount(url: string, kind: AssetKind = "glb"): number {
    return this.owners.get(assetKey(kind, url))?.size ?? 0;
  }

  requestForChunk(
    chunkId: string,
    url: string,
    kind: AssetKind,
    priority: number,
  ): boolean {
    if (!url) return true;
    const key = assetKey(kind, url);
    const owners = this.owners.get(key) ?? new Set<string>();
    const alreadyOwned = owners.has(chunkId);
    owners.add(chunkId);
    this.owners.set(key, owners);
    const priorities = this.priorities.get(key) ?? new Map<string, number>();
    priorities.set(chunkId, priority);
    this.priorities.set(key, priorities);
    this.lastUsed.set(key, Date.now());
    if (
      this.loaded.has(key) ||
      this.loading.has(key) ||
      this.pending.has(key)
    ) {
      if (!alreadyOwned) this.queueHits++;
      const pending = this.pending.get(key);
      if (pending) pending.priority = Math.max(...priorities.values());
    } else if (!this.failed.has(key)) {
      this.queueMisses++;
      this.pending.set(key, { url, kind, priority, retries: 0, readyAt: 0 });
    }
    this.syncMetrics();
    return this.loaded.has(key);
  }

  releaseForChunk(chunkId: string, url: string, kind: AssetKind = "glb"): void {
    const key = assetKey(kind, url);
    const owners = this.owners.get(key);
    if (!owners || !owners.delete(chunkId)) return;
    const priorities = this.priorities.get(key);
    priorities?.delete(chunkId);
    if (owners.size) {
      const pending = this.pending.get(key);
      if (pending && priorities?.size)
        pending.priority = Math.max(...priorities.values());
      return;
    }
    this.owners.delete(key);
    this.priorities.delete(key);
    this.lastUsed.set(key, Date.now());
    if (!this.direct.has(key)) {
      this.pending.delete(key);
      this.failed.delete(key);
      const timer = this.retryTimers.get(key);
      if (timer) clearTimeout(timer);
      this.retryTimers.delete(key);
      this.loading.get(key)?.controller.abort();
    }
    this.evictUnreferenced();
    this.syncMetrics();
  }

  /** Direct requests remain pinned until cancelled. Prefer chunk ownership for rendering. */
  enqueue(url: string, kind: AssetKind, priority: number): void {
    if (!url) return;
    const key = assetKey(kind, url);
    this.direct.add(key);
    this.requestForChunk("direct:" + key, url, kind, priority);
  }

  cancel(url: string, kind: AssetKind = "glb"): void {
    const key = assetKey(kind, url);
    this.direct.delete(key);
    this.releaseForChunk("direct:" + key, url, kind);
  }

  pump(): number {
    let started = 0;
    while (this.loading.size < this.maxConcurrent) {
      let best: [string, QueuedAsset] | undefined;
      const now = Date.now();
      for (const entry of this.pending) {
        if (entry[1].readyAt > now || this.loading.has(entry[0])) continue;
        if (!best || entry[1].priority > best[1].priority) best = entry;
      }
      if (!best) break;
      this.pending.delete(best[0]);
      this.startLoad(best[0], best[1]);
      started++;
    }
    this.syncMetrics();
    return started;
  }

  private startLoad(key: string, item: QueuedAsset): void {
    const controller = new AbortController();
    this.loading.set(key, { item, controller });
    this.peakLoading = Math.max(this.peakLoading, this.loading.size);
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort(new Error("Asset load timed out"));
    }, this.timeoutMs);
    // Abort dependent transfers where supported. A non-cancellable parser may finish
    // later, in which case its result is discarded and disposed.
    let abandonedLoad = false;
    const aborted = new Promise<never>((_, reject) => {
      controller.signal.addEventListener(
        "abort",
        () => {
          abandonedLoad = true;
          reject(controller.signal.reason);
        },
        { once: true },
      );
    });
    const loading = Promise.resolve()
      .then(() => {
        controller.signal.throwIfAborted();
        return this.load(item.kind, item.url, controller.signal);
      })
      .then((asset) => {
        if (abandonedLoad) {
          this.dispose(asset);
          throw controller.signal.reason;
        }
        return asset;
      });
    void Promise.race([loading, aborted])
      .then((asset) => {
        this.loaded.set(key, asset);
        this.failed.delete(key);
        this.lastUsed.set(key, Date.now());
        this.notify();
      })
      .catch((error: unknown) => {
        if (!this.owners.has(key)) return;
        // A new owner may arrive while an abandoned job is being aborted.
        const abandoned = controller.signal.aborted && !timedOut;
        if (abandoned) {
          this.pending.set(key, { ...item, readyAt: 0 });
        } else if (item.retries < MAX_RETRIES) {
          const delay = this.retryDelayMs * 2 ** item.retries;
          const retry = {
            ...item,
            retries: item.retries + 1,
            priority: Math.max(
              ...(this.priorities.get(key)?.values() ?? [item.priority]),
            ),
            readyAt: Infinity,
          };
          this.pending.set(key, retry);
          const timer = setTimeout(() => {
            this.retryTimers.delete(key);
            const pending = this.pending.get(key);
            if (pending === retry) {
              pending.readyAt = 0;
              this.pump();
            }
          }, delay);
          this.retryTimers.set(key, timer);
        } else {
          this.failed.add(key);
          console.warn(
            `[Streaming] Asset failed after retries: ${item.url}`,
            error,
          );
          this.notify();
        }
      })
      .finally(() => {
        clearTimeout(timeout);
        this.loading.delete(key);
        this.evictUnreferenced();
        this.syncMetrics();
        this.pump();
      });
  }

  evictUnreferenced(): string[] {
    if (this.loaded.size <= this.maxCachedUrls) return [];
    const candidates = [...this.loaded.keys()]
      .filter((key) => !this.owners.has(key))
      .sort(
        (a, b) => (this.lastUsed.get(a) ?? 0) - (this.lastUsed.get(b) ?? 0),
      );
    const evicted: string[] = [];
    for (const key of candidates.slice(
      0,
      this.loaded.size - this.maxCachedUrls,
    )) {
      const asset = this.loaded.get(key);
      if (asset) this.dispose(asset);
      this.loaded.delete(key);
      this.lastUsed.delete(key);
      evicted.push(key);
    }
    if (evicted.length) this.notify();
    return evicted;
  }

  getCacheStats() {
    const gpu = assetCacheManager.getStats();
    const hits = this.queueHits + gpu.hits;
    const misses = this.queueMisses + gpu.misses;
    return {
      queueHits: this.queueHits,
      queueMisses: this.queueMisses,
      gpuHits: gpu.hits,
      gpuMisses: gpu.misses,
      hits,
      misses,
      hitRate:
        hits + misses === 0 ? 100 : Math.round((hits / (hits + misses)) * 100),
      peakLoading: this.peakLoading,
    };
  }

  syncMetrics(): void {
    const stats = this.getCacheStats();
    streamingMetrics.pendingAssets = this.pending.size;
    streamingMetrics.loadingAssets = this.loading.size;
    streamingMetrics.peakLoadingAssets = this.peakLoading;
    streamingMetrics.failedAssets = this.failed.size;
    streamingMetrics.cacheHits = stats.hits;
    streamingMetrics.cacheMisses = stats.misses;
    streamingMetrics.cacheHitRate = stats.hitRate;
  }

  get pendingCount(): number {
    return this.pending.size;
  }

  get loadingCount(): number {
    return this.loading.size;
  }

  get loadedCount(): number {
    return this.loaded.size;
  }

  clear(): void {
    this.pending.clear();
    this.owners.clear();
    this.priorities.clear();
    this.direct.clear();
    this.failed.clear();
    for (const timer of this.retryTimers.values()) clearTimeout(timer);
    this.retryTimers.clear();
    for (const active of this.loading.values()) active.controller.abort();
    for (const asset of this.loaded.values()) this.dispose(asset);
    this.loaded.clear();
    this.lastUsed.clear();
    this.queueHits = 0;
    this.queueMisses = 0;
    this.peakLoading = this.loading.size;
    this.notify();
    this.syncMetrics();
  }
}

export const assetPriorityQueue = new AssetPriorityQueue();
