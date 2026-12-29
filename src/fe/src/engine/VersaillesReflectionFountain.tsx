import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Path,
  Quaternion,
  RingGeometry,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Mesh,
} from "three";
import type { CathedralTextureSet } from "./cathedralTextures";

function createCircularPoolWallGeometry(
  innerR: number,
  outerR: number,
  height: number,
): ExtrudeGeometry {
  const outer = new Shape();
  outer.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  outer.holes.push(hole);

  const geo = new ExtrudeGeometry(outer, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 28,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createParabolicJet(
  angle: number,
  r0: number,
  y0: number,
  r1: number,
  y1: number,
  lift: number,
  radius: number,
): TubeGeometry {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const pts: Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const r = r0 + (r1 - r0) * t;
    const y = y0 + (y1 - y0) * t + 4 * lift * t * (1 - t);
    pts.push(new Vector3(cos * r, y, sin * r));
  }
  return new TubeGeometry(new CatmullRomCurve3(pts), 16, radius, 6, false);
}

type FountainDrop = {
  kind: "crown" | "tier" | "rim";
  angle: number;
  phase: number;
  period: number;
  spread: number;
  size: number;
};

function createDropSeeds(): FountainDrop[] {
  const list: FountainDrop[] = [];
  let s = 71042;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 32; i++) {
    list.push({
      kind: "crown",
      angle: rand() * Math.PI * 2,
      phase: rand(),
      period: 0.58 + rand() * 0.24,
      spread: 0.22 + rand() * 0.34,
      size: 0.011 + rand() * 0.011,
    });
  }
  for (let i = 0; i < 40; i++) {
    list.push({
      kind: "tier",
      angle: (Math.floor(i / 5) / 8) * Math.PI * 2 + (rand() - 0.5) * 0.14,
      phase: rand(),
      period: 0.56 + rand() * 0.2,
      spread: 1.38 + rand() * 0.18,
      size: 0.012 + rand() * 0.01,
    });
  }
  for (let i = 0; i < 24; i++) {
    list.push({
      kind: "rim",
      angle: (Math.floor(i / 6) / 4) * Math.PI * 2 + Math.PI / 4,
      phase: rand(),
      period: 0.62 + rand() * 0.18,
      spread: 0.72 + rand() * 0.16,
      size: 0.01 + rand() * 0.01,
    });
  }
  return list;
}

/**
 * Realistic Versailles Sunken Rose Garden Circular Reflection Fountain:
 * - True hollow circular carved marble pool with dark-teal depth & wide seating coping.
 * - Dual counter-rotating shimmering caustic water layers + expanding impact ripple rings.
 * - Central aerated crown plume, 8 parabolic UV-scrolling chalice overflow arcs,
 *   4 inward bronze rim spigot jets & 76 live gravity-driven sparkling droplets.
 */
export const VersaillesReflectionFountain = memo(
  function VersaillesReflectionFountain({
    position,
    night,
    textures,
  }: {
    position: [number, number, number];
    night: boolean;
    textures: CathedralTextureSet;
  }) {
    const dropletsRef = useRef<InstancedMesh>(null);
    const poolARef = useRef<Mesh>(null);
    const poolBRef = useRef<Mesh>(null);
    const crestRef = useRef<Mesh>(null);
    const rippleARefs = useRef<(Mesh | null)[]>([]);
    const rippleBRefs = useRef<(Mesh | null)[]>([]);

    const seeds = useMemo(() => createDropSeeds(), []);

    const streamTex = useMemo(() => {
      const t = textures.waterStreamMap.clone();
      t.needsUpdate = true;
      t.repeat.set(2.0, 1.0);
      return t;
    }, [textures.waterStreamMap]);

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

      const basinWallGeo = regGeo(
        createCircularPoolWallGeometry(1.86, 2.16, 0.56),
      );
      const copingRimGeo = regGeo(
        createCircularPoolWallGeometry(1.8, 2.26, 0.1),
      );
      const plumeGeo = regGeo(createParabolicJet(0, 0, 2.28, 0, 3.05, 0, 0.04));
      const tierArcGeos = Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * Math.PI * 2;
        return regGeo(
          createParabolicJet(a, 0.88, 1.56, 1.42, 0.52, 0.24, 0.02),
        );
      });
      const rimArcGeos = Array.from({ length: 4 }, (_, k) => {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        return regGeo(
          createParabolicJet(a, 1.82, 0.62, 0.78, 0.52, 0.72, 0.017),
        );
      });
      const dropletGeo = regGeo(new SphereGeometry(1, 6, 5));
      const rippleGeo = regGeo(new RingGeometry(0.11, 0.16, 16));
      rippleGeo.rotateX(-Math.PI / 2);
      const spigotGeo = regGeo(new CylinderGeometry(0.03, 0.044, 0.22, 8));

      const stoneMainMat = regMat(
        new MeshStandardMaterial({
          map: textures.limestoneMap,
          bumpMap: textures.limestoneBump,
          bumpScale: 0.032,
          roughness: 0.78,
        }),
      );
      const marbleMat = regMat(
        new MeshStandardMaterial({
          color: "#f6f0e4",
          bumpMap: textures.limestoneBump,
          bumpScale: 0.02,
          roughness: 0.66,
        }),
      );
      const bedMat = regMat(
        new MeshStandardMaterial({ color: "#124c5e", roughness: 0.48 }),
      );
      const bronzeMat = regMat(
        new MeshStandardMaterial({
          color: "#7f5d30",
          roughness: 0.35,
          metalness: 0.78,
        }),
      );
      const goldMat = regMat(
        new MeshStandardMaterial({
          color: "#e6c057",
          roughness: 0.24,
          metalness: 0.88,
        }),
      );
      const poolBaseMat = regMat(
        new MeshStandardMaterial({
          map: textures.waterSurfaceMap,
          bumpMap: textures.waterSurfaceBump,
          bumpScale: 0.032,
          color: "#2c7a89",
          emissive: "#0d3b47",
          emissiveIntensity: 0.06,
          roughness: 0.07,
          metalness: 0.28,
          transparent: true,
          opacity: 0.88,
        }),
      );
      const poolShimmerMat = regMat(
        new MeshStandardMaterial({
          map: textures.waterSurfaceMap,
          color: "#bfe7ef",
          emissive: "#4ca2b5",
          emissiveIntensity: 0.05,
          roughness: 0.05,
          metalness: 0.28,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        }),
      );
      const streamMat = regMat(
        new MeshStandardMaterial({
          map: streamTex,
          color: "#e8f6fa",
          emissive: "#a8dbe6",
          emissiveIntensity: 0.12,
          roughness: 0.1,
          transparent: true,
          opacity: 0.66,
          depthWrite: false,
        }),
      );
      const dropletMat = regMat(
        new MeshStandardMaterial({
          color: "#edf9fc",
          emissive: "#b8e4f0",
          emissiveIntensity: 0.12,
          roughness: 0.12,
          transparent: true,
          opacity: 0.56,
          depthWrite: false,
        }),
      );
      const rippleMatA = regMat(
        new MeshStandardMaterial({
          color: "#e8f8fc",
          emissive: "#c4e8f0",
          emissiveIntensity: 0.06,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        }),
      );
      const rippleMatB = rippleMatA.clone();
      mats.push(rippleMatB);

      return {
        geos,
        mats,
        basinWallGeo,
        copingRimGeo,
        plumeGeo,
        tierArcGeos,
        rimArcGeos,
        dropletGeo,
        rippleGeo,
        spigotGeo,
        stoneMainMat,
        marbleMat,
        bedMat,
        bronzeMat,
        goldMat,
        poolBaseMat,
        poolShimmerMat,
        streamMat,
        dropletMat,
        rippleMatA,
        rippleMatB,
      };
    }, [textures, streamTex]);
    useEffect(() => {
      shared.poolBaseMat.emissiveIntensity = night ? 0.3 : 0.06;
      shared.poolShimmerMat.emissiveIntensity = night ? 0.24 : 0.05;
      shared.streamMat.emissive.set(night ? "#6dc8e6" : "#a8dbe6");
      shared.streamMat.emissiveIntensity = night ? 0.52 : 0.12;
      shared.dropletMat.emissive.set(night ? "#88d4ed" : "#b8e4f0");
      shared.dropletMat.emissiveIntensity = night ? 0.55 : 0.12;
      shared.rippleMatA.emissive.set(night ? "#7cd2eb" : "#c4e8f0");
      shared.rippleMatA.emissiveIntensity = night ? 0.36 : 0.06;
    }, [night, shared]);

    useEffect(
      () => () => {
        shared.geos.forEach((g) => g.dispose());
        shared.mats.forEach((m) => m.dispose());
      },
      [shared],
    );

    useEffect(() => () => streamTex.dispose(), [streamTex]);

    const scratch = useMemo(
      () => ({
        mat: new Matrix4(),
        pos: new Vector3(),
        vel: new Vector3(),
        quat: new Quaternion(),
        sc: new Vector3(),
        up: new Vector3(0, 1, 0),
      }),
      [],
    );

    const splashPoints = useMemo(
      () =>
        Array.from({ length: 8 }, (_, k) => {
          const a = (k / 8) * Math.PI * 2;
          return [Math.cos(a) * 1.42, 0.535, Math.sin(a) * 1.42] as const;
        }),
      [],
    );

    useFrame(({ clock }, delta) => {
      const dt = Math.min(delta, 0.05);
      const t = clock.elapsedTime;
      streamTex.offset.x -= dt * 2.25;

      if (poolARef.current) poolARef.current.rotation.y = t * 0.24;
      if (poolBRef.current) poolBRef.current.rotation.y = -t * 0.32;
      if (crestRef.current) {
        const p = 0.88 + Math.sin(t * 9.0) * 0.14;
        crestRef.current.scale.set(p, 0.9 + Math.cos(t * 11.0) * 0.16, p);
      }

      const pA = (t * 0.88) % 1;
      const scA = 0.42 + pA * 1.38;
      rippleARefs.current.forEach((m) => m && m.scale.set(scA, 1, scA));
      shared.rippleMatA.opacity =
        Math.sin(pA * Math.PI) * (1 - pA * 0.5) * 0.32;

      const pB = (t * 0.88 + 0.5) % 1;
      const scB = 0.42 + pB * 1.38;
      rippleBRefs.current.forEach((m) => m && m.scale.set(scB, 1, scB));
      shared.rippleMatB.opacity =
        Math.sin(pB * Math.PI) * (1 - pB * 0.5) * 0.32;

      const inst = dropletsRef.current;
      if (inst) {
        const { mat, pos, vel, quat, sc, up } = scratch;
        for (let i = 0; i < seeds.length; i++) {
          const s = seeds[i];
          const u = (t / s.period + s.phase) % 1;
          const cos = Math.cos(s.angle);
          const sin = Math.sin(s.angle);
          let r = 0;
          let y = 0;
          let vr = 0;
          let vy = 0;

          if (s.kind === "crown") {
            r = s.spread * u;
            y = 2.32 + 4.0 * 0.88 * u * (1 - u) - 0.72 * u;
            vr = s.spread / s.period;
            vy = (4.0 * 0.88 * (1 - 2 * u) - 0.72) / s.period;
          } else if (s.kind === "tier") {
            r = 0.88 + (s.spread - 0.88) * u;
            y = 1.56 - 1.04 * u + 4.0 * 0.28 * u * (1 - u);
            vr = (s.spread - 0.88) / s.period;
            vy = (-1.04 + 4.0 * 0.28 * (1 - 2 * u)) / s.period;
          } else {
            r = 1.82 + (s.spread - 1.82) * u;
            y = 0.62 - 0.1 * u + 4.0 * 0.74 * u * (1 - u);
            vr = (s.spread - 1.82) / s.period;
            vy = (-0.1 + 4.0 * 0.74 * (1 - 2 * u)) / s.period;
          }

          pos.set(cos * r, y, sin * r);
          vel.set(cos * vr, vy, sin * vr);
          const speed = vel.length();
          if (speed > 0.001) {
            vel.multiplyScalar(1 / speed);
            quat.setFromUnitVectors(up, vel);
          } else {
            quat.identity();
          }
          const env = Math.sin(u * Math.PI);
          const rad = s.size * (0.45 + env * 0.75);
          sc.set(rad, rad * Math.min(2.4, 1 + speed * 0.22), rad);
          mat.compose(pos, quat, sc);
          inst.setMatrixAt(i, mat);
        }
        inst.instanceMatrix.needsUpdate = true;
      }
    });

    return (
      <group name="VersaillesReflectionFountain" position={position}>
        {/* Stepped circular stone apron + hollow carved marble pool wall & wide coping rim */}
        <mesh
          position={[0, 0.06, 0]}
          material={shared.stoneMainMat}
          receiveShadow
        >
          <cylinderGeometry args={[2.32, 2.4, 0.12, 24]} />
        </mesh>
        <mesh
          geometry={shared.basinWallGeo}
          material={shared.stoneMainMat}
          castShadow
          receiveShadow
        />
        <mesh
          position={[0, 0.55, 0]}
          geometry={shared.copingRimGeo}
          material={shared.marbleMat}
          castShadow
        />
        {/* Recessed deep emerald-turquoise basin floor */}
        <mesh position={[0, 0.12, 0]} material={shared.bedMat} receiveShadow>
          <cylinderGeometry args={[1.92, 1.92, 0.08, 24]} />
        </mesh>
        {/* Dual Counter-Rotating Shimmering Pool Water Surfaces */}
        <mesh
          ref={poolARef}
          position={[0, 0.5, 0]}
          material={shared.poolBaseMat}
        >
          <cylinderGeometry args={[1.88, 1.88, 0.04, 24]} />
        </mesh>
        <mesh
          ref={poolBRef}
          position={[0, 0.52, 0]}
          material={shared.poolShimmerMat}
        >
          <cylinderGeometry args={[1.86, 1.86, 0.02, 24]} />
        </mesh>

        {/* 4 Classical Bronze Rim Spigots arcing inward */}
        {[0, 1, 2, 3].map((k) => {
          const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
          return (
            <group
              key={`vspig-${k}`}
              position={[Math.cos(a) * 1.88, 0.62, Math.sin(a) * 1.88]}
              rotation={[0, -a + Math.PI / 2, 0]}
            >
              <mesh
                rotation={[-Math.PI / 3, 0, 0]}
                geometry={shared.spigotGeo}
                material={shared.bronzeMat}
              />
            </group>
          );
        })}

        {/* Classical Fluted Marble Pedestal, Sculpted Chalice & Golden Crown Finial */}
        <mesh position={[0, 0.86, 0]} material={shared.marbleMat} castShadow>
          <cylinderGeometry args={[0.26, 0.42, 1.38, 12]} />
        </mesh>
        <mesh position={[0, 1.5, 0]} material={shared.marbleMat} castShadow>
          <cylinderGeometry args={[0.96, 0.42, 0.24, 16]} />
        </mesh>
        <mesh position={[0, 1.58, 0]} material={shared.poolBaseMat}>
          <cylinderGeometry args={[0.88, 0.88, 0.03, 18]} />
        </mesh>
        <mesh position={[0, 1.94, 0]} material={shared.marbleMat} castShadow>
          <cylinderGeometry args={[0.16, 0.24, 0.72, 10]} />
        </mesh>
        <mesh position={[0, 2.28, 0]} material={shared.goldMat}>
          <sphereGeometry args={[0.14, 10, 8]} />
        </mesh>

        {/* Continuous UV-Scrolling Parabolic Water Arcs & Crown Plume */}
        <mesh geometry={shared.plumeGeo} material={shared.streamMat} />
        <mesh
          ref={crestRef}
          position={[0, 3.05, 0]}
          material={shared.dropletMat}
        >
          <sphereGeometry args={[0.045, 7, 6]} />
        </mesh>
        {shared.tierArcGeos.map((geo, i) => (
          <mesh key={`vt-${i}`} geometry={geo} material={shared.streamMat} />
        ))}
        {shared.rimArcGeos.map((geo, i) => (
          <mesh key={`vr-${i}`} geometry={geo} material={shared.streamMat} />
        ))}

        {/* Expanding White Foam Splash Ripples */}
        {splashPoints.map(([rx, ry, rz], i) => (
          <mesh
            key={`vra-${i}`}
            ref={(el) => {
              rippleARefs.current[i] = el;
            }}
            position={[rx, ry, rz]}
            geometry={shared.rippleGeo}
            material={shared.rippleMatA}
          />
        ))}
        {splashPoints.map(([rx, ry, rz], i) => (
          <mesh
            key={`vrb-${i}`}
            ref={(el) => {
              rippleBRefs.current[i] = el;
            }}
            position={[rx, ry + 0.003, rz]}
            geometry={shared.rippleGeo}
            material={shared.rippleMatB}
          />
        ))}

        {/* 76 Live Gravity-Simulated Sparkling Water Droplets */}
        <instancedMesh
          ref={dropletsRef}
          args={[shared.dropletGeo, shared.dropletMat, seeds.length]}
          frustumCulled={false}
        />
      </group>
    );
  },
);
