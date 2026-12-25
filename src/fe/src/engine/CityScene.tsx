import { usePortal } from "./Portals";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { registry } from "./buildings";
import { ShopWindow } from "./ShopWindow";
import { Entrances } from "./Entrances";
import {
  memo,
  Suspense,
  useLayoutEffect,
  useMemo,
  useRef,
  useEffect,
} from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import {
  DoubleSide,
  CanvasTexture,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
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
import { StreetLampLighting, type StreetLampSpot } from "./StreetLampLighting";
const hostMaterial = new MeshBasicMaterial({ vertexColors: true });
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
type Instance = [number, number, number, number?];
function Batch({
  asset,
  items,
  night,
}: {
  asset: string;
  items: Instance[];
  night: boolean;
}) {
  const station = registry.find((b) => b.id === TAXI_BRAND.stationId);
  const receivesShadow =
    exteriors.get(asset) === station?.exteriorAsset
      ? TAXI_BRAND.stationRendering.receiveShadow
      : true;
  const { scene } = useLoader(
    GLTFLoader,
    exteriors.get(asset) ?? kit[asset].url,
  );
  const multiMesh =
    scene.children.length > 1 || !(scene.children[0] instanceof Mesh);
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    if (multiMesh) {
      scene.traverse((child) => {
        if (child instanceof Mesh) {
          child.castShadow = true;
          child.receiveShadow = receivesShadow;
          const mats = Array.isArray(child.material)
            ? child.material
            : [child.material];
          for (const mat of mats) {
            if (mat instanceof MeshStandardMaterial) {
              if (mat.map) mat.map.anisotropy = 8;
              if (mat.emissiveMap) mat.emissiveMap.anisotropy = 8;
              if (
                mat.name.startsWith("PH_Glass") ||
                mat.name.startsWith(POLICE_STATION_BRAND.glassPrefix) ||
                mat.name.startsWith(TGDD_BRAND.glassPrefix) ||
                mat.name.startsWith(FPT_SHOP_BRAND.glassPrefix) ||
                mat.name.startsWith(VINMEC_BRAND.glassPrefix) ||
                mat.name.startsWith(PNJ_BRAND.glassPrefix)
              ) {
                mat.depthWrite = false;
                child.castShadow = false;
              }
              if (FPT_SHOP_BRAND.signMaterials.includes(mat.name)) {
                mat.emissiveIntensity = night
                  ? FPT_SHOP_BRAND.nightSignEmissive
                  : FPT_SHOP_BRAND.daySignEmissive;
              }
            }
          }
        }
      });
      return;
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
    group.computeBoundingSphere();
  }, [items, multiMesh, night, scene, receivesShadow]);
  if (multiMesh) {
    return (
      <>
        {items.map(([x, z, side, scale = 1], i) => (
          <group key={i} position={[x, 0, z]} scale={[-side * scale, 1, -side]}>
            <primitive object={scene} dispose={null} />
          </group>
        ))}
      </>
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
}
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
  const ceiling = qualityDpr[quality];
  const slow = useRef(0);
  useEffect(() => {
    onScale(1);
    const previous = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = quality >= 2;
    renderer.shadowMap.needsUpdate = true;
    slow.current = 0;
    return () => {
      renderer.shadowMap.autoUpdate = previous;
      renderer.shadowMap.needsUpdate = true;
    };
  }, [renderer, quality, onScale]);
  useFrame(({ gl }, dt) => {
    shadows.current += dt;
    if (quality === 1 && shadows.current >= 1 / 18) {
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
      // Ignore individual loading spikes. Require sustained headroom to restore resolution.
      const dpr = gl.getPixelRatio();
      slow.current =
        stats.fps < 36
          ? Math.max(0, slow.current) + 1
          : stats.fps > 56
            ? Math.min(0, slow.current) - 1
            : 0;
      if (slow.current >= 2 && dpr > ceiling * 0.75) {
        onScale(Math.max(0.75, dpr / ceiling - 0.125));
        slow.current = 0;
      } else if (slow.current <= -8 && dpr < ceiling) {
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
export const CityScene = memo(
  function CityScene({
    onScale,
    quality,
    x,
    z,
    range,
    night,
  }: {
    x: number;
    z: number;
    range: number;
    onScale: RenderScale;
    quality: number;
    night: boolean;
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
          Math.hypot(gx - b.x, gz - b.z) < b.previewVisibilityDistance + 5,
      );
      for (const b of windows) {
        const npc = b.npcDefinitions[0];
        add(
          "Host" + npc.variant,
          b.x + b.side * 0.51,
          b.z + b.side * npc.previewDepth,
          b.side,
        );
      }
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
        <Entrances night={night} />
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
            <Suspense key={b.id} fallback={null}>
              <ShopWindow building={b} night={night} />
            </Suspense>
          ))}
        {[...content.batches].map(([key, items]) => (
          <Suspense key={key} fallback={null}>
            <Batch asset={key} items={items} night={night} />
          </Suspense>
        ))}
        <StreetLampLighting
          lamps={content.lamps}
          night={night}
          playerX={x}
          playerZ={z}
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
    a.night === b.night &&
    a.range === b.range &&
    Math.round(a.x / 8) === Math.round(b.x / 8) &&
    Math.round(a.z / 8) === Math.round(b.z / 8),
);
