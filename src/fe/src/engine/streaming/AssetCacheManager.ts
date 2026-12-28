interface CacheEntry<T> {
  key: string;

  value: T;

  refCount: number;

  lastUsedMs: number;

  dispose: (value: T) => void;
}

export interface AssetCacheStats {
  hits: number;

  misses: number;

  hitRate: number;

  evictions: number;

  size: number;

  activeRefs: number;
}

/**
 * Reference-counted LRU cache for runtime-generated GPU resources
 * (e.g. Cathedral & Park procedural CanvasTexture sets, merged geometries).
 * Keeps recently exited district resources warm so returning is instant,
 * tracks accurate hit/miss telemetry, and safely disposes only unreferenced
 * entries when capacity is exceeded.
 */
export class AssetCacheManager {
  private readonly entries = new Map<string, CacheEntry<unknown>>();

  private maxEntries: number;

  private hits = 0;

  private misses = 0;

  private evictions = 0;

  constructor(maxEntries = 12) {
    this.maxEntries = maxEntries;
  }

  setMaxEntries(limit: number): void {
    this.maxEntries = Math.max(2, limit);
    this.evictIfNeeded();
  }

  acquire<T>(
    key: string,
    create: () => T,
    dispose: (value: T) => void,
    nowMs = Date.now(),
  ): T {
    const existing = this.entries.get(key) as CacheEntry<T> | undefined;
    if (existing) {
      existing.refCount += 1;
      existing.lastUsedMs = nowMs;
      this.hits += 1;
      return existing.value;
    }
    this.misses += 1;
    const value = create();
    this.entries.set(key, {
      key,
      value,
      refCount: 1,
      lastUsedMs: nowMs,
      dispose: dispose as (v: unknown) => void,
    });
    this.evictIfNeeded();
    return value;
  }

  release(key: string, nowMs = Date.now()): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    entry.refCount = Math.max(0, entry.refCount - 1);
    entry.lastUsedMs = nowMs;
    this.evictIfNeeded();
  }

  has(key: string): boolean {
    return this.entries.has(key);
  }

  getRefCount(key: string): number {
    return this.entries.get(key)?.refCount ?? 0;
  }

  get size(): number {
    return this.entries.size;
  }

  getStats(): AssetCacheStats {
    const total = this.hits + this.misses;
    let activeRefs = 0;
    for (const entry of this.entries.values()) {
      activeRefs += entry.refCount;
    }
    return {
      hits: this.hits,
      misses: this.misses,
      hitRate: total === 0 ? 100 : Math.round((this.hits / total) * 100),
      evictions: this.evictions,
      size: this.entries.size,
      activeRefs,
    };
  }

  resetStats(): void {
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  evictIfNeeded(): number {
    if (this.entries.size <= this.maxEntries) return 0;
    const unreferenced: CacheEntry<unknown>[] = [];
    for (const entry of this.entries.values()) {
      if (entry.refCount === 0) unreferenced.push(entry);
    }
    unreferenced.sort((a, b) => a.lastUsedMs - b.lastUsedMs);

    let evicted = 0;
    const excess = this.entries.size - this.maxEntries;
    for (let i = 0; i < Math.min(excess, unreferenced.length); i++) {
      const target = unreferenced[i];
      this.entries.delete(target.key);
      try {
        target.dispose(target.value);
      } catch {
        // Ignore disposal errors
      }
      evicted += 1;
      this.evictions += 1;
    }
    return evicted;
  }

  disposeAll(): void {
    for (const entry of this.entries.values()) {
      try {
        entry.dispose(entry.value);
      } catch {
        // Ignore disposal errors
      }
    }
    this.entries.clear();
  }
}

export const assetCacheManager = new AssetCacheManager(12);
