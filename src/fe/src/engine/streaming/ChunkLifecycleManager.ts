import type { Aabb3D } from "../spatial/spatialTypes";

export type ChunkState =
  | "UNLOADED"
  | "QUEUED"
  | "LOADING"
  | "CPU_READY"
  | "WARMING"
  | "READY"
  | "VISIBLE"
  | "CACHED"
  | "EVICTED";

export interface StreamableChunk {
  id: string;

  label: string;

  aabb: Aabb3D;

  centerX: number;

  centerZ: number;

  assetUrls: string[];

  state: ChunkState;

  priority: number;

  lastTouchedMs: number;

  mountStage: number;

  totalMountStages: number;
}

export interface StreamingMetricsSnapshot {
  activeChunks: number;

  preloadingChunks: number;

  warmingChunks: number;

  visibleChunks: number;

  cachedChunks: number;

  evictedChunks: number;

  pendingAssets: number;

  loadingAssets: number;

  peakLoadingAssets: number;

  failedAssets: number;

  cacheHits: number;

  cacheMisses: number;

  cacheHitRate: number;

  lastWarmupMs: number;

  totalWarmupMs: number;

  frameTimeP95Ms: number;

  frameTimeP99Ms: number;

  frameSpikeCount: number;

  jsHeapMb: number | null;

  predictedX: number;

  predictedZ: number;

  speedMps: number;
}

export const streamingDebugFlags = {
  showGrid: false,
  showPrediction: false,
  showZones: false,
};

export const streamingMetrics: StreamingMetricsSnapshot = {
  activeChunks: 0,
  preloadingChunks: 0,
  warmingChunks: 0,
  visibleChunks: 0,
  cachedChunks: 0,
  evictedChunks: 0,
  pendingAssets: 0,
  loadingAssets: 0,
  peakLoadingAssets: 0,
  failedAssets: 0,
  cacheHits: 0,
  cacheMisses: 0,
  cacheHitRate: 100,
  lastWarmupMs: 0,
  totalWarmupMs: 0,
  frameTimeP95Ms: 0,
  frameTimeP99Ms: 0,
  frameSpikeCount: 0,
  jsHeapMb: null,
  predictedX: 0,
  predictedZ: 0,
  speedMps: 0,
};

const FRAME_RING_SIZE = 120;
const frameRing = new Float32Array(FRAME_RING_SIZE);
const frameSortBuf = new Float32Array(FRAME_RING_SIZE);
let frameRingCursor = 0;
let frameRingCount = 0;

export function recordFrameTiming(deltaMs: number): void {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return;
  frameRing[frameRingCursor] = deltaMs;
  frameRingCursor = (frameRingCursor + 1) % FRAME_RING_SIZE;
  if (frameRingCount < FRAME_RING_SIZE) frameRingCount += 1;
  if (deltaMs > 50) {
    streamingMetrics.frameSpikeCount += 1;
  }
}

export function recomputeFramePercentiles(): void {
  if (frameRingCount === 0) return;
  for (let i = 0; i < frameRingCount; i++) {
    frameSortBuf[i] = frameRing[i];
  }
  const view = frameSortBuf.subarray(0, frameRingCount);
  view.sort();
  const p95Idx = Math.min(
    frameRingCount - 1,
    Math.floor(frameRingCount * 0.95),
  );
  const p99Idx = Math.min(
    frameRingCount - 1,
    Math.floor(frameRingCount * 0.99),
  );
  streamingMetrics.frameTimeP95Ms = Number(view[p95Idx].toFixed(1));
  streamingMetrics.frameTimeP99Ms = Number(view[p99Idx].toFixed(1));

  const perf = performance as Performance & {
    memory?: { usedJSHeapSize: number };
  };
  if (perf.memory) {
    streamingMetrics.jsHeapMb = Number(
      (perf.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1),
    );
  }
}

export class ChunkLifecycleManager {
  private readonly chunks = new Map<string, StreamableChunk>();

  registerChunk(
    id: string,
    label: string,
    aabb: Aabb3D,
    assetUrls: string[],
    totalMountStages = 1,
  ): StreamableChunk {
    const existing = this.chunks.get(id);
    if (existing) return existing;
    const chunk: StreamableChunk = {
      id,
      label,
      aabb,
      centerX: (aabb.minX + aabb.maxX) * 0.5,
      centerZ: (aabb.minZ + aabb.maxZ) * 0.5,
      assetUrls,
      state: "UNLOADED",
      priority: 0,
      lastTouchedMs: 0,
      mountStage: 0,
      totalMountStages,
    };
    this.chunks.set(id, chunk);
    return chunk;
  }

  getChunk(id: string): StreamableChunk | undefined {
    return this.chunks.get(id);
  }

  getAllChunks(): IterableIterator<StreamableChunk> {
    return this.chunks.values();
  }

  transition(id: string, next: ChunkState, nowMs: number): void {
    const chunk = this.chunks.get(id);
    if (!chunk || chunk.state === next) return;
    chunk.state = next;
    chunk.lastTouchedMs = nowMs;
  }

  evictLruCached(maxCached: number, nowMs: number): StreamableChunk[] {
    const cached: StreamableChunk[] = [];
    for (const chunk of this.chunks.values()) {
      if (chunk.state === "CACHED") cached.push(chunk);
    }
    if (cached.length <= maxCached) return [];
    cached.sort((a, b) => a.lastTouchedMs - b.lastTouchedMs);
    const toEvict = cached.slice(0, cached.length - maxCached);
    for (const chunk of toEvict) {
      chunk.state = "EVICTED";
      chunk.mountStage = 0;
      chunk.lastTouchedMs = nowMs;
    }
    return toEvict;
  }

  syncMetrics(): void {
    let active = 0;
    let preloading = 0;
    let warming = 0;
    let visible = 0;
    let cached = 0;
    let evicted = 0;

    for (const c of this.chunks.values()) {
      if (c.state === "QUEUED" || c.state === "LOADING") preloading += 1;
      else if (c.state === "CPU_READY" || c.state === "WARMING") warming += 1;
      else if (c.state === "VISIBLE") {
        visible += 1;
        active += 1;
      } else if (c.state === "READY") {
        active += 1;
      } else if (c.state === "CACHED") cached += 1;
      else if (c.state === "EVICTED") evicted += 1;
    }

    streamingMetrics.activeChunks = active;
    streamingMetrics.preloadingChunks = preloading;
    streamingMetrics.warmingChunks = warming;
    streamingMetrics.visibleChunks = visible;
    streamingMetrics.cachedChunks = cached;
    streamingMetrics.evictedChunks = evicted;
  }

  clear(): void {
    this.chunks.clear();
  }
}

export const chunkLifecycleManager = new ChunkLifecycleManager();
