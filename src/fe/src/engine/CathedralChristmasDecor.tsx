import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  OctahedronGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Group,
  type Material,
  type Mesh,
} from "three";
import { CHURCH_PRECINCT_BOUNDS } from "./southExtension";

const { centerZ } = CHURCH_PRECINCT_BOUNDS;

const MORAVIAN_SPIKE_DIRS: readonly [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0.7, 0.7, 0.7],
  [-0.7, 0.7, 0.7],
  [0.7, -0.7, 0.7],
  [-0.7, -0.7, 0.7],
  [0.7, 0.7, -0.7],
  [-0.7, 0.7, -0.7],
  [0.7, -0.7, -0.7],
  [-0.7, -0.7, -0.7],
];

/** Creates a catenary curve between two 3D anchor points with natural sag. */
function buildCatenaryCurve(
  a: [number, number, number],
  b: [number, number, number],
  sag: number,
  segments = 14,
): CatmullRomCurve3 {
  const pts: Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = a[0] + (b[0] - a[0]) * t;
    const z = a[2] + (b[2] - a[2]) * t;
    const y = a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t);
    pts.push(new Vector3(x, y, z));
  }
  return new CatmullRomCurve3(pts);
}

/** Creates a tapering 3D helical tinsel garland wrapping a Royal Christmas Tree. */
function buildTreeSpiralGarlandGeometry(
  turns: number,
  yMin: number,
  yMax: number,
  rBottom: number,
  rTop: number,
  tubeRadius: number,
): TubeGeometry {
  const pts: Vector3[] = [];
  const totalSteps = 84;
  for (let i = 0; i <= totalSteps; i++) {
    const t = i / totalSteps;
    const ang = t * turns * Math.PI * 2;
    const y = yMin + (yMax - yMin) * t;
    // Slight drape wave between boughs
    const r =
      rBottom + (rTop - rBottom) * Math.pow(t, 0.92) + Math.sin(t * 28) * 0.03;
    pts.push(new Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
  }
  return new TubeGeometry(new CatmullRomCurve3(pts), 96, tubeRadius, 6, false);
}

/** Deterministic gentle snow particle bank drifting across the Cathedral Precinct. */
type SnowSeed = {
  x0: number;
  z0: number;
  yPhase: number;
  speed: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  size: number;
};

function createSnowSeeds(count: number): SnowSeed[] {
  const list: SnowSeed[] = [];
  let s = 20261224;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    list.push({
      x0: -17.5 + rand() * 35.8,
      z0: 19.2 + rand() * 18.8,
      yPhase: rand(),
      speed: 0.72 + rand() * 0.65,
      driftAmp: 0.25 + rand() * 0.5,
      driftFreq: 0.55 + rand() * 0.75,
      phase: rand() * Math.PI * 2,
      size: 0.028 + rand() * 0.032,
    });
  }
  return list;
}

/** Classic European glowing 3D Moravian / Herrnhut Christmas Star Lantern. */
function MoravianStar({
  position,
  scale = 1,
  starMat,
  goldMat,
  cordLength = 0.55,
}: {
  position: [number, number, number];
  scale?: number;
  starMat: Material;
  goldMat: Material;
  cordLength?: number;
}) {
  const up = useMemo(() => new Vector3(0, 1, 0), []);
  const spikes = useMemo(
    () =>
      MORAVIAN_SPIKE_DIRS.map((dir) => {
        const v = new Vector3(dir[0], dir[1], dir[2]).normalize();
        const q = new Quaternion().setFromUnitVectors(up, v);
        return {
          pos: [v.x * 0.2, v.y * 0.2, v.z * 0.2] as [number, number, number],
          quat: q,
        };
      }),
    [up],
  );

  return (
    <group position={position}>
      {cordLength > 0 && (
        <mesh
          position={[0, cordLength / 2 + 0.14 * scale, 0]}
          material={goldMat}
        >
          <cylinderGeometry args={[0.012, 0.012, cordLength, 6]} />
        </mesh>
      )}
      <group scale={scale}>
        <mesh material={starMat}>
          <octahedronGeometry args={[0.14, 0]} />
        </mesh>
        {spikes.map((sp, i) => (
          <mesh
            key={i}
            position={sp.pos}
            quaternion={sp.quat}
            material={starMat}
          >
            <coneGeometry args={[0.072, 0.28, 4]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Crimson Velvet Christmas Bow with Twin Trailing Ribbon Tails. */
function CrimsonBow({
  position,
  rotation = [0, 0, 0],
  scale = 1,
  velvetMat,
  goldMat,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  velvetMat: Material;
  goldMat: Material;
}) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh material={velvetMat}>
        <sphereGeometry args={[0.09, 8, 8]} />
      </mesh>
      <mesh position={[0, 0, 0.02]} material={goldMat}>
        <torusGeometry args={[0.075, 0.018, 6, 12]} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh
            position={[side * 0.17, 0.04, 0]}
            rotation={[0, 0, -side * 0.32]}
            scale={[1.25, 0.72, 0.55]}
            material={velvetMat}
          >
            <torusGeometry args={[0.12, 0.045, 6, 12]} />
          </mesh>
          <mesh
            position={[side * 0.11, -0.22, -0.02]}
            rotation={[0, 0, side * 0.24]}
            material={velvetMat}
          >
            <boxGeometry args={[0.085, 0.36, 0.03]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Luxury Wrapped Christmas Gift Box with Crossed Satin Ribbon & Top Bow. */
function GiftBox({
  position,
  rotationY = 0,
  size,
  boxMat,
  ribbonMat,
}: {
  position: [number, number, number];
  rotationY?: number;
  size: [number, number, number];
  boxMat: Material;
  ribbonMat: Material;
}) {
  const [w, h, d] = size;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, h / 2, 0]} material={boxMat} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      {/* Crossed satin ribbon bands */}
      <mesh position={[0, h / 2 + 0.004, 0]} material={ribbonMat}>
        <boxGeometry args={[w + 0.016, h + 0.012, Math.min(w, d) * 0.22]} />
      </mesh>
      <mesh position={[0, h / 2 + 0.004, 0]} material={ribbonMat}>
        <boxGeometry args={[Math.min(w, d) * 0.22, h + 0.012, d + 0.016]} />
      </mesh>
      {/* Satin ribbon bow loops on top */}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[s * 0.06, h + 0.045, 0]}
          rotation={[0, 0, -s * 0.45]}
          material={ribbonMat}
        >
          <torusGeometry args={[0.055, 0.018, 6, 10]} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Luxury European Christmas (Noel) Cathedral Square decoration suite:
 * - Twin towering 6.4m Royal Christmas Trees with frosted pine boughs, spiral
 *   golden tinsel, 108 instanced metallic baubles, twinkling fairy lights,
 *   3D Bethlehem Star toppers, and stacked luxury gift boxes.
 * - Monumental Facade Christmas Wreath, 5 Gallery-of-Kings evergreen light
 *   swags, crimson-and-gold entrance carpet, and 3 hanging Moravian Star lanterns.
 * - Overhead catenary fairy-light canopy spanning the forecourt plaza.
 * - Flickering brass & glass candle lantern clusters lining the marble steps.
 * - Festive ribbon & mini-wreath wraps on promenade lampposts and candelabras.
 * - 320 gentle falling Christmas snowflakes rendered in one single InstancedMesh.
 */
export const CathedralChristmasDecor = memo(function CathedralChristmasDecor({
  night,
}: {
  night: boolean;
}) {
  const warmLightsARef = useRef<InstancedMesh>(null);
  const warmLightsBRef = useRef<InstancedMesh>(null);
  const redBaublesRef = useRef<InstancedMesh>(null);
  const goldBaublesRef = useRef<InstancedMesh>(null);
  const pearlBaublesRef = useRef<InstancedMesh>(null);
  const snowRef = useRef<InstancedMesh>(null);
  const starToppersRef = useRef<(Group | null)[]>([]);
  const candleFlamesRef = useRef<(Mesh | null)[]>([]);

  const snowSeeds = useMemo(() => createSnowSeeds(320), []);

  // Tree coordinates seated squarely inside the North & South stone parterre gardens
  const royalTreeSpots = useMemo(
    () =>
      [
        [10.6, 0.48, 21.8] as [number, number, number],
        [10.6, 0.48, 35.4] as [number, number, number],
      ] as const,
    [],
  );

  // Overhead catenary fairy-light spans across the Cathedral Forecourt Plaza
  const overheadSpans = useMemo(
    () => [
      buildCatenaryCurve([17.4, 3.85, 25.6], [10.23, 2.95, 23.65], 0.58),
      buildCatenaryCurve([17.4, 3.85, 31.6], [10.23, 2.95, 33.55], 0.58),
      buildCatenaryCurve(
        [17.4, 5.2, centerZ],
        [8.78, 5.22, centerZ - 3.6],
        0.72,
      ),
      buildCatenaryCurve(
        [17.4, 5.2, centerZ],
        [8.78, 5.22, centerZ + 3.6],
        0.72,
      ),
      buildCatenaryCurve([14.0, 3.15, 21.8], [17.4, 3.72, 25.6], 0.42),
      buildCatenaryCurve([14.0, 3.15, 35.4], [17.4, 3.72, 31.6], 0.42),
    ],
    [],
  );

  // 4 symmetrical scalloped evergreen swags flanking the central pediment along the cornice
  const facadeSwagCurves = useMemo(() => {
    const pairs: [number, number][] = [
      [-5.35, -3.65],
      [-3.65, -1.95],
      [1.95, 3.65],
      [3.65, 5.35],
    ];
    return pairs.map(([z1, z2]) =>
      buildCatenaryCurve(
        [8.94, 5.08, centerZ + z1],
        [8.94, 5.08, centerZ + z2],
        0.48,
        12,
      ),
    );
  }, []);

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

    const bulbGeo = regGeo(new SphereGeometry(0.052, 7, 6));
    const baubleGeo = regGeo(new SphereGeometry(0.092, 9, 8));
    const snowGeo = regGeo(new OctahedronGeometry(1, 0));
    const spiralGarlandGeo = regGeo(
      buildTreeSpiralGarlandGeometry(5.5, 0.85, 5.25, 1.44, 0.22, 0.042),
    );
    const overheadWireGeos = overheadSpans.map((c) =>
      regGeo(new TubeGeometry(c, 22, 0.016, 5, false)),
    );
    const facadeSwagGeos = facadeSwagCurves.map((c) =>
      regGeo(new TubeGeometry(c, 18, 0.115, 7, false)),
    );
    const pergolaGarlandGeo = regGeo(
      new TorusGeometry(1.16, 0.095, 7, 24, Math.PI),
    );
    const wreathBigGeo = regGeo(new TorusGeometry(0.96, 0.19, 10, 28));
    const wreathMiniGeo = regGeo(new TorusGeometry(0.24, 0.06, 7, 16));
    const treeTierGeos = [
      regGeo(new ConeGeometry(1.56, 1.85, 12)),
      regGeo(new ConeGeometry(1.34, 1.72, 12)),
      regGeo(new ConeGeometry(1.12, 1.56, 12)),
      regGeo(new ConeGeometry(0.88, 1.4, 12)),
      regGeo(new ConeGeometry(0.64, 1.22, 12)),
      regGeo(new ConeGeometry(0.38, 1.0, 10)),
    ];
    const miniPineGeos = [
      regGeo(new ConeGeometry(0.72, 0.95, 10)),
      regGeo(new ConeGeometry(0.55, 0.84, 10)),
      regGeo(new ConeGeometry(0.36, 0.72, 10)),
    ];
    const lanternBaseGeo = regGeo(new BoxGeometry(0.24, 0.06, 0.24));
    const lanternGlassGeo = regGeo(new CylinderGeometry(0.09, 0.09, 0.3, 6));
    const lanternRoofGeo = regGeo(new ConeGeometry(0.14, 0.12, 6));

    // Luxury European Christmas palette
    const pineDeepMat = regMat(
      new MeshStandardMaterial({ color: "#154629", roughness: 0.86 }),
    );
    const pineLushMat = regMat(
      new MeshStandardMaterial({ color: "#1d5b34", roughness: 0.84 }),
    );
    const frostSnowMat = regMat(
      new MeshStandardMaterial({
        color: "#f4f8fc",
        emissive: "#c8dcf0",
        emissiveIntensity: 0.06,
        roughness: 0.65,
      }),
    );
    const crimsonVelvetMat = regMat(
      new MeshStandardMaterial({
        color: "#a81829",
        roughness: 0.62,
        metalness: 0.08,
      }),
    );
    const emeraldWrapMat = regMat(
      new MeshStandardMaterial({ color: "#145940", roughness: 0.54 }),
    );
    const navyWrapMat = regMat(
      new MeshStandardMaterial({ color: "#1a3359", roughness: 0.54 }),
    );
    const ivoryWrapMat = regMat(
      new MeshStandardMaterial({ color: "#f3ead8", roughness: 0.56 }),
    );
    const goldMat = regMat(
      new MeshStandardMaterial({
        color: "#ebc65b",
        emissive: "#8a6214",
        emissiveIntensity: 0.12,
        roughness: 0.22,
        metalness: 0.88,
      }),
    );
    const redBaubleMat = regMat(
      new MeshStandardMaterial({
        color: "#d92136",
        emissive: "#5c0a14",
        emissiveIntensity: 0.12,
        roughness: 0.16,
        metalness: 0.78,
      }),
    );
    const pearlBaubleMat = regMat(
      new MeshStandardMaterial({
        color: "#f7f1e1",
        emissive: "#8c7a52",
        emissiveIntensity: 0.1,
        roughness: 0.18,
        metalness: 0.68,
      }),
    );
    const wireMat = regMat(
      new MeshStandardMaterial({ color: "#1a221d", roughness: 0.75 }),
    );
    const fairyGoldMat = regMat(
      new MeshStandardMaterial({
        color: "#ffe394",
        emissive: "#ffb938",
        emissiveIntensity: 1.15,
        roughness: 0.18,
      }),
    );
    const fairyWhiteMat = regMat(
      new MeshStandardMaterial({
        color: "#fffbf0",
        emissive: "#ffe4a3",
        emissiveIntensity: 1.05,
        roughness: 0.18,
      }),
    );
    const starGlowMat = regMat(
      new MeshStandardMaterial({
        color: "#fff8db",
        emissive: "#ffd25c",
        emissiveIntensity: 0.95,
        roughness: 0.2,
      }),
    );
    const snowCrystalMat = regMat(
      new MeshStandardMaterial({
        color: "#ffffff",
        emissive: "#dceeff",
        emissiveIntensity: 0.32,
        transparent: true,
        opacity: 0.86,
        roughness: 0.3,
        depthWrite: false,
      }),
    );
    const lanternGlassMat = regMat(
      new MeshStandardMaterial({
        color: "#fff3d1",
        emissive: "#ffbe52",
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.74,
        roughness: 0.2,
      }),
    );
    const flameMat = regMat(
      new MeshStandardMaterial({
        color: "#fff9db",
        emissive: "#ffac2e",
        emissiveIntensity: 1.4,
        roughness: 0.2,
      }),
    );
    const ironMat = regMat(
      new MeshStandardMaterial({
        color: "#1b2126",
        roughness: 0.42,
        metalness: 0.76,
      }),
    );

    return {
      geos,
      mats,
      bulbGeo,
      baubleGeo,
      spiralGarlandGeo,
      overheadWireGeos,
      facadeSwagGeos,
      pergolaGarlandGeo,
      wreathBigGeo,
      wreathMiniGeo,
      treeTierGeos,
      miniPineGeos,
      lanternBaseGeo,
      lanternGlassGeo,
      lanternRoofGeo,
      snowGeo,
      pineDeepMat,
      pineLushMat,
      frostSnowMat,
      crimsonVelvetMat,
      emeraldWrapMat,
      navyWrapMat,
      ivoryWrapMat,
      goldMat,
      redBaubleMat,
      pearlBaubleMat,
      wireMat,
      fairyGoldMat,
      fairyWhiteMat,
      starGlowMat,
      snowCrystalMat,
      lanternGlassMat,
      flameMat,
      ironMat,
    };
  }, [overheadSpans, facadeSwagCurves]);
  useEffect(() => {
    shared.frostSnowMat.emissiveIntensity = night ? 0.16 : 0.06;
    shared.goldMat.emissiveIntensity = night ? 0.35 : 0.12;
    shared.redBaubleMat.emissiveIntensity = night ? 0.45 : 0.12;
    shared.pearlBaubleMat.emissiveIntensity = night ? 0.32 : 0.1;
    shared.fairyGoldMat.emissiveIntensity = night ? 3.2 : 1.15;
    shared.fairyWhiteMat.emissiveIntensity = night ? 3.0 : 1.05;
    shared.starGlowMat.emissiveIntensity = night ? 2.8 : 0.95;
    shared.snowCrystalMat.emissiveIntensity = night ? 0.85 : 0.32;
    shared.lanternGlassMat.emissiveIntensity = night ? 1.85 : 0.55;
    shared.flameMat.emissiveIntensity = night ? 3.4 : 1.4;
  }, [night, shared]);

  useEffect(
    () => () => {
      shared.geos.forEach((g) => g.dispose());
      shared.mats.forEach((m) => m.dispose());
    },
    [shared],
  );

  // Precompute all instanced fairy light bulb & metallic ornament transforms once
  const instances = useMemo(() => {
    const lightsA: Matrix4[] = [];
    const lightsB: Matrix4[] = [];
    const reds: Matrix4[] = [];
    const golds: Matrix4[] = [];
    const pearls: Matrix4[] = [];
    const pos = new Vector3();
    const quat = new Quaternion();
    const sc = new Vector3(1, 1, 1);

    const pushBulb = (x: number, y: number, z: number, idx: number, s = 1) => {
      const m = new Matrix4();
      pos.set(x, y, z);
      sc.set(s, s, s);
      m.compose(pos, quat, sc);
      if (idx % 2 === 0) lightsA.push(m);
      else lightsB.push(m);
    };

    // 1. Ornaments & fairy lights spiraled around BOTH 6.4m Royal Christmas Trees
    royalTreeSpots.forEach(([tx, ty, tz], ti) => {
      const totalLights = 74;
      for (let i = 0; i < totalLights; i++) {
        const t = i / (totalLights - 1);
        const ang = t * 6.5 * Math.PI * 2 + ti * 1.1;
        const y = ty + 0.85 + t * 4.45;
        const r = 1.48 * (1 - t * 0.84) + 0.05;
        pushBulb(
          tx + Math.cos(ang) * r,
          y,
          tz + Math.sin(ang) * r,
          i + ti,
          1.05,
        );
      }

      const totalBaubles = 54;
      for (let i = 0; i < totalBaubles; i++) {
        const t = (i + 0.5) / totalBaubles;
        const ang = i * 2.39996 + ti * 0.9; // golden-angle Fibonacci spiral!
        const y = ty + 0.92 + t * 4.28;
        const r = 1.44 * (1 - t * 0.82) + 0.04;
        const m = new Matrix4();
        pos.set(tx + Math.cos(ang) * r, y, tz + Math.sin(ang) * r);
        const bScale = 0.85 + (1 - t) * 0.35;
        sc.set(bScale, bScale, bScale);
        m.compose(pos, quat, sc);
        if (i % 3 === 0) reds.push(m);
        else if (i % 3 === 1) golds.push(m);
        else pearls.push(m);
      }
    });

    // 2. Fairy lights along the 6 overhead catenary canopy strands across the square
    overheadSpans.forEach((curve, ci) => {
      const n = 15;
      for (let i = 1; i < n; i++) {
        const p = curve.getPoint(i / n);
        pushBulb(p.x, p.y - 0.06, p.z, i + ci, 1.2);
      }
    });

    // 3. Fairy lights & baubles along the 5 Gallery-of-Kings facade garlands
    facadeSwagCurves.forEach((curve, ci) => {
      const n = 9;
      for (let i = 1; i < n; i++) {
        const p = curve.getPoint(i / n);
        pushBulb(p.x + 0.1, p.y - 0.03, p.z, i + ci, 1.0);
        if (i === 4) {
          const m = new Matrix4();
          pos.set(p.x + 0.12, p.y - 0.16, p.z);
          sc.set(1.25, 1.25, 1.25);
          m.compose(pos, quat, sc);
          golds.push(m);
        }
      }
    });

    // 4. Fairy lights & baubles studded around the Monumental Facade Christmas Wreath
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      const wy = 5.38 + Math.sin(ang) * 0.96;
      const wz = centerZ + Math.cos(ang) * 0.96;
      pushBulb(9.36, wy, wz, i, 1.05);
      if (i % 2 === 0) {
        const m = new Matrix4();
        pos.set(
          9.38,
          5.38 + Math.sin(ang) * 0.88,
          centerZ + Math.cos(ang) * 0.88,
        );
        sc.set(1.15, 1.15, 1.15);
        m.compose(pos, quat, sc);
        if (i % 4 === 0) reds.push(m);
        else golds.push(m);
      }
    }

    // 5. Fairy lights wrapping both enchanted Rose Garden Pergola arches (at x = 14.0)
    [21.8, 35.4].forEach((gz, gi) => {
      for (let i = 0; i <= 14; i++) {
        const ang = (i / 14) * Math.PI;
        const ax = 14.0 + Math.cos(ang) * 1.18;
        const ay = 2.5 + Math.sin(ang) * 1.18;
        pushBulb(ax, ay, gz + (gi === 0 ? 0.1 : -0.1), i + gi, 1.0);
      }
    });

    // 6. Fairy lights spiraled on the 2 side-lawn mini festive pines beside the Nave
    [
      [2.2, 0.04, 23.35],
      [2.2, 0.04, 33.85],
    ].forEach(([px, py, pz], pi) => {
      for (let i = 0; i < 18; i++) {
        const t = i / 17;
        const ang = t * 3.5 * Math.PI * 2;
        const y = py + 0.45 + t * 1.8;
        const r = 0.72 * (1 - t * 0.8);
        pushBulb(
          px + Math.cos(ang) * r,
          y,
          pz + Math.sin(ang) * r,
          i + pi,
          0.9,
        );
      }
    });

    return { lightsA, lightsB, reds, golds, pearls };
  }, [royalTreeSpots, overheadSpans, facadeSwagCurves]);

  useLayoutEffect(() => {
    const apply = (mesh: InstancedMesh | null, list: Matrix4[]) => {
      if (!mesh) return;
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    apply(warmLightsARef.current, instances.lightsA);
    apply(warmLightsBRef.current, instances.lightsB);
    apply(redBaublesRef.current, instances.reds);
    apply(goldBaublesRef.current, instances.golds);
    apply(pearlBaublesRef.current, instances.pearls);
  }, [instances]);

  const snowScratch = useMemo(
    () => ({
      mat: new Matrix4(),
      pos: new Vector3(),
      quat: new Quaternion(),
      scale: new Vector3(),
    }),
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;

    // Gentle alternating twinkle on the two warm fairy-light banks
    const baseEmissive = night ? 3.1 : 1.05;
    const pulseAmt = night ? 0.85 : 0.3;
    shared.fairyGoldMat.emissiveIntensity =
      baseEmissive + Math.sin(t * 2.6) * pulseAmt;
    shared.fairyWhiteMat.emissiveIntensity =
      baseEmissive + Math.cos(t * 2.6 + 0.8) * pulseAmt;

    // Gentle radiant shimmer on the Twin Royal Christmas Tree Star Toppers
    starToppersRef.current.forEach((star, idx) => {
      if (!star) return;
      star.rotation.y = t * 0.55 + idx * Math.PI;
      const sc = 1 + Math.sin(t * 3.2 + idx) * 0.06;
      star.scale.set(sc, sc, sc);
    });

    // Warm candlelight flicker on the steps lantern flames
    candleFlamesRef.current.forEach((flame, idx) => {
      if (!flame) return;
      const f = 0.86 + Math.sin(t * 9.2 + idx * 1.7) * 0.16;
      flame.scale.set(1, f, 1);
    });

    // Live gentle falling Christmas snowflakes across the entire Cathedral Precinct
    const inst = snowRef.current;
    if (inst) {
      const { mat, pos, quat, scale } = snowScratch;
      const maxH = 18.5;
      for (let i = 0; i < snowSeeds.length; i++) {
        const s = snowSeeds[i];
        const fall = (s.yPhase + (t * s.speed) / maxH) % 1;
        const y = maxH * (1 - fall) + 0.18;
        const x = s.x0 + Math.sin(t * s.driftFreq + s.phase) * s.driftAmp;
        const z = s.z0 + Math.cos(t * s.driftFreq * 0.8 + s.phase) * s.driftAmp;
        pos.set(x, y, z);
        const fade = y < 1.2 ? y / 1.2 : 1;
        const sz = s.size * fade;
        scale.set(sz, sz, sz);
        mat.compose(pos, quat, scale);
        inst.setMatrixAt(i, mat);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  });

  const stepLanternClusters: [number, number, number][] = [
    [10.45, 0.08, centerZ - 2.05],
    [10.45, 0.08, centerZ + 2.05],
    [9.42, 0.44, centerZ - 2.05],
    [9.42, 0.44, centerZ + 2.05],
  ];

  const lampPostSpots: [number, number][] = [
    [4.5, 20.85],
    [4.5, 36.35],
    [-9.2, 20.85],
    [-9.2, 36.35],
  ];

  return (
    <group name="StMapleChristmasDecor">
      {/* =====================================================================
          1. TWIN TOWERING 6.4M ROYAL EUROPEAN CHRISTMAS TREES & LUXURY GIFTS
         ===================================================================== */}
      {royalTreeSpots.map(([tx, ty, tz], ti) => (
        <group key={`royal-tree-${ti}`} position={[tx, ty, tz]}>
          {/* Octagonal Crimson-Velvet & Gilded Brass Tree Collar Base */}
          <mesh
            position={[0, 0.22, 0]}
            material={shared.crimsonVelvetMat}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[0.72, 0.88, 0.44, 8]} />
          </mesh>
          <mesh position={[0, 0.45, 0]} material={shared.goldMat}>
            <cylinderGeometry args={[0.75, 0.75, 0.06, 8]} />
          </mesh>
          {/* Soft Snow-Frosted Skirt Ring framing the Crimson Tree Collar */}
          <mesh position={[0, 0.04, 0]} material={shared.frostSnowMat}>
            <cylinderGeometry args={[1.05, 1.12, 0.07, 14]} />
          </mesh>
          {/* Sturdy Pine Trunk */}
          <mesh position={[0, 1.4, 0]} material={shared.wireMat}>
            <cylinderGeometry args={[0.16, 0.24, 2.2, 8]} />
          </mesh>

          {/* 6 Lush Overlapping Evergreen Bough Tiers */}
          {[
            { y: 1.32, rot: 0 },
            { y: 2.22, rot: 0.28 },
            { y: 3.06, rot: 0.56 },
            { y: 3.84, rot: 0.14 },
            { y: 4.54, rot: 0.42 },
            { y: 5.18, rot: 0.7 },
          ].map((tier, idx) => (
            <mesh
              key={idx}
              position={[0, tier.y, 0]}
              rotation={[0, tier.rot, 0]}
              geometry={shared.treeTierGeos[idx]}
              material={idx % 2 === 0 ? shared.pineDeepMat : shared.pineLushMat}
              castShadow
              receiveShadow
            />
          ))}

          {/* Spiraling Golden Tinsel Garland Ribbon hugging all 6 tiers */}
          <mesh geometry={shared.spiralGarlandGeo} material={shared.goldMat} />

          {/* Radiant 3D Golden Star of Bethlehem Topper */}
          <group
            ref={(el) => {
              starToppersRef.current[ti] = el;
            }}
            position={[0, 5.84, 0]}
          >
            <MoravianStar
              position={[0, 0, 0]}
              scale={1.38}
              starMat={shared.starGlowMat}
              goldMat={shared.goldMat}
              cordLength={0}
            />
          </group>

          {/* Stacked Luxury Wrapped Christmas Gift Boxes tucked cleanly on the stone bed */}
          <GiftBox
            position={[0.88, 0.02, 0.56]}
            rotationY={0.35}
            size={[0.48, 0.36, 0.42]}
            boxMat={shared.crimsonVelvetMat}
            ribbonMat={shared.goldMat}
          />
          <GiftBox
            position={[0.72, 0.02, -0.58]}
            rotationY={-0.42}
            size={[0.42, 0.46, 0.42]}
            boxMat={shared.emeraldWrapMat}
            ribbonMat={shared.goldMat}
          />
          <GiftBox
            position={[-0.78, 0.02, 0.54]}
            rotationY={0.55}
            size={[0.5, 0.34, 0.4]}
            boxMat={shared.navyWrapMat}
            ribbonMat={shared.goldMat}
          />
          <GiftBox
            position={[-0.68, 0.02, -0.54]}
            rotationY={-0.25}
            size={[0.38, 0.42, 0.38]}
            boxMat={shared.ivoryWrapMat}
            ribbonMat={shared.crimsonVelvetMat}
          />
          <GiftBox
            position={[0.92, 0.38, 0.52]}
            rotationY={0.9}
            size={[0.28, 0.24, 0.28]}
            boxMat={shared.ivoryWrapMat}
            ribbonMat={shared.crimsonVelvetMat}
          />
          <GiftBox
            position={[0.16, 0.02, 0.72]}
            rotationY={0.18}
            size={[0.36, 0.28, 0.34]}
            boxMat={shared.crimsonVelvetMat}
            ribbonMat={shared.goldMat}
          />
        </group>
      ))}

      {/* =====================================================================
          2. CATHEDRAL FACADE GRAND WREATH, GALLERY SWAGS, RED CARPET & STARS
         ===================================================================== */}
      {/* Royal Crimson-and-Gold Velvet Christmas Runner Carpet down the Marble Steps */}
      {[0, 1, 2, 3].map((step) => {
        const sx = 8.75 + step * 0.44;
        const sy = 0.72 - step * 0.16;
        return (
          <group key={`carpet-${step}`} position={[sx, sy, centerZ]}>
            <mesh material={shared.crimsonVelvetMat} receiveShadow>
              <boxGeometry args={[0.52, 0.025, 2.38]} />
            </mesh>
            {[-1.08, 1.08].map((gz) => (
              <mesh
                key={gz}
                position={[0, 0.004, gz]}
                material={shared.goldMat}
              >
                <boxGeometry args={[0.52, 0.025, 0.1]} />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* Carpet landing strip reaching cleanly to the Cathedral oak threshold */}
      <mesh
        position={[8.46, 0.775, centerZ]}
        material={shared.crimsonVelvetMat}
        receiveShadow
      >
        <boxGeometry args={[0.42, 0.025, 2.38]} />
      </mesh>

      {/* Monumental Royal Christmas Wreath centered proudly on the Gothic Pediment */}
      <group position={[9.22, 5.38, centerZ]} rotation={[0, Math.PI / 2, 0]}>
        <mesh
          geometry={shared.wreathBigGeo}
          material={shared.pineDeepMat}
          castShadow
        />
        <mesh position={[0, 0, 0.05]} material={shared.pineLushMat}>
          <torusGeometry args={[0.92, 0.13, 8, 24]} />
        </mesh>
        {/* Gleaming Golden Star Medallion suspended inside the Wreath */}
        <mesh position={[0, 0.46, 0.08]} material={shared.goldMat}>
          <cylinderGeometry args={[0.018, 0.018, 0.76, 6]} />
        </mesh>
        <MoravianStar
          position={[0, 0.05, 0.12]}
          scale={0.82}
          starMat={shared.starGlowMat}
          goldMat={shared.goldMat}
          cordLength={0}
        />
        <CrimsonBow
          position={[0, -0.94, 0.16]}
          scale={1.45}
          velvetMat={shared.crimsonVelvetMat}
          goldMat={shared.goldMat}
        />
      </group>

      {/* 4 Sweeping Evergreen Pine Swags + Crimson Velvet Bows flanking the Portal */}
      {shared.facadeSwagGeos.map((geo, i) => (
        <mesh
          key={`swag-${i}`}
          geometry={geo}
          material={shared.pineDeepMat}
          castShadow
        />
      ))}
      {[-5.35, -3.65, -1.95, 1.95, 3.65, 5.35].map((bz, bi) => (
        <CrimsonBow
          key={`facade-bow-${bi}`}
          position={[9.06, 5.1, centerZ + bz]}
          rotation={[0, Math.PI / 2, 0]}
          scale={0.85}
          velvetMat={shared.crimsonVelvetMat}
          goldMat={shared.goldMat}
        />
      ))}

      {/* 3 Iconic European Glowing Moravian Christmas Stars suspended at the 3 Portals */}
      <MoravianStar
        position={[9.26, 3.66, centerZ]}
        scale={1.15}
        starMat={shared.starGlowMat}
        goldMat={shared.goldMat}
        cordLength={0.48}
      />
      <MoravianStar
        position={[8.78, 3.34, centerZ - 3.68]}
        scale={0.86}
        starMat={shared.starGlowMat}
        goldMat={shared.goldMat}
        cordLength={0.42}
      />
      <MoravianStar
        position={[8.78, 3.34, centerZ + 3.68]}
        scale={0.86}
        starMat={shared.starGlowMat}
        goldMat={shared.goldMat}
        cordLength={0.42}
      />

      {/* Evergreen Garland Wraps + Hanging Moravian Stars on North & South Pergolas (x = 14.0) */}
      {[21.8, 35.4].map((gz, gi) => (
        <group key={`pergola-xmas-${gi}`} position={[14.0, 2.5, gz]}>
          <mesh
            geometry={shared.pergolaGarlandGeo}
            material={shared.pineLushMat}
          />
          <CrimsonBow
            position={[-1.12, 0.1, gi === 0 ? 0.12 : -0.12]}
            rotation={[0, gi === 0 ? 0 : Math.PI, 0]}
            scale={0.75}
            velvetMat={shared.crimsonVelvetMat}
            goldMat={shared.goldMat}
          />
          <CrimsonBow
            position={[1.12, 0.1, gi === 0 ? 0.12 : -0.12]}
            rotation={[0, gi === 0 ? 0 : Math.PI, 0]}
            scale={0.75}
            velvetMat={shared.crimsonVelvetMat}
            goldMat={shared.goldMat}
          />
          <MoravianStar
            position={[0, 0.62, 0]}
            scale={0.88}
            starMat={shared.starGlowMat}
            goldMat={shared.goldMat}
            cordLength={0.38}
          />
        </group>
      ))}

      {/* =====================================================================
          3. OVERHEAD CATENARY FAIRY-LIGHT CANOPY & STEP CANDLE LANTERNS
         ===================================================================== */}
      {shared.overheadWireGeos.map((geo, i) => (
        <mesh
          key={`canopy-wire-${i}`}
          geometry={geo}
          material={shared.wireMat}
        />
      ))}

      {/* Warm Flickering Brass & Glass Pillar Candle Lantern Clusters flanking Steps */}
      {stepLanternClusters.map(([lx, ly, lz], ci) => (
        <group key={`step-lantern-${ci}`} position={[lx, ly, lz]}>
          <mesh
            position={[0, 0.03, 0]}
            geometry={shared.lanternBaseGeo}
            material={shared.ironMat}
          />
          <mesh
            position={[0, 0.21, 0]}
            geometry={shared.lanternGlassGeo}
            material={shared.lanternGlassMat}
          />
          <mesh
            ref={(el) => {
              candleFlamesRef.current[ci] = el;
            }}
            position={[0, 0.21, 0]}
            material={shared.flameMat}
          >
            <coneGeometry args={[0.036, 0.11, 6]} />
          </mesh>
          <mesh
            position={[0, 0.4, 0]}
            geometry={shared.lanternRoofGeo}
            material={shared.goldMat}
          />
        </group>
      ))}

      {/* =====================================================================
          4. FESTIVE LAMPPOST WREATHS & SIDE-LAWN FROSTED MINI PINE ACCENTS
         ===================================================================== */}
      {lampPostSpots.map(([lx, lz], li) => (
        <group key={`lamp-wreath-${li}`} position={[lx, 2.38, lz]}>
          <mesh
            rotation={[Math.PI / 2, 0, 0]}
            geometry={shared.wreathMiniGeo}
            material={shared.pineDeepMat}
          />
          <CrimsonBow
            position={[0, -0.05, lz < centerZ ? 0.26 : -0.26]}
            rotation={[0, lz < centerZ ? 0 : Math.PI, 0]}
            scale={0.55}
            velvetMat={shared.crimsonVelvetMat}
            goldMat={shared.goldMat}
          />
        </group>
      ))}

      {/* Twin Side-Lawn Snow-Frosted Mini Christmas Pines beside the Nave */}
      {[
        [2.2, 0.04, 23.35],
        [2.2, 0.04, 33.85],
      ].map(([px, py, pz], pi) => (
        <group key={`mini-pine-${pi}`} position={[px, py, pz]}>
          <mesh position={[0, 0.14, 0]} material={shared.crimsonVelvetMat}>
            <cylinderGeometry args={[0.38, 0.44, 0.28, 8]} />
          </mesh>
          <mesh
            position={[0, 0.72, 0]}
            geometry={shared.miniPineGeos[0]}
            material={shared.pineDeepMat}
            castShadow
          />
          <mesh
            position={[0, 1.32, 0]}
            geometry={shared.miniPineGeos[1]}
            material={shared.pineLushMat}
            castShadow
          />
          <mesh
            position={[0, 1.88, 0]}
            geometry={shared.miniPineGeos[2]}
            material={shared.pineDeepMat}
            castShadow
          />
          <MoravianStar
            position={[0, 2.36, 0]}
            scale={0.58}
            starMat={shared.starGlowMat}
            goldMat={shared.goldMat}
            cordLength={0}
          />
        </group>
      ))}

      {/* =====================================================================
          5. INSTANCED TWINKLING FAIRY LIGHTS, METALLIC BAUBLES & LIVE SNOWFALL
         ===================================================================== */}
      <instancedMesh
        ref={warmLightsARef}
        args={[shared.bulbGeo, shared.fairyGoldMat, instances.lightsA.length]}
      />
      <instancedMesh
        ref={warmLightsBRef}
        args={[shared.bulbGeo, shared.fairyWhiteMat, instances.lightsB.length]}
      />
      <instancedMesh
        ref={redBaublesRef}
        args={[shared.baubleGeo, shared.redBaubleMat, instances.reds.length]}
      />
      <instancedMesh
        ref={goldBaublesRef}
        args={[shared.baubleGeo, shared.goldMat, instances.golds.length]}
      />
      <instancedMesh
        ref={pearlBaublesRef}
        args={[
          shared.baubleGeo,
          shared.pearlBaubleMat,
          instances.pearls.length,
        ]}
      />
      <instancedMesh
        ref={snowRef}
        args={[shared.snowGeo, shared.snowCrystalMat, snowSeeds.length]}
        frustumCulled={false}
      />
    </group>
  );
});
