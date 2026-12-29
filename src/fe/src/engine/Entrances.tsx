import { useRef, useMemo, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture,
  SRGBColorSpace,
  InstancedMesh,
  Matrix4,
  MathUtils,
} from "three";
import { distance } from "./city";
import { registry } from "./buildings";
import { usePortal } from "./Portals";
import { POLICE_STATION_BRAND } from "./policeStationBrand";
import { TGDD_BRAND } from "./tgddBrand";
import { VINMEC_BRAND } from "./vinmecBrand";
import { FPT_SHOP_BRAND } from "./fptShopBrand";
import { HONDA_HEAD_BRAND } from "./hondaBrand";
import { PNJ_BRAND } from "./pnjBrand";
import { localPlayerRuntime } from "./multiplayerRuntime";
import {
  DEFAULT_SPATIAL_CELL_SIZE,
  WorldSpatialIndex,
  type SpatialGridItem,
} from "./spatial/WorldSpatialIndex";

const fronts = registry.map((b, index) => ({
  ...b,
  index,
  opening: b.site ? 1.72 : 1.48,
}));

interface IndexedFront extends SpatialGridItem {
  front: (typeof fronts)[number];
}

const frontsSpatialIndex = new WorldSpatialIndex<IndexedFront>(
  DEFAULT_SPATIAL_CELL_SIZE,
);
for (let k = 0; k < fronts.length; k++) {
  const f = fronts[k];
  const halfW = f.width * 0.5;
  frontsSpatialIndex.insert({
    id: `front:${f.id}`,
    front: f,
    aabb: {
      minX: f.x - halfW,
      minY: 0,
      minZ: f.z - 1,
      maxX: f.x + halfW,
      maxY: 4,
      maxZ: f.z + 1,
    },
    cells: [],
  });
}
const _nearbyFronts = new Set<IndexedFront>();
function windowMap(decal: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  if (decal) {
    ctx.fillStyle = "#133c36";
    ctx.roundRect(0, 0, 384, 160, 24);
    ctx.fill();
    ctx.strokeStyle = "#ffe0a0";
    ctx.lineWidth = 5;
    ctx.strokeRect(12, 12, 360, 136);
    ctx.fillStyle = "#ffdf9c";
    ctx.textAlign = "center";
    ctx.font = "bold 78px system-ui";
    ctx.fillText("OPEN", 192, 88);
    ctx.font = "bold 36px system-ui";
    ctx.fillText("24 HOURS", 192, 133);
  } else {
    const g = ctx.createLinearGradient(0, 0, 110, 200);
    for (const [t, c] of [
      [0, "#abe5ff88"],
      [0.33, "#dbf8ff36"],
      [0.34, "#f4ffff55"],
      [0.4, "#f4ffff55"],
      [0.41, "#96cad722"],
      [0.75, "#70a3a429"],
      [1, "#37666955"],
    ] as const)
      g.addColorStop(t, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 384, 160);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}
const transform = new Matrix4();
export function Entrances({ night }: { night: boolean }) {
  const [shine, open] = useMemo(() => [windowMap(false), windowMap(true)], []);
  useEffect(
    () => () => {
      shine.dispose();
      open.dispose();
    },
    [shine, open],
  );
  const signs = useRef<InstancedMesh>(null),
    back = useRef<InstancedMesh>(null);

  const glass = useRef<InstancedMesh>(null),
    frames = useRef<InstancedMesh>(null);
  const slides = useRef(fronts.map(() => 0));
  const last = useRef({ x: Infinity, z: Infinity, animating: false });
  const playerPosRef = useRef({ x: 0, z: 0 });
  useFrame(({ camera }, dt) => {
    if (localPlayerRuntime.indoor) return;
    const prev = last.current;
    const loading = usePortal.getState().loading;
    const playerPos = playerPosRef.current;
    playerPos.x = localPlayerRuntime.thirdPerson
      ? localPlayerRuntime.avatarX
      : camera.position.x;
    playerPos.z = localPlayerRuntime.thirdPerson
      ? localPlayerRuntime.avatarZ
      : camera.position.z;
    // Instance transforms only depend on proximity and the door animation.
    if (!loading && !prev.animating && distance(playerPos, prev) < 0.4) return;
    prev.x = playerPos.x;
    prev.z = playerPos.z;
    prev.animating = false;
    const panes = glass.current!,
      trim = frames.current!;
    let labels = 0,
      far = 0,
      i = 0,
      j = 0;
    frontsSpatialIndex.queryRadius(playerPos.x, playerPos.z, 42, _nearbyFronts);
    for (const item of _nearbyFronts) {
      const f = item.front;
      const index = f.index;
      const dist = distance(playerPos, f);
      if (dist > 42) continue;
      if (dist > f.previewVisibilityDistance - 2) {
        back.current!.setMatrixAt(
          far++,
          transform
            .makeScale(f.width - 0.45, 2.7, 0.04)
            .setPosition(f.x, 1.35, f.z + f.side * 0.42),
        );
      }
      if (
        f.id !== "home" &&
        f.id !== "cinema" &&
        f.id !== "pharmacy" &&
        f.id !== "gym" &&
        f.id !== "hotel" &&
        f.id !== "ice-cream-shop" &&
        f.id !== "taxi-stand" &&
        f.id !== "barber-shop" &&
        f.id !== POLICE_STATION_BRAND.buildingId &&
        f.id !== TGDD_BRAND.buildingId &&
        f.id !== FPT_SHOP_BRAND.buildingId &&
        f.id !== HONDA_HEAD_BRAND.buildingId &&
        f.id !== VINMEC_BRAND.buildingId &&
        f.id !== PNJ_BRAND.buildingId &&
        f.openingHours === "24h"
      ) {
        const face = -f.side;
        signs.current!.setMatrixAt(
          labels++,
          transform
            .makeScale(face * 0.65, 0.25, face)
            .setPosition(f.x + face * 1.63, 2.386, f.z + face * 0.09),
        );
      }
      const active = loading && dist < 2;
      const slide = (slides.current[index] = MathUtils.damp(
        slides.current[index],
        active ? 1 : 0,
        14,
        dt,
      ));
      if (slide > 0.001) prev.animating = true;
      for (const t of [-1, 1]) {
        const half = f.opening / 2;
        const x = f.x + t * half * (0.5 + slide);
        panes.setMatrixAt(
          i++,
          transform
            .makeScale(half, 2.57, 0.035)
            .setPosition(x, 1.29, f.z - f.side * 0.13),
        );
        panes.setMatrixAt(
          i++,
          transform
            .makeScale(f.width / 2 - 1.21, 1.6, 0.026)
            .setPosition(f.x + t * (f.width / 4 + 0.46), 1.73, f.z),
        );
        for (const sign of [-1, 1]) {
          trim.setMatrixAt(
            j++,
            transform
              .makeScale(0.045, 2.57, 0.072)
              .setPosition(
                x + sign * (half / 2 - 0.022),
                1.29,
                f.z - f.side * 0.13,
              ),
          );
          trim.setMatrixAt(
            j++,
            transform
              .makeScale(half, 0.09, 0.072)
              .setPosition(x, 1.29 + sign * 1.24, f.z - f.side * 0.13),
          );
        }
        trim.setMatrixAt(
          j++,
          transform
            .makeScale(0.05, 0.41, 0.18)
            .setPosition(x - t * 0.13, 1.14, f.z - f.side * 0.13),
        );
      }
    }
    signs.current!.count = labels;
    back.current!.count = far;
    signs.current!.instanceMatrix.needsUpdate = true;
    back.current!.instanceMatrix.needsUpdate = true;
    panes.count = i;
    trim.count = j;
    panes.instanceMatrix.needsUpdate = true;
    trim.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh
        ref={signs}
        args={[undefined, undefined, fronts.length]}
        frustumCulled={false}
      >
        <planeGeometry />
        <meshBasicMaterial map={open} alphaTest={0.5} />
      </instancedMesh>
      <instancedMesh
        ref={back}
        args={[undefined, undefined, fronts.length]}
        frustumCulled={false}
      >
        <boxGeometry />
        <meshBasicMaterial color={night ? "#ac8053" : "#4d7776"} />
      </instancedMesh>
      <instancedMesh
        ref={glass}
        args={[undefined, undefined, fronts.length * 4]}
        frustumCulled={false}
      >
        <boxGeometry />
        <meshBasicMaterial
          map={shine}
          transparent
          depthWrite={false}
          opacity={night ? 0.46 : 0.86}
        />
      </instancedMesh>
      <instancedMesh
        ref={frames}
        args={[undefined, undefined, fronts.length * 10]}
        frustumCulled={false}
      >
        <boxGeometry />
        <meshStandardMaterial color="#284248" />
      </instancedMesh>
    </>
  );
}
