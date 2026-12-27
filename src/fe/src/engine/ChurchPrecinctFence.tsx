import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import { CHURCH_PRECINCT_BOUNDS } from "./southExtension";
import type { CathedralTextureSet } from "./cathedralTextures";
import { StaticMeshBatcher } from "./spatial/StaticMeshBatcher";

type SpanSegment = {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
};

type PillarSpec = {
  x: number;
  z: number;
  isGatePier?: boolean;
  hasLantern?: boolean;
};

const {
  minX,
  maxX,
  minZ,
  maxZ,
  centerX,
  centerZ,
  eastGateMinZ,
  eastGateMaxZ,
  southGateMinX,
  southGateMaxX,
} = CHURCH_PRECINCT_BOUNDS;

const WALL_BASE_HEIGHT = 0.68;
const FENCE_TOP_Y = 2.16;
const PICKET_SPACING = 0.24;
const NORTH_BAYS = 10;
const WEST_BAYS = 6;
const EAST_SIDE_BAYS = 2;
const SOUTH_WING_BAYS = 4;

/**
 * Generates a 100% mirror-symmetric fence layout on all 4 sides:
 * - East frontage: 2 equal 3.0m bays (North) + 6.0m centered Grand Gate + 2 equal 3.0m bays (South).
 * - West frontage: 6 equal 3.0m bays.
 * - North frontage: 10 equal 3.48m bays.
 * - South frontage: 4 equal 3.9m bays (West) + 3.6m centered South Gate + 4 equal 3.9m bays (East).
 */
function buildSymmetricPrecinctLayout(): {
  pillars: PillarSpec[];
  spans: SpanSegment[];
} {
  const pillars: PillarSpec[] = [];
  const spans: SpanSegment[] = [];
  const seen = new Set<string>();

  const addPillar = (p: PillarSpec) => {
    const key = `${p.x.toFixed(2)},${p.z.toFixed(2)}`;
    if (seen.has(key)) return;
    seen.add(key);
    pillars.push(p);
  };

  // North side (10 equal bays along z = minZ)
  const dxN = (maxX - minX) / NORTH_BAYS;
  for (let i = 0; i <= NORTH_BAYS; i++) {
    const x = minX + i * dxN;
    addPillar({ x, z: minZ, hasLantern: i % 2 === 0 });
    if (i < NORTH_BAYS) {
      spans.push({ x1: x, z1: minZ, x2: x + dxN, z2: minZ });
    }
  }

  // West side (6 equal 3.0m bays along x = minX)
  const dzW = (maxZ - minZ) / WEST_BAYS;
  for (let i = 0; i <= WEST_BAYS; i++) {
    const z = minZ + i * dzW;
    addPillar({ x: minX, z, hasLantern: i % 2 === 0 });
    if (i < WEST_BAYS) {
      spans.push({ x1: minX, z1: z, x2: minX, z2: z + dzW });
    }
  }

  // East side: symmetric 2 equal bays north of Grand Gate + 2 equal bays south of Grand Gate
  const dzEastNorth = (eastGateMinZ - minZ) / EAST_SIDE_BAYS;
  for (let i = 0; i <= EAST_SIDE_BAYS; i++) {
    const z = minZ + i * dzEastNorth;
    addPillar({
      x: maxX,
      z,
      isGatePier: i === EAST_SIDE_BAYS,
      hasLantern: i === 0 || i === EAST_SIDE_BAYS,
    });
    if (i < EAST_SIDE_BAYS) {
      spans.push({ x1: maxX, z1: z, x2: maxX, z2: z + dzEastNorth });
    }
  }
  const dzEastSouth = (maxZ - eastGateMaxZ) / EAST_SIDE_BAYS;
  for (let i = 0; i <= EAST_SIDE_BAYS; i++) {
    const z = eastGateMaxZ + i * dzEastSouth;
    addPillar({
      x: maxX,
      z,
      isGatePier: i === 0,
      hasLantern: i === 0 || i === EAST_SIDE_BAYS,
    });
    if (i < EAST_SIDE_BAYS) {
      spans.push({ x1: maxX, z1: z, x2: maxX, z2: z + dzEastSouth });
    }
  }

  // South side: symmetric 4 equal bays on West wing + 4 equal bays on East wing
  const dxSW = (southGateMinX - minX) / SOUTH_WING_BAYS;
  for (let i = 0; i <= SOUTH_WING_BAYS; i++) {
    const x = minX + i * dxSW;
    addPillar({ x, z: maxZ, hasLantern: i % 2 === 0 });
    if (i < SOUTH_WING_BAYS) {
      spans.push({ x1: x, z1: maxZ, x2: x + dxSW, z2: maxZ });
    }
  }
  const dxSE = (maxX - southGateMaxX) / SOUTH_WING_BAYS;
  for (let i = 0; i <= SOUTH_WING_BAYS; i++) {
    const x = southGateMaxX + i * dxSE;
    addPillar({ x, z: maxZ, hasLantern: i % 2 === 0 });
    if (i < SOUTH_WING_BAYS) {
      spans.push({ x1: x, z1: maxZ, x2: x + dxSE, z2: maxZ });
    }
  }

  return { pillars, spans };
}

function createGatePlaqueTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 224;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#182428";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#d9b45a";
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

  ctx.strokeStyle = "#d9b45a88";
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

  ctx.fillStyle = "#f4df9e";
  ctx.textAlign = "center";
  ctx.font = "bold 62px Georgia, serif";
  ctx.fillText("ST. MAPLE CATHEDRAL", canvas.width / 2, 118, 920);

  ctx.fillStyle = "#d4dbe0";
  ctx.font = "600 30px Arial, sans-serif";
  ctx.fillText("SANCTUARY  ·  EST. 1884", canvas.width / 2, 172, 900);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Perfectly symmetric stone-and-wrought-iron Cathedral Precinct fence, grand
 * arched East entrance gate, secondary South pedestrian gate, and stone paving.
 */
export const ChurchPrecinctFence = memo(function ChurchPrecinctFence({
  night,
  textures,
}: {
  night: boolean;
  textures: CathedralTextureSet;
}) {
  const layout = useMemo(() => buildSymmetricPrecinctLayout(), []);

  const shared = useMemo(() => {
    const geos: BufferGeometry[] = [];
    const mats: Material[] = [];
    const regGeo = <T extends BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const regMat = <T extends Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    const picketGeo = regGeo(
      new CylinderGeometry(0.017, 0.019, FENCE_TOP_Y - WALL_BASE_HEIGHT, 6),
    );
    const spearGeo = regGeo(new ConeGeometry(0.032, 0.14, 4));
    const ringGeo = regGeo(new TorusGeometry(0.075, 0.012, 6, 12));

    const pillarShaftGeo = regGeo(new BoxGeometry(0.46, 2.28, 0.46));
    const pillarBaseGeo = regGeo(new BoxGeometry(0.58, 0.34, 0.58));
    const pillarCapGeo = regGeo(new BoxGeometry(0.6, 0.16, 0.6));
    const pillarFinialGeo = regGeo(new SphereGeometry(0.11, 10, 8));

    const gatePierShaftGeo = regGeo(new BoxGeometry(0.76, 3.35, 0.76));
    const gatePierBaseGeo = regGeo(new BoxGeometry(0.94, 0.48, 0.94));
    const gatePierCapGeo = regGeo(new BoxGeometry(0.96, 0.22, 0.96));
    const lanternGlassGeo = regGeo(new CylinderGeometry(0.115, 0.088, 0.25, 6));
    const lanternBaseGeo = regGeo(new CylinderGeometry(0.11, 0.085, 0.045, 6));
    const lanternRibGeo = regGeo(new BoxGeometry(0.02, 0.26, 0.02));
    const lanternCapGeo = regGeo(new ConeGeometry(0.175, 0.145, 6));
    const lanternFinialGeo = regGeo(new SphereGeometry(0.036, 8, 6));
    const wreathGeo = regGeo(new TorusGeometry(0.32, 0.085, 8, 18));
    const pineTier1Geo = regGeo(new ConeGeometry(0.56, 0.86, 10));
    const pineTier2Geo = regGeo(new ConeGeometry(0.42, 0.76, 10));
    const pineTier3Geo = regGeo(new ConeGeometry(0.26, 0.62, 10));
    const baubleGeo = regGeo(new SphereGeometry(0.048, 7, 6));
    const fairyBulbGeo = regGeo(new SphereGeometry(0.042, 6, 5));
    const fenceSwagGeo = regGeo(new TorusGeometry(1.42, 0.072, 6, 18, Math.PI));

    const stoneMat = regMat(
      new MeshStandardMaterial({
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.035,
        roughness: 0.85,
      }),
    );
    const stoneTrimMat = regMat(
      new MeshStandardMaterial({ color: "#f2ebdc", roughness: 0.76 }),
    );
    const stoneDarkMat = regMat(
      new MeshStandardMaterial({ color: "#bfb7a7", roughness: 0.9 }),
    );
    const ironMat = regMat(
      new MeshStandardMaterial({
        color: "#1c2226",
        roughness: 0.42,
        metalness: 0.74,
      }),
    );
    const goldMat = regMat(
      new MeshStandardMaterial({
        color: "#dfb954",
        roughness: 0.28,
        metalness: 0.84,
      }),
    );
    const lawnMat = regMat(
      new MeshStandardMaterial({ color: "#5f9145", roughness: 0.95 }),
    );
    const paveMat = regMat(
      new MeshStandardMaterial({
        map: textures.cobbleMap,
        bumpMap: textures.cobbleBump,
        bumpScale: 0.03,
        roughness: 0.86,
      }),
    );
    const paveBorderMat = regMat(
      new MeshStandardMaterial({ color: "#9c9689", roughness: 0.85 }),
    );
    const soilMat = regMat(
      new MeshStandardMaterial({ color: "#5c4432", roughness: 0.96 }),
    );
    const pineMat = regMat(
      new MeshStandardMaterial({ color: "#174b2b", roughness: 0.86 }),
    );
    const pineLushMat = regMat(
      new MeshStandardMaterial({ color: "#205f37", roughness: 0.84 }),
    );
    const velvetRedMat = regMat(
      new MeshStandardMaterial({ color: "#b51b2c", roughness: 0.56 }),
    );
    const snowTrimMat = regMat(
      new MeshStandardMaterial({ color: "#f3f7fc", roughness: 0.68 }),
    );
    const plaqueTex = createGatePlaqueTexture();
    const plaqueMat = regMat(
      new MeshStandardMaterial({ map: plaqueTex, roughness: 0.45 }),
    );

    return {
      geos,
      mats,
      plaqueTex,
      picketGeo,
      spearGeo,
      ringGeo,
      pillarShaftGeo,
      pillarBaseGeo,
      pillarCapGeo,
      pillarFinialGeo,
      gatePierShaftGeo,
      gatePierBaseGeo,
      gatePierCapGeo,
      lanternGlassGeo,
      lanternBaseGeo,
      lanternRibGeo,
      lanternCapGeo,
      lanternFinialGeo,
      wreathGeo,
      pineTier1Geo,
      pineTier2Geo,
      pineTier3Geo,
      baubleGeo,
      fairyBulbGeo,
      fenceSwagGeo,
      stoneMat,
      stoneTrimMat,
      stoneDarkMat,
      ironMat,
      goldMat,
      lawnMat,
      paveMat,
      paveBorderMat,
      soilMat,
      pineMat,
      pineLushMat,
      velvetRedMat,
      snowTrimMat,
      plaqueMat,
    };
  }, [textures]);

  const lampMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#fff4cc",
        emissive: "#ffbe4f",
        emissiveIntensity: night ? 3.2 : 0.9,
        roughness: 0.2,
      }),
    [night],
  );

  const ledStripMat = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#ffe6a6",
        emissive: "#ffba42",
        emissiveIntensity: night ? 2.6 : 0.35,
        roughness: 0.25,
      }),
    [night],
  );

  useEffect(
    () => () => {
      shared.geos.forEach((g) => g.dispose());
      shared.mats.forEach((m) => m.dispose());
      shared.plaqueTex.dispose();
    },
    [shared],
  );

  useEffect(
    () => () => {
      lampMat.dispose();
      ledStripMat.dispose();
    },
    [lampMat, ledStripMat],
  );

  const ironInstances = useMemo(() => {
    const picketMatrices: Matrix4[] = [];
    const spearMatrices: Matrix4[] = [];
    const ringMatrices: Matrix4[] = [];
    const fairyMatrices: Matrix4[] = [];
    const redBaubleMatrices: Matrix4[] = [];
    const pos = new Vector3();
    const quat = new Quaternion();
    const scale = new Vector3(1, 1, 1);
    const yAxis = new Vector3(0, 1, 0);

    for (const seg of layout.spans) {
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz);
      const usable = Math.max(0, len - 0.62);
      const count = Math.max(2, Math.floor(usable / PICKET_SPACING));
      const yaw = Math.atan2(-dz, dx);
      quat.setFromAxisAngle(yAxis, yaw);

      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const px = seg.x1 + dx * (0.31 / len + (t * usable) / len);
        const pz = seg.z1 + dz * (0.31 / len + (t * usable) / len);

        const mPicket = new Matrix4();
        pos.set(px, (WALL_BASE_HEIGHT + FENCE_TOP_Y) / 2, pz);
        mPicket.compose(pos, quat, scale);
        picketMatrices.push(mPicket);

        const mSpear = new Matrix4();
        pos.set(px, FENCE_TOP_Y + 0.08, pz);
        mSpear.compose(pos, quat, scale);
        spearMatrices.push(mSpear);

        if (i % 2 === 0 && i < count - 1) {
          const tNext = (i + 1) / count;
          const rx = seg.x1 + dx * (0.31 / len + (tNext * usable) / len);
          const rz = seg.z1 + dz * (0.31 / len + (tNext * usable) / len);
          const mRing = new Matrix4();
          pos.set(rx, FENCE_TOP_Y - 0.24, rz);
          mRing.compose(pos, quat, scale);
          ringMatrices.push(mRing);
        }
      }

      // Instanced warm fairy lights & ruby ornaments draping BOTH sides of ALL 28 fence bays!
      const nx = -dz / len;
      const nz = dx / len;
      const bulbsPerSpan = 7;
      for (let b = 0; b < bulbsPerSpan; b++) {
        const frac = (b + 0.5) / bulbsPerSpan;
        const u = 0.1 + frac * 0.8;
        const bx = seg.x1 + dx * u;
        const bz = seg.z1 + dz * u;
        const norm = (frac - 0.5) * 2;
        const sagY =
          FENCE_TOP_Y -
          0.1 -
          Math.sqrt(Math.max(0, 1 - norm * norm * 0.85)) * 0.48;
        for (const side of [-0.085, 0.085]) {
          const m = new Matrix4();
          pos.set(bx + nx * side, sagY, bz + nz * side);
          m.compose(pos, quat, scale);
          if (b === 3) redBaubleMatrices.push(m);
          else fairyMatrices.push(m);
        }
      }
    }
    return {
      picketMatrices,
      spearMatrices,
      ringMatrices,
      fairyMatrices,
      redBaubleMatrices,
    };
  }, [layout.spans]);

  const picketsRef = useRef<InstancedMesh>(null);
  const spearsRef = useRef<InstancedMesh>(null);
  const ringsRef = useRef<InstancedMesh>(null);
  const fenceFairiesRef = useRef<InstancedMesh>(null);
  const fenceBaublesRef = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const apply = (mesh: InstancedMesh | null, list: Matrix4[]) => {
      if (!mesh) return;
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    apply(picketsRef.current, ironInstances.picketMatrices);
    apply(spearsRef.current, ironInstances.spearMatrices);
    apply(ringsRef.current, ironInstances.ringMatrices);
    apply(fenceFairiesRef.current, ironInstances.fairyMatrices);
    apply(fenceBaublesRef.current, ironInstances.redBaubleMatrices);
  }, [ironInstances]);

  const eastGateWidth = eastGateMaxZ - eastGateMinZ;
  const lotW = maxX - minX;
  const lotD = maxZ - minZ;

  return (
    <StaticMeshBatcher name="ChurchPrecinctFence" batchKey={night}>
      {/* === 1. Manicured Cathedral Lawn, Forecourt Plaza & Limestone Paths === */}
      <mesh
        position={[centerX, 0.015, centerZ]}
        material={shared.lawnMat}
        receiveShadow
      >
        <boxGeometry args={[lotW + 0.4, 0.03, lotD + 0.4]} />
      </mesh>

      {/* Main Forecourt Limestone Courtyard extending from East Grand Gate to Cathedral Steps */}
      <mesh
        position={[13.2, 0.032, centerZ]}
        material={shared.paveMat}
        receiveShadow
      >
        <boxGeometry args={[10.4, 0.03, 10.6]} />
      </mesh>
      {/* Decorative dark stone border framing the front courtyard */}
      {[-5.42, 5.42].map((dz) => (
        <mesh
          key={dz}
          position={[13.2, 0.036, centerZ + dz]}
          material={shared.paveBorderMat}
          receiveShadow
        >
          <boxGeometry args={[10.6, 0.036, 0.26]} />
        </mesh>
      ))}
      {/* Perimeter Garden Promenade Walkway wrapping neatly around the entire Cathedral */}
      {[minZ + 1.3, maxZ - 1.3].map((pz) => (
        <mesh
          key={pz}
          position={[-3.2, 0.03, pz]}
          material={shared.paveMat}
          receiveShadow
        >
          <boxGeometry args={[26.2, 0.028, 1.85]} />
        </mesh>
      ))}
      <mesh
        position={[minX + 1.45, 0.03, centerZ]}
        material={shared.paveMat}
        receiveShadow
      >
        <boxGeometry args={[2.0, 0.028, lotD - 1.4]} />
      </mesh>
      {/* South Gate Stone Entry Path */}
      <mesh
        position={[0, 0.032, maxZ - 1.4]}
        material={shared.paveMat}
        receiveShadow
      >
        <boxGeometry args={[3.2, 0.03, 3.6]} />
      </mesh>

      {/* Symmetric Festive Frosted Mini Christmas Trees in Planters flanking East Gate */}
      {[eastGateMinZ - 0.82, eastGateMaxZ + 0.82].map((pz) => (
        <group key={pz} position={[15.65, 0, pz]}>
          <mesh position={[0, 0.32, 0]} material={shared.stoneMat} castShadow>
            <boxGeometry args={[1.15, 0.64, 1.1]} />
          </mesh>
          <mesh position={[0, 0.66, 0]} material={shared.stoneTrimMat}>
            <boxGeometry args={[1.26, 0.1, 1.2]} />
          </mesh>
          <mesh position={[0, 0.71, 0]} material={shared.snowTrimMat}>
            <boxGeometry args={[1.04, 0.05, 0.98]} />
          </mesh>
          <mesh
            position={[0, 1.14, 0]}
            geometry={shared.pineTier1Geo}
            material={shared.pineMat}
            castShadow
          />
          <mesh
            position={[0, 1.66, 0]}
            geometry={shared.pineTier2Geo}
            material={shared.pineLushMat}
            castShadow
          />
          <mesh
            position={[0, 2.12, 0]}
            geometry={shared.pineTier3Geo}
            material={shared.pineMat}
            castShadow
          />
          {/* Mini Golden Star Topper & Festive Baubles */}
          <mesh position={[0, 2.52, 0]} material={lampMat}>
            <octahedronGeometry args={[0.13, 0]} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((bi) => {
            const a = (bi / 6) * Math.PI * 2;
            const y = 1.05 + (bi % 3) * 0.42;
            const r = 0.44 - (bi % 3) * 0.11;
            return (
              <mesh
                key={bi}
                position={[Math.cos(a) * r, y, Math.sin(a) * r]}
                geometry={shared.baubleGeo}
                material={bi % 2 === 0 ? shared.velvetRedMat : lampMat}
              />
            );
          })}
        </group>
      ))}

      {/* === 2. Cut-Stone Low Plinth Wall & Wrought-Iron Horizontal Rails per Span === */}
      {layout.spans.map((seg, idx) => {
        const mx = (seg.x1 + seg.x2) / 2;
        const mz = (seg.z1 + seg.z2) / 2;
        const dx = seg.x2 - seg.x1;
        const dz = seg.z2 - seg.z1;
        const len = Math.hypot(dx, dz);
        const yaw = Math.atan2(-dz, dx);
        return (
          <group key={idx} position={[mx, 0, mz]} rotation={[0, yaw, 0]}>
            <mesh
              position={[0, WALL_BASE_HEIGHT / 2, 0]}
              material={shared.stoneMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[len, WALL_BASE_HEIGHT, 0.34]} />
            </mesh>
            <mesh position={[0, 0.08, 0]} material={shared.stoneDarkMat}>
              <boxGeometry args={[len, 0.16, 0.4]} />
            </mesh>
            <mesh
              position={[0, WALL_BASE_HEIGHT + 0.04, 0]}
              material={shared.stoneTrimMat}
              castShadow
            >
              <boxGeometry args={[len, 0.09, 0.42]} />
            </mesh>
            {/* Concealed Warm Architectural Linear Light Strip beneath Stone Coping Lip */}
            <mesh
              position={[0, WALL_BASE_HEIGHT - 0.015, 0]}
              material={ledStripMat}
            >
              <boxGeometry args={[len - 0.16, 0.032, 0.37]} />
            </mesh>
            {[
              WALL_BASE_HEIGHT + 0.16,
              FENCE_TOP_Y - 0.36,
              FENCE_TOP_Y - 0.08,
            ].map((ry) => (
              <mesh
                key={ry}
                position={[0, ry, 0]}
                material={shared.ironMat}
                castShadow
              >
                <boxGeometry args={[len, 0.045, 0.045]} />
              </mesh>
            ))}
            {/* Festive Scalloped Evergreen Pine Swag draped across EVERY Fence Bay (all 4 sides) */}
            <mesh
              position={[0, FENCE_TOP_Y - 0.08, 0]}
              rotation={[0, 0, Math.PI]}
              scale={[Math.max(0.75, (len - 0.46) / 2.84), 0.36, 1]}
              geometry={shared.fenceSwagGeo}
              material={shared.pineMat}
            />
          </group>
        );
      })}

      {/* === 3. Instanced Wrought-Iron Pickets, Gold Finials, Gothic Rings & All-Around Fence Lights === */}
      <instancedMesh
        ref={picketsRef}
        args={[
          shared.picketGeo,
          shared.ironMat,
          ironInstances.picketMatrices.length,
        ]}
        castShadow
      />
      <instancedMesh
        ref={spearsRef}
        args={[
          shared.spearGeo,
          shared.goldMat,
          ironInstances.spearMatrices.length,
        ]}
      />
      <instancedMesh
        ref={ringsRef}
        args={[
          shared.ringGeo,
          shared.ironMat,
          ironInstances.ringMatrices.length,
        ]}
      />
      <instancedMesh
        ref={fenceFairiesRef}
        args={[
          shared.fairyBulbGeo,
          lampMat,
          ironInstances.fairyMatrices.length,
        ]}
      />
      <instancedMesh
        ref={fenceBaublesRef}
        args={[
          shared.baubleGeo,
          shared.velvetRedMat,
          ironInstances.redBaubleMatrices.length,
        ]}
      />

      {/* === 4. Sculpted Stone Masonry Pillars & Luminous Open-Glass Carriage Lanterns === */}
      {layout.pillars.map((p, idx) =>
        p.isGatePier ? (
          <group key={idx} position={[p.x, 0, p.z]}>
            <mesh
              position={[0, 0.24, 0]}
              geometry={shared.gatePierBaseGeo}
              material={shared.stoneDarkMat}
              castShadow
              receiveShadow
            />
            <mesh
              position={[0, 1.92, 0]}
              geometry={shared.gatePierShaftGeo}
              material={shared.stoneMat}
              castShadow
              receiveShadow
            />
            <mesh
              position={[0, 3.64, 0]}
              geometry={shared.gatePierCapGeo}
              material={shared.stoneTrimMat}
              castShadow
            />
            {/* Festive Christmas Wreath & Crimson Velvet Bow on Outer East Face of Gate Pier */}
            <group position={[0.42, 2.2, 0]} rotation={[0, Math.PI / 2, 0]}>
              <mesh geometry={shared.wreathGeo} material={shared.pineMat} />
              <mesh position={[0, -0.32, 0.06]} material={shared.velvetRedMat}>
                <boxGeometry args={[0.24, 0.16, 0.08]} />
              </mesh>
              <mesh position={[0, -0.48, 0.05]} material={shared.velvetRedMat}>
                <boxGeometry args={[0.12, 0.24, 0.04]} />
              </mesh>
              {[0, 1, 2, 3, 4, 5].map((wi) => {
                const a = (wi / 6) * Math.PI * 2;
                return (
                  <mesh
                    key={wi}
                    position={[Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.08]}
                    geometry={shared.baubleGeo}
                    material={wi % 2 === 0 ? lampMat : shared.goldMat}
                  />
                );
              })}
            </group>
            {/* Large Glowing Open-Glass Carriage Lantern atop Gate Pier */}
            <group position={[0, 3.92, 0]} scale={1.38}>
              <mesh
                position={[0, -0.14, 0]}
                geometry={shared.lanternBaseGeo}
                material={shared.ironMat}
              />
              <mesh geometry={shared.lanternGlassGeo} material={lampMat} />
              {[0, 1, 2, 3].map((ri) => {
                const a = (ri / 4) * Math.PI * 2 + Math.PI / 4;
                return (
                  <mesh
                    key={ri}
                    position={[Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1]}
                    geometry={shared.lanternRibGeo}
                    material={shared.ironMat}
                  />
                );
              })}
              <mesh
                position={[0, 0.18, 0]}
                geometry={shared.lanternCapGeo}
                material={shared.ironMat}
              />
              <mesh
                position={[0, 0.27, 0]}
                geometry={shared.lanternFinialGeo}
                material={shared.goldMat}
              />
            </group>
          </group>
        ) : (
          <group key={idx} position={[p.x, 0, p.z]}>
            <mesh
              position={[0, 0.17, 0]}
              geometry={shared.pillarBaseGeo}
              material={shared.stoneDarkMat}
              castShadow
              receiveShadow
            />
            <mesh
              position={[0, 1.32, 0]}
              geometry={shared.pillarShaftGeo}
              material={shared.stoneMat}
              castShadow
              receiveShadow
            />
            <mesh
              position={[0, 2.5, 0]}
              geometry={shared.pillarCapGeo}
              material={shared.stoneTrimMat}
              castShadow
            />
            {p.hasLantern ? (
              <group position={[0, 2.74, 0]}>
                <mesh
                  position={[0, -0.14, 0]}
                  geometry={shared.lanternBaseGeo}
                  material={shared.ironMat}
                />
                <mesh geometry={shared.lanternGlassGeo} material={lampMat} />
                {[0, 1, 2, 3].map((ri) => {
                  const a = (ri / 4) * Math.PI * 2 + Math.PI / 4;
                  return (
                    <mesh
                      key={ri}
                      position={[Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1]}
                      geometry={shared.lanternRibGeo}
                      material={shared.ironMat}
                    />
                  );
                })}
                <mesh
                  position={[0, 0.18, 0]}
                  geometry={shared.lanternCapGeo}
                  material={shared.ironMat}
                />
                <mesh
                  position={[0, 0.27, 0]}
                  geometry={shared.lanternFinialGeo}
                  material={shared.goldMat}
                />
              </group>
            ) : (
              /* Warm Luminous Glass Globe Finial on Alternating Pillars so ALL Pillars Glow at Night! */
              <group position={[0, 2.64, 0]}>
                <mesh
                  position={[0, -0.05, 0]}
                  geometry={shared.lanternBaseGeo}
                  material={shared.goldMat}
                  scale={[0.85, 0.8, 0.85]}
                />
                <mesh
                  position={[0, 0.08, 0]}
                  geometry={shared.pillarFinialGeo}
                  material={lampMat}
                  scale={1.12}
                />
              </group>
            )}
          </group>
        ),
      )}

      {/* Warm Night Architectural Point Lights illuminating the East Front Gate & South Gate */}
      {night && (
        <>
          <pointLight
            position={[maxX + 1.4, 3.8, centerZ]}
            color="#ffd17a"
            intensity={22}
            distance={18}
            decay={2}
          />
          <pointLight
            position={[0, 3.5, maxZ + 1.0]}
            color="#ffd17a"
            intensity={15}
            distance={14}
            decay={2}
          />
        </>
      )}

      {/* === 5. Festive Arched South Pedestrian Christmas Gate (x = 0, z = maxZ) === */}
      <group position={[0, 0, maxZ]}>
        <mesh position={[0, 2.58, 0]} material={shared.ironMat} castShadow>
          <torusGeometry args={[1.82, 0.065, 8, 24, Math.PI]} />
        </mesh>
        <mesh position={[0, 2.58, 0]} material={shared.pineLushMat}>
          <torusGeometry args={[1.82, 0.12, 7, 24, Math.PI]} />
        </mesh>
        {Array.from({ length: 11 }, (_, si) => {
          const ang = (si / 10) * Math.PI;
          const lx = Math.cos(ang) * 1.82;
          const ly = 2.58 + Math.sin(ang) * 1.82;
          const mat = si % 3 === 0 ? shared.velvetRedMat : lampMat;
          return (
            <group key={`south-arch-l-${si}`} position={[lx, ly, 0]}>
              <mesh
                position={[0, 0, 0.12]}
                geometry={shared.baubleGeo}
                material={mat}
              />
              <mesh
                position={[0, 0, -0.12]}
                geometry={shared.baubleGeo}
                material={mat}
              />
            </group>
          );
        })}
        <mesh position={[0, 4.55, 0]} material={lampMat}>
          <octahedronGeometry args={[0.2, 0]} />
        </mesh>
      </group>

      {/* === 5. Symmetric Centered Grand Arched East Cathedral Entrance Gate === */}
      <group position={[maxX, 0, centerZ]}>
        <mesh
          position={[0, 3.55, 0]}
          rotation={[0, Math.PI / 2, 0]}
          material={shared.ironMat}
          castShadow
        >
          <torusGeometry args={[eastGateWidth / 2, 0.085, 8, 28, Math.PI]} />
        </mesh>
        <mesh
          position={[0, 3.35, 0]}
          rotation={[0, Math.PI / 2, 0]}
          material={shared.goldMat}
        >
          <torusGeometry
            args={[eastGateWidth / 2 - 0.16, 0.032, 6, 28, Math.PI]}
          />
        </mesh>
        <mesh position={[0, 3.68, 0]} material={shared.ironMat} castShadow>
          <boxGeometry args={[0.12, 0.12, eastGateWidth]} />
        </mesh>
        <mesh position={[0, 4.18, 0]} material={shared.ironMat} castShadow>
          <boxGeometry args={[0.16, 0.88, 3.55]} />
        </mesh>
        <mesh
          position={[0.09, 4.18, 0]}
          rotation={[0, Math.PI / 2, 0]}
          material={shared.plaqueMat}
        >
          <planeGeometry args={[3.42, 0.78]} />
        </mesh>
        <mesh
          position={[-0.09, 4.18, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          material={shared.plaqueMat}
        >
          <planeGeometry args={[3.42, 0.78]} />
        </mesh>
        {/* Lush Evergreen Pine Arch Garland & Twinkling Fairy Lights hugging East Archway */}
        <mesh
          position={[0, 3.55, 0]}
          rotation={[0, Math.PI / 2, 0]}
          material={shared.pineLushMat}
        >
          <torusGeometry args={[eastGateWidth / 2, 0.145, 8, 32, Math.PI]} />
        </mesh>
        {Array.from({ length: 17 }, (_, li) => {
          const ang = (li / 16) * Math.PI;
          const lz = Math.cos(ang) * (eastGateWidth / 2);
          const ly = 3.55 + Math.sin(ang) * (eastGateWidth / 2);
          const mat = li % 4 === 0 ? shared.velvetRedMat : lampMat;
          return (
            <group key={`arch-light-${li}`} position={[0, ly, lz]}>
              <mesh
                position={[0.14, 0, 0]}
                geometry={shared.baubleGeo}
                material={mat}
              />
              <mesh
                position={[-0.14, 0, 0]}
                geometry={shared.baubleGeo}
                material={mat}
              />
            </group>
          );
        })}
        {/* Center Festive Wreath beneath the Cathedral Gate Plaque */}
        <group position={[0, 3.22, 0]} rotation={[0, Math.PI / 2, 0]}>
          <mesh
            geometry={shared.wreathGeo}
            material={shared.pineMat}
            scale={1.32}
          />
          <mesh position={[0, -0.4, 0.08]} material={shared.velvetRedMat}>
            <boxGeometry args={[0.3, 0.18, 0.09]} />
          </mesh>
          <mesh position={[0, -0.58, 0.07]} material={shared.velvetRedMat}>
            <boxGeometry args={[0.15, 0.28, 0.05]} />
          </mesh>
        </group>
        {/* Golden Cathedral Cross Finial crowning the arch */}
        <group position={[0, 6.82, 0]}>
          <mesh material={shared.goldMat} castShadow>
            <boxGeometry args={[0.08, 0.92, 0.08]} />
          </mesh>
          <mesh position={[0, 0.18, 0]} material={shared.goldMat} castShadow>
            <boxGeometry args={[0.08, 0.08, 0.54]} />
          </mesh>
        </group>

        {/* Twin Ornate Wrought-Iron Gate Leaves swung wide open inward (±76°) */}
        {[
          { hingeZ: -eastGateWidth / 2 + 0.38, swing: 1 },
          { hingeZ: eastGateWidth / 2 - 0.38, swing: -1 },
        ].map(({ hingeZ, swing }) => (
          <group
            key={hingeZ}
            position={[0, 0, hingeZ]}
            rotation={[0, swing * 1.32, 0]}
          >
            <mesh
              position={[0, 1.38, swing * 1.15]}
              material={shared.ironMat}
              castShadow
            >
              <boxGeometry args={[0.06, 0.07, 2.3]} />
            </mesh>
            <mesh
              position={[0, 0.28, swing * 1.15]}
              material={shared.ironMat}
              castShadow
            >
              <boxGeometry args={[0.06, 0.07, 2.3]} />
            </mesh>
            <mesh
              position={[0, 2.38, swing * 1.15]}
              material={shared.ironMat}
              castShadow
            >
              <boxGeometry args={[0.06, 0.07, 2.3]} />
            </mesh>
            <mesh
              position={[0, 1.35, swing * 2.28]}
              material={shared.ironMat}
              castShadow
            >
              <boxGeometry args={[0.07, 2.24, 0.07]} />
            </mesh>
            {Array.from({ length: 9 }, (_, k) => {
              const barZ = swing * (0.22 + k * 0.23);
              const archLift = Math.sin((k / 8) * Math.PI) * 0.34;
              const h = 2.16 + archLift;
              return (
                <group key={k} position={[0, 0, barZ]}>
                  <mesh
                    position={[0, 0.24 + h / 2, 0]}
                    material={shared.ironMat}
                  >
                    <cylinderGeometry args={[0.018, 0.02, h, 6]} />
                  </mesh>
                  <mesh
                    position={[0, 0.28 + h, 0]}
                    geometry={shared.spearGeo}
                    material={shared.goldMat}
                  />
                </group>
              );
            })}
            <mesh
              position={[0, 1.38, swing * 1.15]}
              rotation={[0, Math.PI / 2, 0]}
              material={shared.goldMat}
            >
              <torusGeometry args={[0.24, 0.024, 8, 18]} />
            </mesh>
          </group>
        ))}
      </group>
    </StaticMeshBatcher>
  );
});
