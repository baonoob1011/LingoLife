import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  Vector3,
  type Group,
  type LineSegments,
} from "three";
import { cells, kit } from "../city";
import { registry } from "../buildings";
import {
  CHURCH_PRECINCT_BOUNDS,
  EUROPEAN_PARK_BOUNDS,
} from "../southExtension";
import { localPlayerRuntime } from "../multiplayerRuntime";
import { usePortal } from "../Portals";
import {
  cellCoord,
  DEFAULT_SPATIAL_CELL_SIZE,
} from "../spatial/WorldSpatialIndex";
import { getStreamingConfig } from "./StreamingConfig";
import {
  chunkLifecycleManager,
  recomputeFramePercentiles,
  recordFrameTiming,
  streamingDebugFlags,
  streamingMetrics,
} from "./ChunkLifecycleManager";
import { assetPriorityQueue } from "./AssetPriorityQueue";
import { frameBudgetScheduler } from "./FrameBudgetScheduler";
import { gpuWarmupManager } from "./GPUWarmupManager";
import { assetCacheManager } from "./AssetCacheManager";
import {
  computePredictedMotion,
  scoreChunkPriority,
} from "./PredictivePreloadSystem";

const _camDir = new Vector3();

const exteriorsByAsset = new Map(
  cells.flatMap((c) =>
    c.lots.map(
      (l) =>
        [
          l.asset,
          registry.find((b) => b.id === l.site)?.exteriorAsset ??
            kit[l.asset]?.url,
        ] as const,
    ),
  ),
);

function registerCityStreamingChunks(): void {
  // 1. Register each city cell as a streamable chunk with its exterior + shop window GLB URLs
  for (const c of cells) {
    const urls = new Set<string>();
    for (const lot of c.lots) {
      const url = exteriorsByAsset.get(lot.asset) ?? kit[lot.asset]?.url;
      if (url) urls.add(url);
    }
    for (const [propKey] of c.props) {
      const propUrl = kit[String(propKey)]?.url;
      if (propUrl) urls.add(propUrl);
    }
    chunkLifecycleManager.registerChunk(
      `city-cell:${c.id}`,
      c.district || c.id,
      {
        minX: c.x - 24,
        minY: 0,
        minZ: c.z - 20,
        maxX: c.x + 24,
        maxY: 18,
        maxZ: c.z + 20,
      },
      [...urls],
      1,
    );
  }

  // 2. Register South District procedural chunks (Cathedral & European Royal Park)
  chunkLifecycleManager.registerChunk(
    "district:cathedral",
    "St. Maple Cathedral",
    {
      minX: CHURCH_PRECINCT_BOUNDS.minX,
      minY: 0,
      minZ: CHURCH_PRECINCT_BOUNDS.minZ,
      maxX: CHURCH_PRECINCT_BOUNDS.maxX,
      maxY: 28,
      maxZ: CHURCH_PRECINCT_BOUNDS.maxZ,
    },
    [],
    4,
  );

  chunkLifecycleManager.registerChunk(
    "district:park",
    "Jardin Royal Park",
    {
      minX: EUROPEAN_PARK_BOUNDS.minX,
      minY: 0,
      minZ: EUROPEAN_PARK_BOUNDS.minZ,
      maxX: EUROPEAN_PARK_BOUNDS.maxX,
      maxY: 18,
      maxZ: EUROPEAN_PARK_BOUNDS.maxZ,
    },
    [],
    2,
  );
}

/**
 * Optional DEV-only 3D visual overlay for Spatial Grid cells, prediction vector,
 * and streaming zone rings. Updates in-place without triggering React re-renders.
 */
function StreamingDebugVisuals({ quality }: { quality: number }) {
  const gridGeo = useMemo(() => {
    const positions: number[] = [];
    const extent = 128;
    const step = DEFAULT_SPATIAL_CELL_SIZE;
    for (let v = -extent; v <= extent; v += step) {
      positions.push(v, 0.25, -extent, v, 0.25, extent);
      positions.push(-extent, 0.25, v, extent, 0.25, v);
    }
    const geo = new BufferGeometry();
    geo.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(positions), 3),
    );
    return geo;
  }, []);

  const predGeo = useMemo(() => {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(new Float32Array(6), 3));
    return geo;
  }, []);

  const gridRef = useRef<LineSegments>(null);
  const predRef = useRef<LineSegments>(null);
  const zonesRef = useRef<Group>(null);

  useEffect(
    () => () => {
      gridGeo.dispose();
      predGeo.dispose();
    },
    [gridGeo, predGeo],
  );

  const cfg = getStreamingConfig(quality);

  useFrame(() => {
    if (gridRef.current) {
      gridRef.current.visible = streamingDebugFlags.showGrid;
    }
    if (predRef.current) {
      predRef.current.visible = streamingDebugFlags.showPrediction;
      if (streamingDebugFlags.showPrediction) {
        const attr = predGeo.attributes.position as BufferAttribute;
        attr.setXYZ(
          0,
          localPlayerRuntime.avatarX,
          0.6,
          localPlayerRuntime.avatarZ,
        );
        attr.setXYZ(
          1,
          streamingMetrics.predictedX,
          0.6,
          streamingMetrics.predictedZ,
        );
        attr.needsUpdate = true;
      }
    }
    if (zonesRef.current) {
      zonesRef.current.visible = streamingDebugFlags.showZones;
      if (streamingDebugFlags.showZones) {
        zonesRef.current.position.set(
          localPlayerRuntime.avatarX,
          0.3,
          localPlayerRuntime.avatarZ,
        );
      }
    }
  });

  if (!import.meta.env.DEV) return null;

  return (
    <group userData={{ mapExclude: true }}>
      <lineSegments
        ref={gridRef}
        geometry={gridGeo}
        visible={false}
        frustumCulled={false}
      >
        <lineBasicMaterial color="#38bdf8" transparent opacity={0.45} />
      </lineSegments>
      <lineSegments
        ref={predRef}
        geometry={predGeo}
        visible={false}
        frustumCulled={false}
      >
        <lineBasicMaterial color="#fbbf24" depthTest={false} />
      </lineSegments>
      <group ref={zonesRef} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry
            args={[cfg.renderDistance - 0.3, cfg.renderDistance, 48]}
          />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.65} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry
            args={[cfg.warmupDistance - 0.3, cfg.warmupDistance, 48]}
          />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.5} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry
            args={[cfg.preloadDistance - 0.3, cfg.preloadDistance, 48]}
          />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.35} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Centralized runtime Predictive World Streaming Manager.
 * Coordinates predictive look-ahead preloading, concurrency-limited asset queue,
 * frame-budgeted CPU tasks, GPU shader warm-up, LRU cache eviction, and telemetry.
 */
export function WorldStreamingManager({
  quality,
  worldReady = true,
  worldEntered = true,
  spawnX,
  spawnZ,
}: {
  quality: number;
  worldReady?: boolean;
  worldEntered?: boolean;
  spawnX: number;
  spawnZ: number;
}) {
  const { gl, scene, camera } = useThree();
  const lastEvalRef = useRef({
    x: Infinity,
    z: Infinity,
    cellX: Infinity,
    cellZ: Infinity,
    camX: 0,
    camZ: -1,
    timeMs: 0,
  });
  const prevPosRef = useRef({
    x: localPlayerRuntime.avatarX,
    z: localPlayerRuntime.avatarZ,
  });
  const prevFrameCamRef = useRef({ x: 0, z: -1 });
  const lastMetricsMsRef = useRef(0);

  useEffect(() => {
    registerCityStreamingChunks();
    const cfg = getStreamingConfig(quality);
    assetPriorityQueue.setMaxConcurrent(cfg.maxConcurrentLoads);
    assetCacheManager.setMaxEntries(cfg.maxCachedChunks);
    return () => {
      for (const chunk of chunkLifecycleManager.getAllChunks()) {
        for (const url of chunk.assetUrls)
          assetPriorityQueue.releaseForChunk(chunk.id, url);
      }
    };
  }, [quality]);

  useEffect(() => () => gpuWarmupManager.dispose(), []);

  useFrame((_, delta) => {
    const dtMs = delta * 1000;
    recordFrameTiming(dtMs);

    const { visit } = usePortal.getState();
    const cfg = getStreamingConfig(quality);
    const nowMs = performance.now();

    camera.getWorldDirection(_camDir);
    const camLen = Math.hypot(_camDir.x, _camDir.z) || 1;
    const camFx = _camDir.x / camLen;
    const camFz = _camDir.z / camLen;
    const frameCamDot =
      camFx * prevFrameCamRef.current.x + camFz * prevFrameCamRef.current.z;
    prevFrameCamRef.current.x = camFx;
    prevFrameCamRef.current.z = camFz;
    const isRotating =
      frameCamDot < 0.9985 || nowMs < localPlayerRuntime.cameraRotatingUntil;
    const isMoving = localPlayerRuntime.moving;
    assetPriorityQueue.setMaxConcurrent(
      !worldEntered
        ? cfg.maxConcurrentLoads
        : isRotating || isMoving
          ? 1
          : Math.min(cfg.maxConcurrentLoads, 2),
    );

    // Behind the opaque loading curtain (`!worldEntered`), drain queued mounts
    // and GPU shader warmups aggressively so every nearby building, grove, and
    // shader finishes BEFORE the player takes control. Once live, throttle to
    // smooth per-frame gameplay budgets and yield during camera turns/walking.
    if (!worldEntered) {
      frameBudgetScheduler.tick(20, 0, 6, { mode: "loading" });
      if (!visit && worldReady) {
        gpuWarmupManager.processOne(gl, scene, camera, 0, false);
      }
    } else {
      frameBudgetScheduler.tick(
        cfg.frameBudgetMs,
        dtMs,
        cfg.maxMountStepsPerFrame,
        {
          mode: isMoving ? "moving" : "idle",
          cameraRotating: isRotating,
        },
      );
      if (!visit && worldReady) {
        const deferWarmup = isRotating || isMoving || dtMs > 18;
        gpuWarmupManager.processOne(gl, scene, camera, dtMs, deferWarmup);
      }
    }

    if (visit) return;

    const px = worldReady ? localPlayerRuntime.avatarX : spawnX;
    const pz = worldReady ? localPlayerRuntime.avatarZ : spawnZ;

    const cx = cellCoord(px, DEFAULT_SPATIAL_CELL_SIZE);
    const cz = cellCoord(pz, DEFAULT_SPATIAL_CELL_SIZE);
    const last = lastEvalRef.current;
    const movedDist = Math.hypot(px - last.x, pz - last.z);
    const camDot = camFx * last.camX + camFz * last.camZ;
    const elapsedSinceEval = nowMs - last.timeMs;
    const dueEval =
      !isRotating &&
      (cx !== last.cellX ||
        cz !== last.cellZ ||
        movedDist >= 4.0 ||
        (camDot < 0.85 && elapsedSinceEval >= 150) ||
        elapsedSinceEval >= 500);

    if (dueEval) {
      const elapsedSec = Math.max(0.05, elapsedSinceEval / 1000);
      const motion = computePredictedMotion(
        px,
        pz,
        prevPosRef.current.x,
        prevPosRef.current.z,
        elapsedSec,
        camFx,
        camFz,
        cfg.predictionSeconds,
      );
      prevPosRef.current.x = px;
      prevPosRef.current.z = pz;
      last.x = px;
      last.z = pz;
      last.cellX = cx;
      last.cellZ = cz;
      last.camX = camFx;
      last.camZ = camFz;
      last.timeMs = nowMs;

      streamingMetrics.predictedX = Number(motion.predictedX.toFixed(1));
      streamingMetrics.predictedZ = Number(motion.predictedZ.toFixed(1));
      streamingMetrics.speedMps = Number(motion.speed.toFixed(2));

      for (const chunk of chunkLifecycleManager.getAllChunks()) {
        const score = scoreChunkPriority(
          chunk.aabb,
          chunk.centerX,
          chunk.centerZ,
          motion,
          cfg,
        );
        chunk.priority = score.priority;

        const shouldLoad = !worldReady
          ? score.distToPlayer <= cfg.hysteresis * 2
          : score.zone === "RENDER" ||
            score.zone === "WARMUP" ||
            (score.zone === "PRELOAD" &&
              motion.speed > 0.15 &&
              score.distToPredicted < score.distToPlayer);
        if (shouldLoad) {
          let allLoaded = true;
          for (let i = 0; i < chunk.assetUrls.length; i++) {
            const url = chunk.assetUrls[i];
            const ready = assetPriorityQueue.requestForChunk(
              chunk.id,
              url,
              "glb",
              score.priority,
            );
            if (!ready) {
              allLoaded = false;
            }
          }
          if (!allLoaded) {
            if (chunk.state === "UNLOADED" || chunk.state === "EVICTED") {
              chunkLifecycleManager.transition(chunk.id, "QUEUED", nowMs);
            } else if (chunk.state === "QUEUED") {
              chunkLifecycleManager.transition(chunk.id, "LOADING", nowMs);
            }
          } else if (score.zone === "RENDER") {
            chunkLifecycleManager.transition(chunk.id, "VISIBLE", nowMs);
          } else if (score.zone === "WARMUP") {
            chunkLifecycleManager.transition(
              chunk.id,
              chunk.state === "READY" || chunk.state === "VISIBLE"
                ? "READY"
                : "WARMING",
              nowMs,
            );
          } else {
            chunkLifecycleManager.transition(chunk.id, "CPU_READY", nowMs);
          }
        } else if (score.zone !== "EVICT") {
          for (let i = 0; i < chunk.assetUrls.length; i++) {
            assetPriorityQueue.releaseForChunk(
              chunk.id,
              chunk.assetUrls[i],
              "glb",
            );
          }
          if (chunk.state === "VISIBLE" || chunk.state === "READY") {
            chunkLifecycleManager.transition(chunk.id, "CACHED", nowMs);
          }
        } else if (score.zone === "EVICT") {
          for (let i = 0; i < chunk.assetUrls.length; i++) {
            assetPriorityQueue.releaseForChunk(
              chunk.id,
              chunk.assetUrls[i],
              "glb",
            );
          }
          if (chunk.state !== "UNLOADED" && chunk.state !== "EVICTED") {
            chunkLifecycleManager.transition(chunk.id, "CACHED", nowMs);
          }
        }
      }

      const evicted = chunkLifecycleManager.evictLruCached(
        cfg.maxCachedChunks,
        nowMs,
      );
      for (let i = 0; i < evicted.length; i++) {
        const urls = evicted[i].assetUrls;
        for (let j = 0; j < urls.length; j++) {
          assetPriorityQueue.releaseForChunk(evicted[i].id, urls[j], "glb");
        }
      }
      assetPriorityQueue.pump();
      chunkLifecycleManager.syncMetrics();
    }

    if (nowMs - lastMetricsMsRef.current >= 350) {
      lastMetricsMsRef.current = nowMs;
      recomputeFramePercentiles();
      assetPriorityQueue.syncMetrics();
      if (typeof window !== "undefined") {
        (
          window as Window & {
            __STREAMING_METRICS__?: typeof streamingMetrics;
          }
        ).__STREAMING_METRICS__ = streamingMetrics;
      }
    }
  });

  return import.meta.env.DEV ? (
    <StreamingDebugVisuals quality={quality} />
  ) : null;
}
