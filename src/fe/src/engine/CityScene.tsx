import { usePortal } from "./Portals";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { registry } from "./buildings";
import { ShopWindow } from "./ShopWindow";
import { Entrances } from "./Entrances";
import {
  memo,
  Suspense,
  useLayoutEffect,
  useCallback,
  useSyncExternalStore,
  useMemo,
  useRef,
  useEffect,
  type ComponentProps,
} from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import {
  DoubleSide,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
  SkinnedMesh,
  type BufferGeometry,
  type Material,
} from "three";
import { collisionQueryStats } from "./worldColliders";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useDayCycleStore } from "./dayCycle";
import { cells, kit, sites } from "./city";
import { fleet } from "./traffic";
import { TAXI_BRAND } from "./taxiBrand";
import { HOTEL_BRAND } from "./hotelBrand";
import { MIXUE_BRAND } from "./mixueBrand";
import { PHOTOISM_BRAND } from "./photoismBrand";
import { POLICE_STATION_BRAND } from "./policeStationBrand";
import { TGDD_BRAND } from "./tgddBrand";
import { VINMEC_BRAND } from "./vinmecBrand";
import { FPT_SHOP_BRAND } from "./fptShopBrand";
import { HONDA_HEAD_BRAND } from "./hondaBrand";
import { PNJ_BRAND } from "./pnjBrand";
import {
  SOUTH_AND_UNLIT_STREETLAMPS,
  StreetLampLighting,
  type StreetLampSpot,
} from "./StreetLampLighting";
import { OptionalAssetBoundary } from "./SceneErrorBoundary";
import { localPlayerRuntime } from "./multiplayerRuntime";
import { streamingMetrics } from "./streaming/ChunkLifecycleManager";
import {
  useProgressiveMount,
  useStreamedGltf,
} from "./streaming/useStreamedGltf";
import { registerStreamedSceneCleanup } from "./streaming/StreamedAssetLoader";
import { getStreamingConfig } from "./streaming/StreamingConfig";
import { startPerformanceSpan } from "./performanceMarks";
import { assetPriorityQueue } from "./streaming/AssetPriorityQueue";
import { getCapturedMap, requestMapRecapture } from "./map/mapRuntime";
import {
  registerStaticWorldObject,
  spatialCullingStats,
  unregisterStaticWorldObject,
} from "./spatial/VisibilityRegistry";
const hostMaterial = new MeshBasicMaterial({ vertexColors: true });
function loadedPreviewIds(): string {
  return registry
    .filter((building) =>
      assetPriorityQueue.isLoaded(building.storefrontPreviewAsset),
    )
    .map((building) => building.id)
    .join(",");
}
const exteriors = new Map(
  cells.flatMap((c) =>
    c.lots.map(
      (l) =>
        [
          l.asset,
          registry.find((b) => b.id === l.site)!.exteriorAsset,
        ] as const,
    ),
  ),
);

function receivesCityAssetShadows(asset: string): boolean {
  // Shop GLBs have thin roof/fascia seams that produce crawling shadow acne
  // while the camera moves. Keep them as casters so they still shade the street.
  if (asset.startsWith("Shop")) return false;

  const station = registry.find(
    (building) => building.id === TAXI_BRAND.stationId,
  );
  return exteriors.get(asset) === station?.exteriorAsset
    ? TAXI_BRAND.stationRendering.receiveShadow
    : true;
}
type Instance = [number, number, number, number?];

function serializeInstances(items: Instance[]): string {
  let out = String(items.length);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    out += `|${it[0]},${it[1]},${it[2]},${it[3] ?? 1}`;
  }
  return out;
}

const mergedExteriorCache = new WeakMap<Group, Group>();
const configuredExteriorScenes = new WeakSet<Group>();

const SHARED_EXTERIOR_MATTE_MAT = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.72,
  metalness: 0.08,
});
const SHARED_EXTERIOR_MATTE_DS_MAT = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.72,
  metalness: 0.08,
  side: DoubleSide,
});
const SHARED_EXTERIOR_METAL_MAT = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.36,
  metalness: 0.62,
});
const SHARED_EXTERIOR_METAL_DS_MAT = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.36,
  metalness: 0.62,
  side: DoubleSide,
});

function isConsolidatableSolidStandardMat(
  mat: Material,
): mat is MeshStandardMaterial {
  if (!(mat instanceof MeshStandardMaterial)) return false;
  if ("clearcoat" in mat && (mat as { clearcoat?: number }).clearcoat) {
    return false;
  }
  if (
    mat.map ||
    mat.normalMap ||
    mat.roughnessMap ||
    mat.metalnessMap ||
    mat.aoMap ||
    mat.emissiveMap ||
    mat.alphaMap ||
    mat.bumpMap ||
    mat.transparent ||
    mat.alphaTest > 0 ||
    mat.vertexColors ||
    isGlassMaterialName(mat.name) ||
    FPT_SHOP_BRAND.signMaterials.includes(mat.name)
  ) {
    return false;
  }
  // Keep glowing emissive materials separate so night signs/lights stay vibrant
  if (
    mat.emissiveIntensity > 0 &&
    (mat.emissive.r > 0.02 || mat.emissive.g > 0.02 || mat.emissive.b > 0.02)
  ) {
    return false;
  }
  return true;
}

function bakeSolidColorIntoGeometry(
  geo: BufferGeometry,
  mat: MeshStandardMaterial,
): void {
  const pos = geo.getAttribute("position");
  if (!pos) return;
  const colors = new Float32Array(pos.count * 3);
  const { r, g, b } = mat.color;
  for (let i = 0; i < pos.count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  // Strip unused UV/tangent attributes so all solid-color meshes share identical attribute layout
  if (geo.getAttribute("uv")) geo.deleteAttribute("uv");
  if (geo.getAttribute("uv1")) geo.deleteAttribute("uv1");
  if (geo.getAttribute("tangent")) geo.deleteAttribute("tangent");
}

function isGlassMaterialName(name: string): boolean {
  return (
    name.startsWith("PH_Glass") ||
    name.startsWith(POLICE_STATION_BRAND.glassPrefix) ||
    name.startsWith(TGDD_BRAND.glassPrefix) ||
    name.startsWith(FPT_SHOP_BRAND.glassPrefix) ||
    name.startsWith(VINMEC_BRAND.glassPrefix) ||
    name.startsWith(PNJ_BRAND.glassPrefix)
  );
}

function configureExteriorSceneOnce(
  scene: Group,
  receivesShadow: boolean,
): void {
  if (configuredExteriorScenes.has(scene)) return;
  configuredExteriorScenes.add(scene);
  scene.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    child.castShadow = true;
    child.receiveShadow = receivesShadow;
    const mats = Array.isArray(child.material)
      ? child.material
      : [child.material];
    for (const mat of mats) {
      if (mat instanceof MeshStandardMaterial) {
        if (mat.map) mat.map.anisotropy = 4;
        if (mat.emissiveMap) mat.emissiveMap.anisotropy = 4;
        if (isGlassMaterialName(mat.name)) {
          mat.depthWrite = false;
          child.castShadow = false;
        }
      }
    }
  });
}

function updateNightSignEmissive(root: Group, night: boolean): void {
  root.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const mats = Array.isArray(child.material)
      ? child.material
      : [child.material];
    for (const mat of mats) {
      if (
        mat instanceof MeshStandardMaterial &&
        FPT_SHOP_BRAND.signMaterials.includes(mat.name)
      ) {
        mat.emissiveIntensity = night
          ? FPT_SHOP_BRAND.nightSignEmissive
          : FPT_SHOP_BRAND.daySignEmissive;
      }
    }
  });
}

/**
 * Merges static single-material meshes inside a multi-mesh exterior GLB by
 * `(material, castShadow, attributeSignature)` to cut draw calls dramatically
 * (e.g. bakery 136 -> 29, library 128 -> 21, cafe 119 -> 17) while keeping
 * original transforms, materials, and shadows intact.
 */
function getOptimizedExteriorScene(
  scene: Group,
  receivesShadow: boolean,
): Group {
  const endSpan = startPerformanceSpan("city-exterior-prepare");
  try {
    return buildOptimizedExteriorScene(scene, receivesShadow);
  } finally {
    endSpan();
  }
}

function buildOptimizedExteriorScene(
  scene: Group,
  receivesShadow: boolean,
): Group {
  const cached = mergedExteriorCache.get(scene);
  if (cached) return cached;

  configureExteriorSceneOnce(scene, receivesShadow);
  scene.updateWorldMatrix(true, true);

  const meshes: Mesh[] = [];
  let canMerge = true;
  scene.traverse((child) => {
    if (child instanceof SkinnedMesh) {
      canMerge = false;
      return;
    }
    if (child instanceof Mesh) {
      if (Array.isArray(child.material) || child.morphTargetInfluences) {
        canMerge = false;
        return;
      }
      meshes.push(child);
    }
  });

  if (!canMerge || meshes.length < 6) {
    mergedExteriorCache.set(scene, scene);
    return scene;
  }

  const buckets = new Map<
    string,
    {
      material: Material;
      castShadow: boolean;
      hasIndexed: boolean;
      hasNonIndexed: boolean;
      geos: BufferGeometry[];
    }
  >();
  for (let i = 0; i < meshes.length; i++) {
    const m = meshes[i];
    const origMat = m.material as Material;
    const g = m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);

    let targetMat: Material = origMat;
    if (isConsolidatableSolidStandardMat(origMat)) {
      bakeSolidColorIntoGeometry(g, origMat);
      const isMetal = origMat.metalness > 0.35;
      const isDouble = origMat.side === DoubleSide;
      targetMat = isMetal
        ? isDouble
          ? SHARED_EXTERIOR_METAL_DS_MAT
          : SHARED_EXTERIOR_METAL_MAT
        : isDouble
          ? SHARED_EXTERIOR_MATTE_DS_MAT
          : SHARED_EXTERIOR_MATTE_MAT;
    }

    const attrs = Object.keys(g.attributes).sort().join(",");
    const key = `${targetMat.uuid}|${m.castShadow ? 1 : 0}|${attrs}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: targetMat,
        castShadow: m.castShadow,
        hasIndexed: false,
        hasNonIndexed: false,
        geos: [],
      };
      buckets.set(key, bucket);
    }
    if (g.index) bucket.hasIndexed = true;
    else bucket.hasNonIndexed = true;
    bucket.geos.push(g);
  }

  // Only replace if merging meaningfully reduces draw calls
  if (buckets.size >= meshes.length - 2) {
    for (const b of buckets.values()) {
      for (const g of b.geos) g.dispose();
    }
    mergedExteriorCache.set(scene, scene);
    return scene;
  }

  const mergedRoot = new Group();
  mergedRoot.name = `${scene.name || "exterior"}_merged`;
  for (const bucket of buckets.values()) {
    // Only convert to non-indexed when a bucket mixes indexed and non-indexed meshes
    const prepared =
      bucket.hasIndexed && bucket.hasNonIndexed
        ? bucket.geos.map((g) => {
            if (!g.index) return g;
            const nonIdx = g.toNonIndexed();
            g.dispose();
            return nonIdx;
          })
        : bucket.geos;
    const mergedGeo =
      prepared.length === 1 ? prepared[0] : mergeGeometries(prepared, false);
    if (prepared.length > 1) {
      for (const g of prepared) g.dispose();
    }
    if (!mergedGeo) continue;
    const mesh = new Mesh(mergedGeo, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = receivesShadow;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mergedRoot.add(mesh);
  }
  mergedRoot.matrixAutoUpdate = false;
  mergedRoot.updateMatrix();

  mergedExteriorCache.set(scene, mergedRoot);
  registerStreamedSceneCleanup(scene, () => {
    mergedRoot.traverse((object) => {
      if (object instanceof Mesh) object.geometry.dispose();
    });
    mergedExteriorCache.delete(scene);
  });
  return mergedRoot;
}

const Batch = memo(
  function Batch({
    asset,
    items,
    night,
    scene,
  }: {
    asset: string;
    items: Instance[];
    itemsKey: string;
    night: boolean;
    scene: Group;
  }) {
    const receivesShadow = receivesCityAssetShadows(asset);
    const multiMesh =
      scene.children.length > 1 || !(scene.children[0] instanceof Mesh);
    const displayScene = useMemo(
      () =>
        multiMesh ? getOptimizedExteriorScene(scene, receivesShadow) : scene,
      [multiMesh, scene, receivesShadow],
    );
    const clonedScenes = useMemo(
      () => (multiMesh ? items.map(() => displayScene.clone(true)) : []),
      [multiMesh, displayScene, items],
    );
    const ref = useRef<InstancedMesh>(null);
    const multiRef = useRef<Group>(null);
    useEffect(() => {
      if (!multiMesh) return;
      updateNightSignEmissive(displayScene, night);
    }, [displayScene, multiMesh, night]);
    useLayoutEffect(() => {
      if (multiMesh) {
        const registeredIds: string[] = [];
        if (multiRef.current) {
          multiRef.current.updateMatrixWorld(true);
          multiRef.current.matrixAutoUpdate = false;
          const children = multiRef.current.children;
          for (let i = 0; i < children.length; i++) {
            children[i].matrixAutoUpdate = false;
            children[i].updateMatrix();
          }
          if (children.length > 1) {
            for (let i = 0; i < children.length; i++) {
              const id = `batch:${asset}:${i}`;
              registerStaticWorldObject(id, children[i], "building");
              registeredIds.push(id);
            }
          } else {
            const id = `batch:${asset}`;
            registerStaticWorldObject(id, multiRef.current, "building");
            registeredIds.push(id);
          }
        }
        return () => {
          for (let i = 0; i < registeredIds.length; i++) {
            unregisterStaticWorldObject(registeredIds[i]);
          }
        };
      }
      const group = ref.current;
      if (!group) return;
      const matrix = new Matrix4();
      items.forEach(([x, z, side, scale = 1], i) =>
        group.setMatrixAt(
          i,
          matrix.makeScale(-side * scale, 1, -side).setPosition(x, 0, z),
        ),
      );
      group.instanceMatrix.needsUpdate = true;
      group.computeBoundingBox();
      group.computeBoundingSphere();
      group.matrixAutoUpdate = false;
      group.updateMatrix();
      const spatialKey = `batch-inst:${asset}`;
      registerStaticWorldObject(
        spatialKey,
        group,
        asset === "Light" || asset === "Bench" || asset === "BusStop"
          ? "prop-batch"
          : "building",
      );
      return () => unregisterStaticWorldObject(spatialKey);
    }, [asset, items, multiMesh, scene, displayScene, receivesShadow]);
    if (multiMesh) {
      return (
        <group ref={multiRef}>
          {items.map(([x, z, side, scale = 1], i) => (
            <group
              key={i}
              position={[x, 0, z]}
              scale={[-side * scale, 1, -side]}
            >
              <primitive object={clonedScenes[i]} dispose={null} />
            </group>
          ))}
        </group>
      );
    }
    const mesh = scene.children[0] as Mesh;
    return (
      <instancedMesh
        ref={ref}
        args={[
          mesh.geometry,
          asset.startsWith("Host") ? hostMaterial : mesh.material,
          items.length,
        ]}
        castShadow
        receiveShadow={receivesShadow}
        dispose={null}
      />
    );
  },
  (prev, next) =>
    prev.asset === next.asset &&
    prev.scene === next.scene &&
    prev.night === next.night &&
    prev.itemsKey === next.itemsKey,
);
export function Sign({
  title,
  x,
  z,
  side,
  y = 3.47,
}: {
  title: string;
  x: number;
  z: number;
  side: number;
  y?: number;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 96;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#153e3b";
    ctx.fillRect(0, 0, 768, 96);
    ctx.fillStyle = "#fff1c9";
    ctx.textAlign = "center";
    ctx.font = "bold 59px Arial";
    ctx.fillText(title, 384, 69, 710);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [title]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[x, y, z]} rotation={[0, side > 0 ? Math.PI : 0, 0]}>
      <planeGeometry args={y === 3.47 ? [5.96, 0.78] : [4, 0.75]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  );
}
export const stats = {
  fps: 0,
  ms: 0,
  calls: 0,
  triangles: 0,
  active: 0,
  vehicles: 0,
  neighbors: 0,
  loaded: 0,
  geometries: 0,
};
export const qualityDpr = [0.8, 1, 1.25, 1.5];
type RenderScale = (scale: number) => void;

function Meter({
  quality,
  onScale,
}: {
  quality: number;
  onScale: RenderScale;
}) {
  const shadows = useRef(0);
  const renderer = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const ceiling = qualityDpr[quality];
  const slow = useRef(0);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("profile") !== "1")
      return;
    Object.assign(window, {
      benchmarkWorld: {
        stats,
        spatialCullingStats,
        collisionQueryStats,
        localPlayerRuntime,
        streamingMetrics,
        scene,
        camera,
        renderer,
        getCapturedMap,
        requestMapRecapture,
      },
    });
    return () => {
      Reflect.deleteProperty(window, "benchmarkWorld");
    };
  }, [scene, camera, renderer]);
  useEffect(() => {
    onScale(1);
    const previous = renderer.shadowMap.autoUpdate;
    // Only refresh shadows every single frame on Ultra (quality >= 3);
    // Q2 throttles shadow refreshes in useFrame to avoid redundant full-scene shadow passes.
    renderer.shadowMap.autoUpdate = quality >= 3;
    renderer.shadowMap.needsUpdate = true;
    slow.current = 0;
    return () => {
      renderer.shadowMap.autoUpdate = previous;
      renderer.shadowMap.needsUpdate = true;
    };
  }, [renderer, quality, onScale]);
  useFrame(({ gl }, dt) => {
    if (quality !== 1 && quality !== 2) return;
    shadows.current += dt;
    // Keep shadow refreshes smooth (Q1: 5/3 Hz, Q2: 10/4 Hz) and defer if this
    // frame already took >28ms so walking never suffers rhythmic shadow hitches.
    const shadowInterval =
      quality === 2
        ? localPlayerRuntime.moving
          ? 1 / 10
          : 1 / 4
        : localPlayerRuntime.moving
          ? 1 / 5
          : 1 / 3;
    if (shadows.current >= shadowInterval && dt <= 0.028) {
      gl.shadowMap.needsUpdate = true;
      shadows.current = 0;
    }
  });
  const sample = useRef({ seconds: 0, frames: 0 });
  useFrame(({ gl, camera }, dt) => {
    const timer = sample.current;
    timer.seconds += dt;
    timer.frames++;
    if (timer.seconds > 0.8) {
      stats.ms = (timer.seconds * 1000) / timer.frames;
      stats.fps = 1000 / stats.ms;
      // Only downscale DPR when ceiling > 1 (High/Ultra supersampling);
      // downscaling below 1.0 causes swapchain resize stalls and non-1:1 compositor overhead.
      const fixedScale =
        ceiling <= 1 ||
        (typeof localStorage !== "undefined" &&
          localStorage.getItem("lifelingo_fixed_scale") === "1");
      const dpr = gl.getPixelRatio();
      slow.current =
        stats.fps < 36
          ? Math.max(0, slow.current) + 1
          : stats.fps > 56
            ? Math.min(0, slow.current) - 1
            : 0;
      if (!fixedScale && slow.current >= 2 && dpr > ceiling * 0.75) {
        onScale(Math.max(0.75, dpr / ceiling - 0.125));
        slow.current = 0;
      } else if (!fixedScale && slow.current <= -8 && dpr < ceiling) {
        onScale(Math.min(1, dpr / ceiling + 0.125));
        slow.current = 0;
      }
      stats.calls = gl.info.render.calls;
      stats.triangles = gl.info.render.triangles;
      stats.geometries = gl.info.memory.geometries;
      stats.vehicles = fleet.filter(
        (c) =>
          Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < 41,
      ).length;
      timer.seconds = timer.frames = 0;
    }
  });
  return null;
}
// Keep the static street layer independent of streamed shops and indoor scenes.
// The exporter bakes vertices in city coordinates and shares one vertex-color material.
export const Streets = memo(function Streets() {
  const surface = useRef<Mesh>(null);
  // A suspended interior can leave the cached surface hidden. Reconcile with
  // the live portal before drawing, even if the React props haven't changed.
  useFrame(() => {
    if (surface.current) surface.current.visible = !usePortal.getState().visit;
  });
  const { scene } = useLoader(GLTFLoader, "/assets/3d/city/Streets.glb");
  const geometry = useMemo(
    () =>
      mergeGeometries(
        scene.children
          .filter((o): o is Mesh => o instanceof Mesh)
          .map((o) => o.geometry),
      ),
    [scene],
  );
  return (
    <mesh
      name="StreetSurface"
      ref={surface}
      geometry={geometry}
      receiveShadow
      frustumCulled={false}
    >
      <meshStandardMaterial vertexColors side={DoubleSide} roughness={0.97} />
    </mesh>
  );
});

function StreamedBatch({
  asset,
  items,
  night,
  x,
  z,
  loadDistance,
  hysteresis,
}: {
  asset: string;
  items: Instance[];
  night: boolean;
  x: number;
  z: number;
  loadDistance: number;
  hysteresis: number;
}) {
  const distance = Math.min(
    ...items.map(([ix, iz]) => Math.hypot(ix - x, iz - z)),
  );
  const priority = 10_000 - distance;
  const wasNearby = useRef(false);
  const nearby =
    distance <= loadDistance + (wasNearby.current ? hysteresis : 0);
  useEffect(() => {
    wasNearby.current = nearby;
  }, [nearby]);
  const gltf = useStreamedGltf(
    exteriors.get(asset) ?? kit[asset].url,
    `city-batch:${asset}`,
    priority,
    nearby,
  );
  const scene = gltf?.scene;
  const prepare = useCallback(() => {
    if (
      !scene ||
      (scene.children.length <= 1 && scene.children[0] instanceof Mesh)
    )
      return;
    const receivesShadow = receivesCityAssetShadows(asset);
    getOptimizedExteriorScene(scene, receivesShadow);
  }, [asset, scene]);
  const mounted = useProgressiveMount(
    `city-batch:${asset}`,
    !!gltf,
    priority,
    prepare,
    scene,
  );
  if (!gltf || !mounted) return null;
  return (
    <Batch
      asset={asset}
      items={items}
      itemsKey={serializeInstances(items)}
      night={night}
      scene={gltf.scene}
    />
  );
}

const HostBatches = memo(function HostBatches({
  windows,
  gx,
  gz,
  night,
  worldReady,
  range,
  quality,
}: {
  windows: typeof registry;
  gx: number;
  gz: number;
  night: boolean;
  worldReady: boolean;
  range: number;
  quality: number;
}) {
  const loadedPreviews = useSyncExternalStore(
    assetPriorityQueue.subscribe,
    loadedPreviewIds,
    () => "",
  );
  const hostBatches = useMemo(() => {
    const batches = new Map<string, Instance[]>();
    const loadedWindowIds = new Set(loadedPreviews.split(","));
    for (const b of windows) {
      if (
        !loadedWindowIds.has(b.id) ||
        Math.hypot(gx - b.x, gz - b.z) > b.previewVisibilityDistance
      )
        continue;
      const npc = b.npcDefinitions[0];
      const asset = "Host" + npc.variant;
      const items = batches.get(asset) ?? [];
      items.push([
        b.x + b.side * 0.51,
        b.z + b.side * npc.previewDepth,
        b.side,
      ]);
      batches.set(asset, items);
    }
    return batches;
  }, [windows, gx, gz, loadedPreviews]);
  const loadDistance = worldReady
    ? range
    : getStreamingConfig(quality).hysteresis * 2;
  const hysteresis = getStreamingConfig(quality).hysteresis;
  return (
    <>
      {[...hostBatches].map(([key, items]) => (
        <OptionalAssetBoundary key={key} label={`city-batch:${key}`}>
          <Suspense fallback={null}>
            <StreamedBatch
              asset={key}
              items={items}
              night={night}
              x={gx}
              z={gz}
              loadDistance={loadDistance}
              hysteresis={hysteresis}
            />
          </Suspense>
        </OptionalAssetBoundary>
      ))}
    </>
  );
});

function NightEntrances() {
  const night = useDayCycleStore((state) => state.lightsOn);
  return <Entrances night={night} />;
}

function NightShopWindow(
  props: Omit<ComponentProps<typeof ShopWindow>, "night">,
) {
  const night = useDayCycleStore((state) => state.lightsOn);
  return <ShopWindow {...props} night={night} />;
}

function NightStreamedBatch(
  props: Omit<ComponentProps<typeof StreamedBatch>, "night">,
) {
  const night = useDayCycleStore((state) => state.lightsOn);
  return <StreamedBatch {...props} night={night} />;
}

function NightHostBatches(
  props: Omit<ComponentProps<typeof HostBatches>, "night">,
) {
  const night = useDayCycleStore((state) => state.lightsOn);
  return <HostBatches {...props} night={night} />;
}

function NightStreetLampLighting(
  props: Omit<ComponentProps<typeof StreetLampLighting>, "night">,
) {
  const night = useDayCycleStore((state) => state.lightsOn);
  return <StreetLampLighting {...props} night={night} />;
}

export const CityScene = memo(
  function CityScene({
    onScale,
    quality,
    x,
    z,
    range,
    worldReady,
  }: {
    x: number;
    z: number;
    range: number;
    onScale: RenderScale;
    quality: number;
    worldReady: boolean;
  }) {
    const gx = Math.round(x / 8) * 8,
      gz = Math.round(z / 8) * 8;
    const content = useMemo(() => {
      const batches = new Map<string, Instance[]>();
      function add(
        asset: string,
        x: number,
        z: number,
        side: number,
        scale = 1,
      ) {
        if (!batches.has(asset)) batches.set(asset, []);
        batches.get(asset)!.push([x, z, side, scale]);
      }
      const visible = cells.filter(
        (c) => Math.hypot(gx - c.x, gz - c.z) < range + 34,
      );
      for (const c of visible) {
        for (const lot of c.lots) add(lot.asset, lot.x, lot.z, lot.side);
        for (const [key, px, pz, side] of c.props)
          if (
            Math.hypot(gx - Number(px), gz - Number(pz)) < range ||
            key === "Harbor" ||
            key === "Parking"
          )
            add(String(key), Number(px), Number(pz), Number(side));
      }
      const windows = registry.filter(
        (b) =>
          (gz - b.z) * b.side < 5 &&
          Math.hypot(gx - b.x, gz - b.z) < b.previewVisibilityDistance + 14,
      );
      const lamps: StreetLampSpot[] = (batches.get("Light") ?? []).map(
        ([lx, lz]) => ({ x: lx, z: lz }),
      );
      return { visible, batches, windows, lamps };
    }, [gx, gz, range]);
    useEffect(() => {
      stats.active = content.windows.length;
      stats.neighbors = content.visible.length;
      stats.loaded = content.batches.size;
    }, [content]);
    return (
      <>
        <Meter quality={quality} onScale={onScale} />
        <NightEntrances />
        {content.windows
          .filter(
            (b) =>
              b.id !== HOTEL_BRAND.buildingId &&
              b.id !== MIXUE_BRAND.buildingId &&
              b.id !== FPT_SHOP_BRAND.buildingId &&
              b.id !== VINMEC_BRAND.buildingId &&
              b.id !== PNJ_BRAND.buildingId,
          )
          .map((b) => (
            <OptionalAssetBoundary key={b.id} label={`shop-window:${b.id}`}>
              <Suspense fallback={null}>
                <NightShopWindow
                  building={b}
                  playerX={gx}
                  playerZ={gz}
                  quality={quality}
                />
              </Suspense>
            </OptionalAssetBoundary>
          ))}
        {[...content.batches].map(([key, items]) => (
          <OptionalAssetBoundary key={key} label={`city-batch:${key}`}>
            <Suspense fallback={null}>
              <NightStreamedBatch
                asset={key}
                items={items}
                x={gx}
                z={gz}
                loadDistance={
                  worldReady
                    ? range
                    : getStreamingConfig(quality).hysteresis * 2
                }
                hysteresis={getStreamingConfig(quality).hysteresis}
              />
            </Suspense>
          </OptionalAssetBoundary>
        ))}
        <NightHostBatches
          windows={content.windows}
          gx={gx}
          gz={gz}
          worldReady={worldReady}
          range={range}
          quality={quality}
        />
        <NightStreetLampLighting
          lamps={content.lamps}
          extraLightLamps={SOUTH_AND_UNLIT_STREETLAMPS}
          playerX={x}
          playerZ={z}
          maxLights={3}
        />
        {sites
          .filter(
            (s) =>
              s.id !== "cinema" &&
              s.id !== "pharmacy" &&
              s.id !== "gym" &&
              s.id !== HOTEL_BRAND.buildingId &&
              s.id !== MIXUE_BRAND.buildingId &&
              s.id !== PHOTOISM_BRAND.buildingId &&
              s.id !== "taxi-stand" &&
              s.id !== "gas-station" &&
              s.id !== "fast-food" &&
              s.id !== "bakery" &&
              s.id !== "pizza-house" &&
              s.id !== "union-bank" &&
              s.id !== "barber-shop" &&
              s.id !== "post-office" &&
              s.id !== "public-park" &&
              s.id !== POLICE_STATION_BRAND.buildingId &&
              s.id !== TGDD_BRAND.buildingId &&
              s.id !== FPT_SHOP_BRAND.buildingId &&
              s.id !== HONDA_HEAD_BRAND.buildingId &&
              s.id !== VINMEC_BRAND.buildingId &&
              s.id !== PNJ_BRAND.buildingId &&
              Math.hypot(s.entrance[0] - gx, s.entrance[1] - gz) < 58,
          )
          .map((s) => (
            <Sign
              key={s.id}
              title={s.name.toUpperCase()}
              x={s.entrance[0]}
              z={s.entrance[1] + s.side * 0.625}
              side={s.side}
            />
          ))}
      </>
    );
  },
  (a, b) =>
    a.onScale === b.onScale &&
    a.quality === b.quality &&
    a.range === b.range &&
    a.worldReady === b.worldReady &&
    Math.round(a.x / 8) === Math.round(b.x / 8) &&
    Math.round(a.z / 8) === Math.round(b.z / 8),
);
