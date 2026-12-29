import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  type Group,
  type Material,
  type Mesh,
} from "three";

/** Sculpted delicate butterfly forewing + hindwing silhouette (hinged at X = 0!). */
function createButterflyWingGeometry(side: -1 | 1): ShapeGeometry {
  const s = new Shape();
  s.moveTo(0, 0.01);
  // Swept rounded upper forewing
  s.bezierCurveTo(
    side * 0.025,
    0.045,
    side * 0.075,
    0.055,
    side * 0.082,
    0.022,
  );
  s.bezierCurveTo(
    side * 0.075,
    -0.002,
    side * 0.042,
    -0.008,
    side * 0.036,
    -0.01,
  );
  // Delicate scalloped lower hindwing
  s.bezierCurveTo(
    side * 0.062,
    -0.022,
    side * 0.052,
    -0.052,
    side * 0.018,
    -0.046,
  );
  s.quadraticCurveTo(side * 0.004, -0.032, 0, -0.012);
  s.closePath();
  const geo = new ShapeGeometry(s, 8);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Graceful tapered gliding white European park dove wing (hinged cleanly at shoulder X = 0). */
function createDoveWingGeometry(side: -1 | 1): BufferGeometry {
  const seg = 5;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg; // 0 = body shoulder, 1 = graceful pointed wingtip
    const x = side * u * 0.34;
    const chord = Math.sin(Math.pow(u, 0.65) * Math.PI * 0.92 + 0.12) * 0.11;
    const zLead = 0.045 - u * 0.055;
    const zTrail = zLead - chord;
    const yArch = Math.sin(u * Math.PI) * 0.025;
    positions.push(x, yArch, zLead, x, yArch - 0.005, zTrail);
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

type ButterflySpec = {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  yBase: number;
  speed: number;
  phase: number;
  colorIdx: number;
  scale: number;
};

type DoveSpec = {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  altitude: number;
  speed: number;
  phase: number;
};

/**
 * Living European Park Wildlife bringing Jardin Royal to life:
 * - 12 animated 2-winged fluttering butterflies (Swallowtail gold, Cabbage white,
 *   Azure blue & Monarch amber) hovering playfully over rose parterres & lakeside
 *   wildflowers during daytime!
 * - 5 soaring white European park doves circling gracefully high above the Swan
 *   Lake, Oak canopy & La Victoire Monument with living flapping-and-gliding flight!
 */
export const ParkWildlife = memo(function ParkWildlife({
  night,
}: {
  night: boolean;
}) {
  const bflyRoots = useRef<(Group | null)[]>([]);
  const bflyWingL = useRef<(Mesh | null)[]>([]);
  const bflyWingR = useRef<(Mesh | null)[]>([]);
  const doveRoots = useRef<(Group | null)[]>([]);
  const doveWingL = useRef<(Mesh | null)[]>([]);
  const doveWingR = useRef<(Mesh | null)[]>([]);

  const butterflies = useMemo<ButterflySpec[]>(
    () => [
      // Hovering over the 4 Sunken Versailles Rose Garden Parterres
      {
        cx: 42.5,
        cz: 40.7,
        rx: 1.5,
        rz: 1.1,
        yBase: 1.15,
        speed: 0.9,
        phase: 0.4,
        colorIdx: 0,
        scale: 1.1,
      },
      {
        cx: 52.7,
        cz: 40.7,
        rx: 1.4,
        rz: 1.1,
        yBase: 1.2,
        speed: -0.82,
        phase: 1.9,
        colorIdx: 1,
        scale: 1.0,
      },
      {
        cx: 42.5,
        cz: 48.9,
        rx: 1.4,
        rz: 1.2,
        yBase: 1.18,
        speed: 0.86,
        phase: 3.1,
        colorIdx: 2,
        scale: 1.05,
      },
      {
        cx: 52.7,
        cz: 48.9,
        rx: 1.5,
        rz: 1.0,
        yBase: 1.12,
        speed: -0.92,
        phase: 4.5,
        colorIdx: 3,
        scale: 1.15,
      },
      // Fluttering around North Versailles Parterres & Swan Lake wildflowers
      {
        cx: 34.6,
        cz: 22.0,
        rx: 1.8,
        rz: 0.9,
        yBase: 1.25,
        speed: 0.78,
        phase: 0.8,
        colorIdx: 1,
        scale: 1.05,
      },
      {
        cx: 34.6,
        cz: 35.2,
        rx: 1.7,
        rz: 0.9,
        yBase: 1.22,
        speed: -0.85,
        phase: 2.3,
        colorIdx: 0,
        scale: 1.0,
      },
      {
        cx: 60.4,
        cz: 22.0,
        rx: 1.6,
        rz: 0.95,
        yBase: 1.28,
        speed: 0.88,
        phase: 3.7,
        colorIdx: 2,
        scale: 1.1,
      },
      {
        cx: 60.4,
        cz: 35.2,
        rx: 1.7,
        rz: 0.9,
        yBase: 1.2,
        speed: -0.76,
        phase: 5.1,
        colorIdx: 3,
        scale: 1.05,
      },
      // Drifting gently near West Rose Colonnade & South Obelisk flower rings
      {
        cx: 35.6,
        cz: 44.8,
        rx: 2.1,
        rz: 1.2,
        yBase: 1.65,
        speed: 0.72,
        phase: 1.2,
        colorIdx: 0,
        scale: 1.0,
      },
      {
        cx: 58.6,
        cz: 58.6,
        rx: 1.4,
        rz: 1.4,
        yBase: 1.22,
        speed: 0.84,
        phase: 2.8,
        colorIdx: 1,
        scale: 1.08,
      },
      {
        cx: 36.6,
        cz: 58.6,
        rx: 1.4,
        rz: 1.4,
        yBase: 1.18,
        speed: -0.8,
        phase: 4.2,
        colorIdx: 2,
        scale: 1.05,
      },
      {
        cx: 47.6,
        cz: 36.25,
        rx: 1.5,
        rz: 0.9,
        yBase: 1.85,
        speed: 0.75,
        phase: 5.7,
        colorIdx: 3,
        scale: 1.0,
      },
    ],
    [],
  );

  const doves = useMemo<DoveSpec[]>(
    () => [
      {
        cx: 47.6,
        cz: 34.0,
        rx: 11.5,
        rz: 14.0,
        altitude: 10.2,
        speed: 0.24,
        phase: 0.0,
      },
      {
        cx: 46.8,
        cz: 35.0,
        rx: 10.6,
        rz: 13.2,
        altitude: 10.8,
        speed: 0.24,
        phase: 0.42,
      },
      {
        cx: 49.0,
        cz: 48.0,
        rx: 10.2,
        rz: 13.5,
        altitude: 12.2,
        speed: -0.21,
        phase: 1.8,
      },
      {
        cx: 47.6,
        cz: 54.0,
        rx: 9.8,
        rz: 10.5,
        altitude: 11.5,
        speed: 0.23,
        phase: 3.4,
      },
      {
        cx: 45.2,
        cz: 29.0,
        rx: 11.0,
        rz: 9.5,
        altitude: 9.6,
        speed: -0.25,
        phase: 4.9,
      },
    ],
    [],
  );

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

    const bWingL = regGeo(createButterflyWingGeometry(1));
    const bWingR = regGeo(createButterflyWingGeometry(-1));
    const bBody = regGeo(new SphereGeometry(0.008, 6, 5));
    const dWingL = regGeo(createDoveWingGeometry(1));
    const dWingR = regGeo(createDoveWingGeometry(-1));
    const dBody = regGeo(new SphereGeometry(0.065, 8, 6));

    const bWingMats = [
      regMat(
        new MeshStandardMaterial({
          color: "#ffd352",
          emissive: "#6b4700",
          emissiveIntensity: 0.25,
          roughness: 0.45,
          side: DoubleSide,
        }),
      ),
      regMat(
        new MeshStandardMaterial({
          color: "#fffbf0",
          emissive: "#4a4438",
          emissiveIntensity: 0.2,
          roughness: 0.45,
          side: DoubleSide,
        }),
      ),
      regMat(
        new MeshStandardMaterial({
          color: "#82ccff",
          emissive: "#12426e",
          emissiveIntensity: 0.25,
          roughness: 0.42,
          side: DoubleSide,
        }),
      ),
      regMat(
        new MeshStandardMaterial({
          color: "#ff9b42",
          emissive: "#6b2b04",
          emissiveIntensity: 0.26,
          roughness: 0.45,
          side: DoubleSide,
        }),
      ),
    ];
    const bBodyMat = regMat(
      new MeshStandardMaterial({ color: "#261f1c", roughness: 0.7 }),
    );
    const doveMat = regMat(
      new MeshStandardMaterial({
        color: "#faf8f4",
        emissive: "#47443e",
        emissiveIntensity: 0.16,
        roughness: 0.52,
        side: DoubleSide,
      }),
    );

    return {
      geos,
      mats,
      bWingL,
      bWingR,
      bBody,
      dWingL,
      dWingR,
      dBody,
      bWingMats,
      bBodyMat,
      doveMat,
    };
  }, []);
  useEffect(() => {
    shared.doveMat.emissiveIntensity = night ? 0.1 : 0.16;
  }, [night, shared]);

  useEffect(
    () => () => {
      shared.geos.forEach((g) => g.dispose());
      shared.mats.forEach((m) => m.dispose());
    },
    [shared],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;

    if (!night) {
      for (let i = 0; i < butterflies.length; i++) {
        const b = butterflies[i];
        const root = bflyRoots.current[i];
        if (!root) continue;
        const a = t * b.speed + b.phase;
        const x = b.cx + Math.cos(a) * b.rx;
        const z = b.cz + Math.sin(a * 2) * (b.rz * 0.65);
        const vx = -Math.sin(a) * b.rx * b.speed;
        const vz = Math.cos(a * 2) * (b.rz * 0.65) * b.speed * 2;
        const y =
          b.yBase +
          Math.sin(t * 2.8 + b.phase) * 0.24 +
          Math.sin(t * 6.4 + i) * 0.05;
        root.position.set(x, y, z);
        root.rotation.y = Math.atan2(vx, vz);
        root.rotation.x = Math.cos(t * 2.8 + b.phase) * 0.18;

        // Crisp playful butterfly double-wing flutter
        const flap = Math.sin(t * 16.5 + b.phase * 4.0) * 0.95;
        const wL = bflyWingL.current[i];
        const wR = bflyWingR.current[i];
        if (wL) wL.rotation.z = flap;
        if (wR) wR.rotation.z = -flap;
      }
    }

    // 5 Soaring White European Park Doves alternating graceful wingbeats & thermal glides!
    for (let i = 0; i < doves.length; i++) {
      const d = doves[i];
      const root = doveRoots.current[i];
      if (!root) continue;
      const a = t * d.speed + d.phase;
      const x = d.cx + Math.cos(a) * d.rx;
      const z = d.cz + Math.sin(a) * d.rz;
      const vx = -Math.sin(a) * d.rx * d.speed;
      const vz = Math.cos(a) * d.rz * d.speed;
      const glideMod = Math.sin(t * 0.55 + d.phase) > -0.15 ? 1 : 0.18;
      const flap = Math.sin(t * 7.8 + d.phase * 3) * 0.58 * glideMod + 0.14;
      const y = d.altitude + Math.sin(t * 0.65 + d.phase) * 0.75;

      root.position.set(x, y, z);
      root.rotation.y = Math.atan2(vx, vz);
      root.rotation.z = d.speed > 0 ? 0.18 : -0.18;

      const wL = doveWingL.current[i];
      const wR = doveWingR.current[i];
      if (wL) wL.rotation.z = flap;
      if (wR) wR.rotation.z = -flap;
    }
  });

  return (
    <group name="EuropeanParkWildlife" userData={{ mapExclude: true }}>
      {/* Daytime Fluttering Park Butterflies */}
      <group visible={!night}>
        {butterflies.map((b, i) => {
          const mat = shared.bWingMats[b.colorIdx];
          return (
            <group
              key={`bfly-${i}`}
              ref={(el) => {
                bflyRoots.current[i] = el;
              }}
              position={[b.cx, b.yBase, b.cz]}
              scale={b.scale}
            >
              <mesh
                scale={[0.5, 0.6, 2.4]}
                geometry={shared.bBody}
                material={shared.bBodyMat}
              />
              <mesh
                ref={(el) => {
                  bflyWingL.current[i] = el;
                }}
                geometry={shared.bWingL}
                material={mat}
              />
              <mesh
                ref={(el) => {
                  bflyWingR.current[i] = el;
                }}
                geometry={shared.bWingR}
                material={mat}
              />
            </group>
          );
        })}
      </group>

      {/* Soaring White European Park Doves */}
      {doves.map((d, i) => (
        <group
          key={`dove-${i}`}
          ref={(el) => {
            doveRoots.current[i] = el;
          }}
          position={[d.cx, d.altitude, d.cz]}
        >
          <mesh
            scale={[0.72, 0.68, 2.15]}
            geometry={shared.dBody}
            material={shared.doveMat}
          />
          <mesh
            position={[0, 0.01, -0.16]}
            rotation={[0.08, 0, 0]}
            scale={[1.4, 0.14, 1.3]}
            geometry={shared.dBody}
            material={shared.doveMat}
          />
          <mesh
            ref={(el) => {
              doveWingL.current[i] = el;
            }}
            position={[0.03, 0.01, 0.02]}
            geometry={shared.dWingL}
            material={shared.doveMat}
          />
          <mesh
            ref={(el) => {
              doveWingR.current[i] = el;
            }}
            position={[-0.03, 0.01, 0.02]}
            geometry={shared.dWingR}
            material={shared.doveMat}
          />
        </group>
      ))}
    </group>
  );
});
