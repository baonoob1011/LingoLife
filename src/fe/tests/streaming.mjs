import test from "node:test";
import assert from "node:assert/strict";
import { build } from "vite";

async function loadTsModule(entry) {
  const [{ output }] = await build({
    logLevel: "silent",
    build: {
      write: false,
      lib: { entry, formats: ["es"] },
    },
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(output[0].code).toString("base64")
  );
}

const { getStreamingConfig } = await loadTsModule(
  "src/engine/streaming/StreamingConfig.ts",
);
const { computePredictedMotion, scoreChunkPriority } = await loadTsModule(
  "src/engine/streaming/PredictivePreloadSystem.ts",
);
const { ChunkLifecycleManager } = await loadTsModule(
  "src/engine/streaming/ChunkLifecycleManager.ts",
);
const { FrameBudgetScheduler } = await loadTsModule(
  "src/engine/streaming/FrameBudgetScheduler.ts",
);
const { AssetCacheManager } = await loadTsModule(
  "src/engine/streaming/AssetCacheManager.ts",
);
const { AssetPriorityQueue } = await loadTsModule(
  "src/engine/streaming/AssetPriorityQueue.ts",
);
const { GPUWarmupManager } = await loadTsModule(
  "src/engine/streaming/GPUWarmupManager.ts",
);

test("PredictivePreloadSystem prioritizes player chunk > predicted chunk > velocity dir > camera dir > behind", () => {
  const cfg = getStreamingConfig(1); // Medium

  // Player moving South (+Z) at 5 m/s, looking South (+Z)
  const motion = computePredictedMotion(0, 0, 0, -5, 1.0, 0, 1, 3.0);
  assert.ok(motion.speed > 4.9 && motion.speed < 5.1);
  assert.ok(Math.abs(motion.predictedZ - 15) < 0.01);

  const playerChunk = scoreChunkPriority(
    { minX: -16, minY: 0, minZ: -16, maxX: 16, maxY: 10, maxZ: 16 },
    0,
    0,
    motion,
    cfg,
  );
  const predictedChunk = scoreChunkPriority(
    { minX: -16, minY: 0, minZ: 10, maxX: 16, maxY: 10, maxZ: 25 },
    0,
    17.5,
    motion,
    cfg,
  );
  const aheadChunk = scoreChunkPriority(
    { minX: -16, minY: 0, minZ: 45, maxX: 16, maxY: 10, maxZ: 75 },
    0,
    60,
    motion,
    cfg,
  );
  const behindChunk = scoreChunkPriority(
    { minX: -16, minY: 0, minZ: -75, maxX: 16, maxY: 10, maxZ: -45 },
    0,
    -60,
    motion,
    cfg,
  );

  assert.ok(playerChunk.priority > predictedChunk.priority);
  assert.ok(predictedChunk.priority > aheadChunk.priority);
  assert.ok(aheadChunk.priority > behindChunk.priority);
  assert.equal(playerChunk.zone, "RENDER");

  // Standing still: look-ahead biases toward camera forward (+X)
  const stillMotion = computePredictedMotion(0, 0, 0, 0, 0.5, 1, 0, 3.0);
  assert.equal(stillMotion.speed, 0);
  assert.ok(stillMotion.predictedX > 0);
});

test("ChunkLifecycleManager handles 9-state pipeline transitions and LRU eviction", () => {
  const mgr = new ChunkLifecycleManager();
  mgr.registerChunk(
    "chunk-a",
    "Chunk A",
    { minX: 0, minY: 0, minZ: 0, maxX: 32, maxY: 10, maxZ: 32 },
    ["/assets/a.glb"],
    3,
  );
  mgr.registerChunk(
    "chunk-b",
    "Chunk B",
    { minX: 64, minY: 0, minZ: 0, maxX: 96, maxY: 10, maxZ: 32 },
    ["/assets/b.glb"],
    2,
  );

  const states = [
    "QUEUED",
    "LOADING",
    "CPU_READY",
    "WARMING",
    "READY",
    "VISIBLE",
    "CACHED",
  ];
  for (let i = 0; i < states.length; i++) {
    mgr.transition("chunk-a", states[i], 1000 + i * 10);
    assert.equal(mgr.getChunk("chunk-a").state, states[i]);
  }

  mgr.transition("chunk-b", "CACHED", 2000);
  // Keep max 1 cached chunk -> chunk-a (older) must be evicted first
  const evicted = mgr.evictLruCached(1, 3000);
  assert.deepEqual(
    evicted.map((c) => c.id),
    ["chunk-a"],
  );
  assert.equal(mgr.getChunk("chunk-a").state, "EVICTED");
  assert.equal(mgr.getChunk("chunk-b").state, "CACHED");
});

test("FrameBudgetScheduler executes highest priority first and throttles under heavy frame time", () => {
  const scheduler = new FrameBudgetScheduler();
  const order = [];
  scheduler.enqueue("low", 10, () => order.push("low"));
  scheduler.enqueue("high", 100, () => order.push("high"));
  scheduler.enqueue("mid", 50, () => order.push("mid"));
  // Deduplication bumps priority
  scheduler.enqueue("low", 200, () => order.push("low-dup"));

  const ran = scheduler.tick(5.0, 16.0, 2);
  assert.equal(ran, 2);
  assert.deepEqual(order, ["low", "high"]);
  assert.equal(scheduler.size, 1);

  scheduler.cancel("mid");
  assert.equal(scheduler.size, 0);
});

test("AssetCacheManager protects referenced assets and evicts LRU unreferenced entries", () => {
  const cache = new AssetCacheManager(2);
  const disposed = [];
  let created = 0;

  const make = (label) => () => {
    created += 1;
    return { label };
  };
  const drop = (v) => disposed.push(v.label);

  const a1 = cache.acquire("a", make("A"), drop, 100);
  const a2 = cache.acquire("a", make("A"), drop, 110);
  assert.strictEqual(a1, a2);
  assert.equal(created, 1);
  assert.equal(cache.getRefCount("a"), 2);

  cache.acquire("b", make("B"), drop, 200);
  // Release b so refCount === 0, keep a referenced (refCount === 1)
  cache.release("a", 210);
  cache.release("b", 220);
  assert.equal(cache.getRefCount("a"), 1);
  assert.equal(cache.getRefCount("b"), 0);

  // Acquiring c exceeds maxEntries (2) -> must evict unreferenced "b", NOT referenced "a"
  cache.acquire("c", make("C"), drop, 300);
  assert.deepEqual(disposed, ["B"]);
  assert.equal(cache.has("a"), true);
  assert.equal(cache.has("b"), false);
  assert.equal(cache.has("c"), true);

  // Verify hit/miss/eviction counters
  const stats = cache.getStats();
  assert.equal(stats.hits, 1);
  assert.equal(stats.misses, 3);
  assert.equal(stats.evictions, 1);
  assert.equal(stats.hitRate, 25);
});

test("AssetPriorityQueue tracks shared chunk assets, re-entry hits, refcounts, and safe eviction", async () => {
  const queue = new AssetPriorityQueue({
    load: async () => ({ scenes: [] }),
    dispose: () => {},
  });
  queue.setMaxConcurrent(3);
  queue.setMaxCachedUrls(16);

  const sharedUrl = "/assets/3d/previews/cafe-exterior.glb";
  const uniqueUrl = "/assets/3d/previews/bakery-exterior.glb";

  // 1. Load same asset multiple times: first request is miss, pump loads it
  const firstReady = queue.requestForChunk("chunk-1", sharedUrl, "glb", 100, 1000);
  assert.equal(firstReady, false);
  assert.equal(queue.getCacheStats().queueMisses, 1);
  assert.equal(queue.getCacheStats().queueHits, 0);

  // Re-evaluating same chunk while holding ref must NOT double-count hit/miss
  queue.requestForChunk("chunk-1", sharedUrl, "glb", 100, 1050);
  assert.equal(queue.getCacheStats().queueMisses, 1);
  assert.equal(queue.getCacheStats().queueHits, 0);

  queue.pump();
  await new Promise(setImmediate);
  assert.equal(queue.isLoaded(sharedUrl), true);

  // 2. Two chunks sharing an asset: second chunk gets genuine HIT and refCount becomes 2
  const sharedHit = queue.requestForChunk("chunk-2", sharedUrl, "glb", 90, 1100);
  assert.equal(sharedHit, true);
  assert.equal(queue.getRefCount(sharedUrl), 2);
  assert.equal(queue.getCacheStats().queueHits, 1);
  assert.equal(queue.getCacheStats().queueMisses, 1);

  // 3. Releasing chunk-1 must NOT drop or evict sharedUrl while chunk-2 still owns it
  queue.releaseForChunk("chunk-1", sharedUrl, "glb", 1200);
  assert.equal(queue.getRefCount(sharedUrl), 1);
  assert.equal(queue.isLoaded(sharedUrl), true);

  // 4. Returning to chunk-1 hits cached sharedUrl again
  const returnHit = queue.requestForChunk("chunk-1", sharedUrl, "glb", 100, 1300);
  assert.equal(returnHit, true);
  assert.equal(queue.getRefCount(sharedUrl), 2);
  assert.equal(queue.getCacheStats().queueHits, 2);

  // 5. Direct repeated enqueue of loaded asset increments hit counter
  queue.enqueue(sharedUrl, "glb", 50);
  assert.equal(queue.getCacheStats().queueHits, 3);

  // 6. Unreferenced pending asset is cancelled on release, while referenced stays protected
  queue.requestForChunk("chunk-1", uniqueUrl, "glb", 80, 1400);
  assert.equal(queue.pendingCount, 1);
  queue.releaseForChunk("chunk-1", uniqueUrl, "glb", 1500);
  assert.equal(queue.pendingCount, 0);
});

test("asset jobs respect concurrency, priority and deduplication until completion", async () => {
  const started = [];
  const finish = new Map();
  let active = 0;
  let peak = 0;
  const queue = new AssetPriorityQueue({
    load: (_kind, url) => new Promise((resolve) => {
      started.push(url);
      peak = Math.max(peak, ++active);
      finish.set(url, () => {
        active--;
        resolve({ scenes: [] });
      });
    }),
    dispose: () => {},
  });
  queue.setMaxConcurrent(2);
  for (const [url, priority] of [["low", 1], ["high", 3], ["mid", 2]]) {
    queue.requestForChunk(url, url, "glb", priority);
  }
  queue.requestForChunk("other", "high", "glb", 4);
  queue.pump();
  await new Promise(setImmediate);
  assert.deepEqual(started, ["high", "mid"]);
  assert.equal(queue.loadingCount, 2);
  finish.get("high")();
  await new Promise(setImmediate);
  assert.deepEqual(started, ["high", "mid", "low"]);
  finish.get("mid")();
  finish.get("low")();
  await new Promise(setImmediate);
  assert.equal(peak, 2);
  assert.equal(queue.loadingCount, 0);
  assert.equal(queue.getCacheStats().peakLoading, 2);
  queue.clear();
});

test("failed jobs retry and do not block subsequent jobs", async () => {
  let attempts = 0;
  const queue = new AssetPriorityQueue({
    load: async (_kind, url) => {
      if (url === "bad") {
        attempts++;
        throw new Error("failed");
      }
      return { scenes: [] };
    },
    dispose: () => {},
    retryDelayMs: 1,
  });
  queue.setMaxConcurrent(1);
  queue.requestForChunk("a", "bad", "glb", 2);
  queue.requestForChunk("b", "good", "glb", 1);
  queue.pump();
  const deadline = Date.now() + 2000;
  while ((queue.loadingCount || queue.pendingCount) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.equal(attempts, 3);
  assert.equal(queue.isLoaded("good"), true);
  assert.equal(queue.loadingCount, 0);
  queue.clear();
});

test("releasing one owner keeps a shared job; releasing the last aborts it", async () => {
  let signal;
  const queue = new AssetPriorityQueue({
    load: (_kind, _url, currentSignal) => new Promise((_resolve, reject) => {
      signal = currentSignal;
      currentSignal.addEventListener("abort", () => reject(currentSignal.reason), { once: true });
    }),
    dispose: () => {},
  });
  queue.requestForChunk("a", "shared", "glb", 1);
  queue.requestForChunk("b", "shared", "glb", 1);
  queue.pump();
  await new Promise(setImmediate);
  queue.releaseForChunk("a", "shared");
  assert.equal(signal.aborted, false);
  queue.releaseForChunk("b", "shared");
  assert.equal(signal.aborted, true);
  await new Promise(setImmediate);
  assert.equal(queue.loadingCount, 0);
  assert.equal(queue.pendingCount, 0);
});

test("timed out jobs retry without exceeding the slot limit", async () => {
  let attempts = 0;
  const queue = new AssetPriorityQueue({
    load: (_kind, _url, signal) => new Promise((_resolve, reject) => {
      attempts++;
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }),
    dispose: () => {},
    timeoutMs: 5,
    retryDelayMs: 1,
  });
  queue.setMaxConcurrent(1);
  queue.requestForChunk("a", "timeout", "glb", 1);
  queue.pump();
  const deadline = Date.now() + 2000;
  while ((queue.loadingCount || queue.pendingCount) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.equal(attempts, 3);
  assert.equal(queue.getCacheStats().peakLoading, 1);
  assert.equal(queue.loadingCount, 0);
  queue.clear();
});

test("a non-cancellable load cannot hold the queue forever and late results are disposed", async () => {
  let finish;
  let disposed = 0;
  const queue = new AssetPriorityQueue({
    load: (_kind, url) => url === "stalled"
      ? new Promise((resolve) => { finish = resolve; })
      : Promise.resolve({ scenes: [] }),
    dispose: () => { disposed++; },
    timeoutMs: 10,
    retryDelayMs: 1000,
  });
  queue.setMaxConcurrent(1);
  queue.requestForChunk("a", "stalled", "glb", 2);
  queue.requestForChunk("b", "next", "glb", 1);
  queue.pump();
  const deadline = Date.now() + 2000;
  while (!queue.isLoaded("next") && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.equal(queue.isLoaded("next"), true);
  finish({ scenes: [] });
  await new Promise(setImmediate);
  assert.equal(disposed, 1);
  assert.equal(queue.isLoaded("stalled"), false);
  queue.clear();
});

test("pending priorities fall when a nearby owner leaves", async () => {
  const started = [];
  const queue = new AssetPriorityQueue({
    load: async (_kind, url) => {
      started.push(url);
      return { scenes: [] };
    },
    dispose: () => {},
  });
  queue.setMaxConcurrent(1);
  queue.requestForChunk("near", "shared", "glb", 100);
  queue.requestForChunk("far", "shared", "glb", 1);
  queue.requestForChunk("other", "other", "glb", 50);
  queue.releaseForChunk("near", "shared");
  queue.pump();
  await new Promise(setImmediate);
  assert.deepEqual(started, ["other", "shared"]);
  queue.clear();
});

test("GPUWarmupManager deduplicates materials, slices per frame, and yields during rotation", async () => {
  const { BoxGeometry, Group, Mesh, MeshBasicMaterial } = await import("three");
  const mgr = new GPUWarmupManager();
  const geo = new BoxGeometry(1, 1, 1);
  const matA = new MeshBasicMaterial({ color: 0xff0000 });
  const matB = new MeshBasicMaterial({ color: 0x00ff00 });
  const matC = new MeshBasicMaterial({ color: 0x0000ff });

  const group = new Group();
  // 10 meshes sharing matA, 5 sharing matB, 1 with matC => only 3 unique materials
  for (let i = 0; i < 10; i++) group.add(new Mesh(geo, matA));
  for (let i = 0; i < 5; i++) group.add(new Mesh(geo, matB));
  group.add(new Mesh(geo, matC));

  let compiledCount = 0;
  let completed = false;
  const fakeRenderer = {
    compileAsync: async () => {
      compiledCount += 1;
      return group;
    },
  };

  mgr.enqueue("test-district", group, () => {
    completed = true;
  });

  // Yields while rotating or during heavy frame (>26ms)
  assert.equal(mgr.processOne(fakeRenderer, group, {}, 16, true), false);
  assert.equal(mgr.processOne(fakeRenderer, group, {}, 40, false), false);
  assert.equal(compiledCount, 0);

  // Frame 1: compiles at most 2 unseen materials (not all 16 meshes!)
  assert.equal(mgr.processOne(fakeRenderer, group, {}, 16, false), true);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(compiledCount, 2);
  assert.equal(completed, false);

  // Frame 2: compiles remaining 1 unseen material and marks job complete
  assert.equal(mgr.processOne(fakeRenderer, group, {}, 16, false), true);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(compiledCount, 3);
  assert.equal(completed, true);
  assert.equal(mgr.isWarmed("test-district"), true);

  mgr.dispose();
  geo.dispose();
  matA.dispose();
  matB.dispose();
  matC.dispose();
});
