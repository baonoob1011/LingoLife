import {
  Mesh,
  WebGLRenderTarget,
  type Camera,
  type Material,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from "three";
import { streamingMetrics } from "./ChunkLifecycleManager";

interface WarmupJob {
  id: string;

  meshes: Mesh[];

  cursor: number;

  priority: number;

  onComplete?: () => void;
}

const MAX_MATERIALS_PER_FRAME = 2;
const HEAVY_FRAME_THRESHOLD_MS = 26;

/**
 * Controlled, material-deduplicated GPU shader warm-up manager.
 * - Extracts only representative meshes with unseen `material.uuid` so shared
 *   materials are never compiled repeatedly across hundreds of identical meshes.
 * - Slices compilation to at most `MAX_MATERIALS_PER_FRAME` unseen materials per
 *   frame, preventing multi-second main-thread freezes when large districts mount.
 * - Yields automatically when the camera is actively rotating or the previous
 *   frame exceeded `HEAVY_FRAME_THRESHOLD_MS`.
 * - Enforces concurrency = 1 and restores full renderer state on fallback.
 */
export class GPUWarmupManager {
  private readonly pending = new Map<string, WarmupJob>();

  private readonly warmedIds = new Set<string>();

  private readonly warmedMaterialUuids = new Set<string>();

  private inFlight = false;

  private scratchTarget: WebGLRenderTarget | null = null;

  enqueue(
    id: string,
    object: Object3D,
    onComplete?: () => void,
    priority = 0,
  ): void {
    if (this.warmedIds.has(id)) {
      onComplete?.();
      return;
    }
    const existing = this.pending.get(id);
    if (existing) {
      if (priority > existing.priority) existing.priority = priority;
      return;
    }

    // Collect only 1 representative mesh per unseen material UUID to avoid
    // compiling hundreds of meshes that share the same shader program.
    const seenInJob = new Set<string>();
    const representativeMeshes: Mesh[] = [];
    object.traverse((child) => {
      if (!(child as Mesh).isMesh) return;
      const mesh = child as Mesh;
      const mats: Material[] = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      let hasUnseen = false;
      for (let i = 0; i < mats.length; i++) {
        const mat = mats[i];
        if (
          mat &&
          !this.warmedMaterialUuids.has(mat.uuid) &&
          !seenInJob.has(mat.uuid)
        ) {
          seenInJob.add(mat.uuid);
          hasUnseen = true;
        }
      }
      if (hasUnseen) {
        representativeMeshes.push(mesh);
      }
    });

    if (representativeMeshes.length === 0) {
      this.warmedIds.add(id);
      onComplete?.();
      return;
    }

    this.pending.set(id, {
      id,
      meshes: representativeMeshes,
      cursor: 0,
      priority,
      onComplete,
    });
  }

  isWarmed(id: string): boolean {
    return this.warmedIds.has(id);
  }

  get pendingJobCount(): number {
    return this.pending.size;
  }

  /**
   * Runs at most 1 small slice (<= MAX_MATERIALS_PER_FRAME representative meshes)
   * per frame. Yields during active camera rotation or heavy frames so user
   * camera movement never stalls on shader compilation.
   */
  processOne(
    gl: WebGLRenderer,
    scene: Scene,
    camera: Camera,
    lastFrameMs = 16.67,
    isRotating = false,
  ): boolean {
    if (this.inFlight || this.pending.size === 0) return false;
    if (isRotating || lastFrameMs > HEAVY_FRAME_THRESHOLD_MS) return false;

    // Pick highest-priority pending warmup job
    let job: WarmupJob | null = null;
    for (const candidate of this.pending.values()) {
      if (!job || candidate.priority > job.priority) {
        job = candidate;
      }
    }
    if (!job) return false;

    // Pick up to MAX_MATERIALS_PER_FRAME meshes whose materials are still unseen
    const batch: Mesh[] = [];
    while (
      job.cursor < job.meshes.length &&
      batch.length < MAX_MATERIALS_PER_FRAME
    ) {
      const mesh = job.meshes[job.cursor++];
      const mats: Material[] = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      let needed = false;
      for (let i = 0; i < mats.length; i++) {
        if (mats[i] && !this.warmedMaterialUuids.has(mats[i].uuid)) {
          needed = true;
          this.warmedMaterialUuids.add(mats[i].uuid);
        }
      }
      if (needed) {
        batch.push(mesh);
      }
    }

    const jobDone = job.cursor >= job.meshes.length;
    if (jobDone) {
      this.pending.delete(job.id);
    }

    if (batch.length === 0) {
      if (jobDone) {
        this.warmedIds.add(job.id);
        job.onComplete?.();
      }
      return false;
    }

    this.inFlight = true;
    const startMs = performance.now();
    const activeJob = job;

    const finish = () => {
      const elapsed = performance.now() - startMs;
      streamingMetrics.lastWarmupMs = Number(elapsed.toFixed(2));
      streamingMetrics.totalWarmupMs = Number(
        (streamingMetrics.totalWarmupMs + elapsed).toFixed(2),
      );
      this.inFlight = false;
      if (jobDone) {
        this.warmedIds.add(activeJob.id);
        activeJob.onComplete?.();
      }
    };

    const rendererWithAsync = gl as WebGLRenderer & {
      compileAsync?: (
        obj: Object3D,
        cam: Camera,
        targetScene?: Scene | null,
      ) => Promise<Object3D>;
    };

    // Compile only the small batch of representative meshes (never the whole city)
    if (typeof rendererWithAsync.compileAsync === "function") {
      let chain: Promise<unknown> = Promise.resolve();
      for (let i = 0; i < batch.length; i++) {
        const target = batch[i];
        chain = chain.then(() =>
          rendererWithAsync.compileAsync!(target, camera, scene),
        );
      }
      chain.then(finish).catch(finish);
      return true;
    }

    // Fallback: compile synchronously into a tiny 1x1 offscreen render target
    const prevTarget = gl.getRenderTarget();
    const prevAutoClear = gl.autoClear;
    try {
      if (!this.scratchTarget) {
        this.scratchTarget = new WebGLRenderTarget(1, 1);
      }
      gl.autoClear = false;
      gl.setRenderTarget(this.scratchTarget);
      for (let i = 0; i < batch.length; i++) {
        gl.compile(batch[i], camera, scene);
      }
    } catch {
      // Ignore WebGL context loss or unsupported warm-up errors
    } finally {
      gl.setRenderTarget(prevTarget);
      gl.autoClear = prevAutoClear;
      finish();
    }
    return true;
  }

  dispose(): void {
    this.pending.clear();
    this.warmedIds.clear();
    this.warmedMaterialUuids.clear();
    this.scratchTarget?.dispose();
    this.scratchTarget = null;
    this.inFlight = false;
  }
}

export const gpuWarmupManager = new GPUWarmupManager();
