import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useLoader, useThree } from "@react-three/fiber";
import {
  Box3,
  Group,
  LinearSRGBColorSpace,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  type Camera,
  type Texture,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { markPerformance, startPerformanceSpan } from "./performanceMarks";

export type PbrSet = {
  map: Texture;
  normalMap: Texture;
  roughnessMap: Texture;
};

const CAFE_TEXTURE_URLS = [
  "/assets/cafe-real/textures/floor/diff.jpg",
  "/assets/cafe-real/textures/floor/nor.jpg",
  "/assets/cafe-real/textures/floor/rough.jpg",
  "/assets/cafe-real/textures/walnut/diff.jpg",
  "/assets/cafe-real/textures/walnut/nor.jpg",
  "/assets/cafe-real/textures/walnut/rough.jpg",
  "/assets/cafe-real/textures/marble/diff.jpg",
  "/assets/cafe-real/textures/marble/nor.jpg",
  "/assets/cafe-real/textures/marble/rough.jpg",
  "/assets/cafe-real/textures/plaster/diff.jpg",
  "/assets/cafe-real/textures/plaster/nor.jpg",
  "/assets/cafe-real/textures/plaster/rough.jpg",
  "/assets/cafe-real/textures/brick/diff.jpg",
  "/assets/cafe-real/textures/brick/nor.jpg",
  "/assets/cafe-real/textures/brick/rough.jpg",
];

const CORE_CAFE_MODEL_URLS = [
  "/assets/cafe-real/models/wooden_table_02.glb",
  "/assets/cafe-real/models/GreenChair_01.glb",
  "/assets/cafe-real/models/sofa_02.glb",
  "/assets/cafe-real/models/mid_century_lounge_chair.glb",
  "/assets/cafe-real/models/ArmChair_01.glb",
  "/assets/cafe-real/models/coffee_table_round_01.glb",
  "/assets/cafe-real/models/modern_ceiling_lamp_01.glb",
];

const DECOR_CAFE_MODEL_URLS = [
  "/assets/cafe-real/models/croissant.glb",
  "/assets/cafe-real/models/strawberry_chocolate_cake.glb",
  "/assets/cafe-real/models/tea_set_01.glb",
  "/assets/cafe-real/models/ceramic_vase_01.glb",
  "/assets/cafe-real/models/potted_plant_04.glb",
  "/assets/cafe-real/models/metal_jug.glb",
];

const CAFE_MODEL_URLS = [...CORE_CAFE_MODEL_URLS, ...DECOR_CAFE_MODEL_URLS];

const CAFE_HDRI_URL = "/assets/cafe-real/hdri/comfy_cafe_1k.hdr";

export type CafePreloadStatus = "idle" | "loading" | "loaded" | "error";

const PRELOAD_BATCH_SIZE = 3;
const PRELOAD_BATCH_DELAY_MS = 180;

let preloadStatus: CafePreloadStatus = "idle";
let preloadFailedUrls: string[] = [];
const preloadedUrlSet = new Set<string>();
let scheduledTimer: number | undefined;
let scheduledIdle: number | undefined;

export function getCafePreloadState(): {
  status: CafePreloadStatus;
  failedUrls: readonly string[];
} {
  return { status: preloadStatus, failedUrls: preloadFailedUrls };
}

function scheduleNextBatch(fn: () => void): void {
  scheduledTimer = window.setTimeout(() => {
    scheduledTimer = undefined;
    if (typeof window.requestIdleCallback === "function") {
      scheduledIdle = window.requestIdleCallback(
        () => {
          scheduledIdle = undefined;
          fn();
        },
        { timeout: 600 },
      );
    } else {
      fn();
    }
  }, PRELOAD_BATCH_DELAY_MS);
}

function preloadEntry(kind: "tex" | "glb" | "hdr", url: string): void {
  if (preloadedUrlSet.has(url)) return;
  try {
    if (kind === "tex") useLoader.preload(TextureLoader, url);
    else if (kind === "glb") useLoader.preload(GLTFLoader, url);
    else useLoader.preload(RGBELoader, url);
    preloadedUrlSet.add(url);
  } catch {
    if (!preloadFailedUrls.includes(url)) {
      preloadFailedUrls.push(url);
    }
  }
}

/**
 * Preloads cafe assets without starving Maple Street rendering.
 * - Background mode (`urgent = false`): staggers core textures -> core models -> HDRI
 *   in small batches of 3 so decoding never stalls street frames. Decorative props wait
 *   for the final idle batches or cafe entry.
 * - Entry mode (`urgent = true`): immediately queues any remaining unloaded cafe assets
 *   so entering the cafe never stalls on background timers.
 */
export function preloadRealCafeAssets(options?: { urgent?: boolean }): void {
  const urgent = Boolean(options?.urgent);

  if (urgent) {
    markPerformance("cafe-assets-urgent-preload");
    if (scheduledTimer !== undefined) {
      window.clearTimeout(scheduledTimer);
      scheduledTimer = undefined;
    }
    if (scheduledIdle !== undefined) {
      window.cancelIdleCallback(scheduledIdle);
      scheduledIdle = undefined;
    }
    useLoader.preload(TextureLoader, CAFE_TEXTURE_URLS);
    useLoader.preload(GLTFLoader, CAFE_MODEL_URLS);
    useLoader.preload(RGBELoader, CAFE_HDRI_URL);
    if (preloadStatus !== "loaded") {
      preloadStatus = "loading";
    }
    return;
  }

  if (preloadStatus === "loading" || preloadStatus === "loaded") return;

  markPerformance("cafe-assets-background-preload");
  preloadStatus = "loading";
  preloadFailedUrls = [];

  const queue: Array<{ kind: "tex" | "glb" | "hdr"; url: string }> = [
    ...CAFE_TEXTURE_URLS.map((url) => ({ kind: "tex" as const, url })),
    ...CORE_CAFE_MODEL_URLS.map((url) => ({ kind: "glb" as const, url })),
    { kind: "hdr" as const, url: CAFE_HDRI_URL },
    ...DECOR_CAFE_MODEL_URLS.map((url) => ({ kind: "glb" as const, url })),
  ].filter((item) => !preloadedUrlSet.has(item.url));

  if (queue.length === 0) {
    preloadStatus = "loaded";
    return;
  }

  let cursor = 0;
  const runBatch = () => {
    const slice = queue.slice(cursor, cursor + PRELOAD_BATCH_SIZE);
    cursor += slice.length;
    if (slice.length === 0) {
      preloadStatus = preloadFailedUrls.length > 0 ? "error" : "loaded";
      return;
    }
    for (const item of slice) {
      preloadEntry(item.kind, item.url);
    }
    if (cursor >= queue.length) {
      preloadStatus = preloadFailedUrls.length > 0 ? "error" : "loaded";
    } else {
      scheduleNextBatch(runBatch);
    }
  };

  scheduleNextBatch(runBatch);
}

function setupPbr(
  diff: Texture,
  nor: Texture,
  rough: Texture,
  repeatX: number,
  repeatY: number,
): PbrSet {
  diff.colorSpace = SRGBColorSpace;
  nor.colorSpace = LinearSRGBColorSpace;
  rough.colorSpace = LinearSRGBColorSpace;
  for (const t of [diff, nor, rough]) {
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 4;
    t.needsUpdate = true;
  }
  return { map: diff, normalMap: nor, roughnessMap: rough };
}

function centerPartOnGround(source: Group, nodeName: string): Group | null {
  const found = source.getObjectByName(nodeName);
  if (!found) return null;
  const clone = found.clone(true);
  clone.position.set(0, 0, 0);
  clone.updateMatrixWorld(true);
  const box = new Box3().setFromObject(clone);
  const center = new Vector3();
  box.getCenter(center);
  clone.position.set(-center.x, -box.min.y, -center.z);
  const wrapper = new Group();
  wrapper.add(clone);
  return wrapper;
}

function buildCupOnSaucer(teaSet: Group): Group {
  const group = new Group();
  const saucer = centerPartOnGround(teaSet, "tea_set_01_saucer_circular_03");
  const cup = centerPartOnGround(teaSet, "tea_set_01_cup_small_01");
  if (saucer) group.add(saucer);
  if (cup) {
    cup.position.y = 0.014;
    group.add(cup);
  }
  return group;
}

function buildTeapot(teaSet: Group): Group {
  const group = new Group();
  const pot = teaSet.getObjectByName("tea_set_01_teapot_01");
  const lid = teaSet.getObjectByName("tea_set_01_teapot_01_lid");
  if (!pot) return group;
  const sub = new Group();
  sub.add(pot.clone(true));
  if (lid) sub.add(lid.clone(true));
  sub.updateMatrixWorld(true);
  const box = new Box3().setFromObject(sub);
  const center = new Vector3();
  box.getCenter(center);
  sub.position.set(-center.x, -box.min.y, -center.z);
  group.add(sub);
  return group;
}

function cleanPlant(plantScene: Group): Group {
  const copy = plantScene.clone(true);
  const ground = copy.getObjectByName("potted_plant_04_ground");
  if (ground) ground.visible = false;
  return copy;
}

export function useRealCafeTextures() {
  const all = useLoader(TextureLoader, CAFE_TEXTURE_URLS);

  return useMemo(() => {
    const [
      floorD,
      floorN,
      floorR,
      walnutD,
      walnutN,
      walnutR,
      marbleD,
      marbleN,
      marbleR,
      plasterD,
      plasterN,
      plasterR,
      brickD,
      brickN,
      brickR,
    ] = all;
    return {
      floor: setupPbr(floorD, floorN, floorR, 4, 4),
      walnut: setupPbr(walnutD, walnutN, walnutR, 2, 2),
      marble: setupPbr(marbleD, marbleN, marbleR, 2, 1),
      plaster: setupPbr(plasterD, plasterN, plasterR, 3, 2),
      brick: setupPbr(brickD, brickN, brickR, 3, 2),
    };
  }, [all]);
}

export function useRealCafeModels() {
  const all = useLoader(GLTFLoader, CAFE_MODEL_URLS);

  return useMemo(() => {
    const [
      table,
      chair,
      sofa,
      loungeChair,
      armChair,
      roundTable,
      lamp,
      croissant,
      cake,
      teaSet,
      vase,
      plant,
      jug,
    ] = all;
    return {
      table: table.scene,
      chair: chair.scene,
      sofa: sofa.scene,
      loungeChair: loungeChair.scene,
      armChair: armChair.scene,
      roundTable: roundTable.scene,
      lamp: lamp.scene,
      croissant: croissant.scene,
      cake: cake.scene,
      cupOnSaucer: buildCupOnSaucer(teaSet.scene),
      teapot: buildTeapot(teaSet.scene),
      vase: vase.scene,
      plant: cleanPlant(plant.scene),
      jug: jug.scene,
    };
  }, [all]);
}

const pmremCache = new WeakMap<WebGLRenderer, WebGLRenderTarget>();
const cafeShadersReady = new WeakSet<WebGLRenderer>();
const cafeShaderWarmups = new WeakMap<WebGLRenderer, Promise<boolean>>();

function ensureCafePmrem(
  gl: WebGLRenderer,
  hdrTex: Texture,
): WebGLRenderTarget {
  const cached = pmremCache.get(gl);
  if (cached) return cached;

  const endSpan = startPerformanceSpan("cafe-pmrem-convert");
  try {
    const pmrem = new PMREMGenerator(gl);
    const envTarget = pmrem.fromEquirectangular(hdrTex);
    pmrem.dispose();
    pmremCache.set(gl, envTarget);
    return envTarget;
  } finally {
    endSpan();
  }
}

function compileCafeShaders(
  gl: WebGLRenderer,
  camera: Camera,
  cafeRoot: Group,
  envTarget: WebGLRenderTarget,
  intensity: number,
): Promise<boolean> {
  if (cafeShadersReady.has(gl)) return Promise.resolve(true);
  const existingWarmup = cafeShaderWarmups.get(gl);
  if (existingWarmup) return existingWarmup;

  const compileScene = new Scene();
  compileScene.environment = envTarget.texture;
  compileScene.environmentIntensity = intensity;
  compileScene.add(cafeRoot.clone(true));
  let warmup: Promise<unknown>;
  try {
    warmup = gl.compileAsync(compileScene, camera);
  } catch {
    return Promise.resolve(false);
  }

  const result = warmup
    .then(() => {
      cafeShadersReady.add(gl);
      return true;
    })
    .catch(() => false)
    .finally(() => cafeShaderWarmups.delete(gl));
  cafeShaderWarmups.set(gl, result);
  return result;
}

export function CafeHdriEnvironment({
  intensity,
  rootRef,
}: {
  intensity: number;
  rootRef: RefObject<Group | null>;
}) {
  const { camera, gl, scene } = useThree();
  const hdrTex = useLoader(RGBELoader, CAFE_HDRI_URL);
  const intensityRef = useRef(intensity);

  useEffect(() => {
    intensityRef.current = intensity;
    const envTarget = pmremCache.get(gl);
    if (envTarget && scene.environment === envTarget.texture)
      scene.environmentIntensity = intensity;
  }, [gl, intensity, scene]);

  useEffect(() => {
    let active = true;
    const envTarget = ensureCafePmrem(gl, hdrTex);

    const prevEnv = scene.environment;
    const prevIntensity = scene.environmentIntensity;
    const installEnvironment = () => {
      scene.environment = envTarget.texture;
      scene.environmentIntensity = intensityRef.current;
      markPerformance("cafe-hdri-installed");
    };

    if (cafeShadersReady.has(gl)) {
      installEnvironment();
      return () => {
        active = false;
        if (scene.environment !== envTarget.texture) return;
        scene.environment = prevEnv;
        scene.environmentIntensity = prevIntensity;
      };
    }

    const cafeRoot = rootRef.current;
    if (!cafeRoot) {
      installEnvironment();
      return () => {
        active = false;
        if (scene.environment !== envTarget.texture) return;
        scene.environment = prevEnv;
        scene.environmentIntensity = prevIntensity;
      };
    }

    const endWarmup = startPerformanceSpan("cafe-hdri-shader-warmup");
    void compileCafeShaders(
      gl,
      camera,
      cafeRoot,
      envTarget,
      intensityRef.current,
    )
      .then((ready) => {
        if (active && ready) installEnvironment();
        if (!ready) markPerformance("cafe-hdri-warmup-failed");
      })
      .finally(endWarmup);

    return () => {
      active = false;
      if (scene.environment !== envTarget.texture) return;
      scene.environment = prevEnv;
      scene.environmentIntensity = prevIntensity;
    };
  }, [camera, gl, hdrTex, rootRef, scene]);

  return null;
}

/** Build the expensive PMREM while the interior loading transition is active. */
export function CafeHdriPrewarm() {
  const { gl } = useThree();
  const hdrTex = useLoader(RGBELoader, CAFE_HDRI_URL);

  useEffect(() => {
    ensureCafePmrem(gl, hdrTex);
    markPerformance("cafe-pmrem-prewarmed");
  }, [gl, hdrTex]);

  return null;
}

export function ModelClone({
  source,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = [1, 1, 1],
  castShadow = false,
}: {
  source: Group;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number] | number;
  castShadow?: boolean;
}) {
  const cloned = useMemo(() => {
    const copy = source.clone(true);
    copy.traverse((obj) => {
      if ("isMesh" in obj && obj.isMesh) {
        obj.castShadow = castShadow;
        obj.receiveShadow = true;
      }
    });
    return copy;
  }, [source, castShadow]);

  return (
    <primitive
      object={cloned}
      position={position}
      rotation={rotation}
      scale={scale}
      dispose={null}
    />
  );
}
