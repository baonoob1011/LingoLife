import { useLoader } from "@react-three/fiber";
import { TextureLoader } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { assetCacheManager } from "./AssetCacheManager";
import { streamingMetrics } from "./ChunkLifecycleManager";

export type AssetKind = "glb" | "texture" | "hdri";

interface QueuedAsset {
  url: string;
  kind: AssetKind;
  priority: number;
  retries: number;
  cancelled: boolean;
}

const MAX_RETRIES = 2;

function normalizeAssetKey(kind: AssetKind, url: string): string {
  return `${kind}:${url.trim()}`;
}

/**
 * Concurrency-limited, deduplicated, priority-ordered asset preload queue with
 * chunk-level reference counting and accurate hit/miss accounting.
 *
 * Layering:
 * - HTTP cache: handled by the browser / CDN for GLB & texture URLs
 * - GLTF / R3F loader cache: `useLoader.preload(...)` keeps parsed scenes shared
 * - Streaming queue & chunk refs (this class): deduplicates requests, tracks
 *   which chunks own which URLs, records genuine cache hits on shared assets
 *   and chunk re-entry, and prevents evicting URLs still referenced by active chunks.
 * - GPU procedural cache: `AssetCacheManager` (ref-counted LRU for textures/geometries).
 */
export class AssetPriorityQueue {
  private readonly pending = new Map<string, QueuedAsset>();
  private readonly loading = new Set<string>();
  private readonly loaded = new Set<string>();
  private readonly failed = new Set<string>();
  /** Maps normalized key -> set of active chunk IDs currently referencing this asset. */
  private readonly owners = new Map<string, Set<string>>();
  /** Tracks last used timestamp per normalized key for LRU eviction of unreferenced entries. */
  private readonly lastUsedMs = new Map<string, number>();
  private maxConcurrent = 3;
  private maxCachedUrls = 96;
  private queueHits = 0;
  private queueMisses = 0;

  setMaxConcurrent(limit: number): void {
    this.maxConcurrent = Math.max(1, Math.min(6, limit));
  }

  setMaxCachedUrls(limit: number): void {
    this.maxCachedUrls = Math.max(16, limit);
  }

  isLoaded(url: string, kind: AssetKind = "glb"): boolean {
    return this.loaded.has(normalizeAssetKey(kind, url));
  }

  getRefCount(url: string, kind: AssetKind = "glb"): number {
    return this.owners.get(normalizeAssetKey(kind, url))?.size ?? 0;
  }

  /**
   * Requests an asset on behalf of a specific chunk.
   * - If the chunk already holds a reference, refreshes priority/timestamp without inflating hit/miss counters.
   * - If another chunk already loaded or cached this URL, records a genuine cache HIT.
   * - If the URL is not yet loaded, records a cache MISS and enqueues it.
   */
  requestForChunk(
    chunkId: string,
    url: string,
    kind: AssetKind,
    priority: number,
    nowMs = Date.now(),
  ): boolean {
    if (!url) return true;
    const key = normalizeAssetKey(kind, url);
    let chunkSet = this.owners.get(key);
    const alreadyOwnedByChunk = chunkSet?.has(chunkId) ?? false;

    if (!chunkSet) {
      chunkSet = new Set<string>();
      this.owners.set(key, chunkSet);
    }
    chunkSet.add(chunkId);
    this.lastUsedMs.set(key, nowMs);

    if (this.loaded.has(key)) {
      if (!alreadyOwnedByChunk) {
        this.queueHits += 1;
        this.syncMetrics();
      }
      return true;
    }

    if (this.loading.has(key)) {
      if (!alreadyOwnedByChunk) {
        this.queueHits += 1;
        this.syncMetrics();
      }
      return false;
    }

    const existing = this.pending.get(key);
    if (existing) {
      existing.cancelled = false;
      if (priority > existing.priority) {
        existing.priority = priority;
      }
      if (!alreadyOwnedByChunk) {
        this.queueHits += 1;
        this.syncMetrics();
      }
      return false;
    }

    this.queueMisses += 1;
    this.pending.set(key, {
      url,
      kind,
      priority,
      retries: 0,
      cancelled: false,
    });
    this.syncMetrics();
    return false;
  }

  /**
   * Releases a chunk's ownership of an asset URL.
   * Never evicts or cancels while another chunk still references the same asset.
   */
  releaseForChunk(
    chunkId: string,
    url: string,
    kind: AssetKind = "glb",
    nowMs = Date.now(),
  ): void {
    if (!url) return;
    const key = normalizeAssetKey(kind, url);
    const chunkSet = this.owners.get(key);
    if (!chunkSet) return;
    chunkSet.delete(chunkId);
    this.lastUsedMs.set(key, nowMs);
    if (chunkSet.size === 0) {
      this.owners.delete(key);
      // Cancel pending load if nobody needs it anymore
      const pendingItem = this.pending.get(key);
      if (pendingItem) {
        pendingItem.cancelled = true;
        this.pending.delete(key);
        this.syncMetrics();
      }
    }
  }

  /** Evicts oldest unreferenced loaded URLs only when cache exceeds `maxCachedUrls`. */
  evictUnreferenced(): string[] {
    if (this.loaded.size <= this.maxCachedUrls) return [];
    const candidates: Array<{ key: string; ts: number }> = [];
    for (const key of this.loaded) {
      if ((this.owners.get(key)?.size ?? 0) === 0) {
        candidates.push({ key, ts: this.lastUsedMs.get(key) ?? 0 });
      }
    }
    candidates.sort((a, b) => a.ts - b.ts);
    const excess = this.loaded.size - this.maxCachedUrls;
    const evicted: string[] = [];
    for (let i = 0; i < Math.min(excess, candidates.length); i++) {
      const { key } = candidates[i];
      this.loaded.delete(key);
      this.lastUsedMs.delete(key);
      evicted.push(key);
    }
    return evicted;
  }

  /** Backwards-compatible direct enqueue (records hit if already loaded, else miss). */
  enqueue(url: string, kind: AssetKind, priority: number): void {
    if (!url) return;
    const key = normalizeAssetKey(kind, url);
    this.lastUsedMs.set(key, Date.now());
    if (this.loaded.has(key) || this.loading.has(key)) {
      this.queueHits += 1;
      this.syncMetrics();
      return;
    }

    const existing = this.pending.get(key);
    if (existing) {
      existing.cancelled = false;
      if (priority > existing.priority) {
        existing.priority = priority;
      }
      this.queueHits += 1;
      this.syncMetrics();
      return;
    }

    this.queueMisses += 1;
    this.pending.set(key, {
      url,
      kind,
      priority,
      retries: 0,
      cancelled: false,
    });
    this.syncMetrics();
  }

  cancel(url: string, kind: AssetKind = "glb"): void {
    const key = normalizeAssetKey(kind, url);
    if ((this.owners.get(key)?.size ?? 0) > 0) return;
    const item = this.pending.get(key);
    if (item) {
      item.cancelled = true;
      this.pending.delete(key);
      this.syncMetrics();
    }
  }

  /** Starts up to `maxConcurrent` highest-priority asset loads. */
  pump(): number {
    let started = 0;
    while (this.loading.size < this.maxConcurrent && this.pending.size > 0) {
      let bestKey: string | null = null;
      let best: QueuedAsset | null = null;
      for (const [key, item] of this.pending.entries()) {
        if (item.cancelled) {
          this.pending.delete(key);
          continue;
        }
        if (!best || item.priority > best.priority) {
          best = item;
          bestKey = key;
        }
      }
      if (!best || !bestKey) break;
      this.pending.delete(bestKey);
      this.startLoad(bestKey, best);
      started += 1;
    }
    this.syncMetrics();
    return started;
  }

  private startLoad(key: string, item: QueuedAsset): void {
    this.loading.add(key);
    this.syncMetrics();

    const complete = () => {
      this.loading.delete(key);
      this.loaded.add(key);
      this.failed.delete(key);
      this.lastUsedMs.set(key, Date.now());
      this.evictUnreferenced();
      this.syncMetrics();
      // Immediately kick next queued item if slots opened up
      if (this.pending.size > 0 && this.loading.size < this.maxConcurrent) {
        this.pump();
      }
    };

    try {
      if (typeof window !== "undefined") {
        if (item.kind === "glb") {
          useLoader.preload(GLTFLoader, item.url);
        } else if (item.kind === "texture") {
          useLoader.preload(TextureLoader, item.url);
        } else {
          useLoader.preload(RGBELoader, item.url);
        }
        // Complete on next animation frame / microtask after preload is dispatched into R3F cache
        queueMicrotask(complete);
      } else {
        complete();
      }
    } catch {
      this.loading.delete(key);
      if (item.retries < MAX_RETRIES) {
        item.retries += 1;
        this.pending.set(key, item);
      } else {
        this.failed.add(key);
      }
      this.syncMetrics();
    }
  }

  getCacheStats() {
    const gpuStats = assetCacheManager.getStats();
    const hits = this.queueHits + gpuStats.hits;
    const misses = this.queueMisses + gpuStats.misses;
    const total = hits + misses;
    return {
      queueHits: this.queueHits,
      queueMisses: this.queueMisses,
      gpuHits: gpuStats.hits,
      gpuMisses: gpuStats.misses,
      hits,
      misses,
      hitRate: total === 0 ? 100 : Math.round((hits / total) * 100),
    };
  }

  syncMetrics(): void {
    const stats = this.getCacheStats();
    streamingMetrics.pendingAssets = this.pending.size;
    streamingMetrics.loadingAssets = this.loading.size;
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
    this.loading.clear();
    this.loaded.clear();
    this.failed.clear();
    this.owners.clear();
    this.lastUsedMs.clear();
    this.queueHits = 0;
    this.queueMisses = 0;
    this.syncMetrics();
  }
}

export const assetPriorityQueue = new AssetPriorityQueue();
