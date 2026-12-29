import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BoxGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
  type Mesh,
} from "three";
import type { CathedralTextureSet } from "./cathedralTextures";

type DropletKind = "crown" | "upper" | "cascade" | "rim" | "splash";

type DropletSeed = {
  kind: DropletKind;
  angle: number;
  phase: number;
  period: number;
  spread: number;
  size: number;
};

/**
 * Builds a smooth physical parabolic water trajectory tube from start radius/y
 * through a gravity arc to landing radius/y at azimuth `angle`.
 */
function createParabolicStreamGeometry(
  angle: number,
  r0: number,
  y0: number,
  r1: number,
  y1: number,
  arcLift: number,
  radius: number,
  tubularSegments = 20,
): TubeGeometry {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const pts: Vector3[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = r0 + (r1 - r0) * t;
    // Quadratic projectile height: linear interpolation + parabolic apex lift
    const y = y0 + (y1 - y0) * t + 4 * arcLift * t * (1 - t);
    pts.push(new Vector3(cos * r, y, sin * r));
  }
  const curve = new CatmullRomCurve3(pts);
  return new TubeGeometry(curve, tubularSegments, radius, 6, false);
}

/**
 * Builds a continuous curved parabolic waterfall sheet (LatheGeometry) pouring
 * smoothly over the middle marble bowl rim down into the lower basin.
 */
function createWaterfallVeilGeometry(
  rTop: number,
  yTop: number,
  rBot: number,
  yBot: number,
  outwardBow: number,
): LatheGeometry {
  const profile: Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Gravity curve: water leaves horizontally then plunges steeper downward
    const r =
      rTop +
      (rBot - rTop) * Math.pow(t, 0.72) +
      outwardBow * Math.sin(t * Math.PI);
    const y = yTop - (yTop - yBot) * Math.pow(t, 1.48);
    profile.push(new Vector2(r, y));
  }
  return new LatheGeometry(profile, 32);
}

/** Deterministic droplet particle bank (240 live ballistic drops in 1 InstancedMesh). */
function createDropletSeeds(): DropletSeed[] {
  const seeds: DropletSeed[] = [];
  let state = 1337;
  const rand = () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };

  // 56 crown geyser spray droplets leaping from the top nozzle & arcing into upper bowl
  for (let i = 0; i < 56; i++) {
    seeds.push({
      kind: "crown",
      angle: rand() * Math.PI * 2,
      phase: rand(),
      period: 0.62 + rand() * 0.28,
      spread: 0.14 + rand() * 0.24,
      size: 0.022 + rand() * 0.022,
    });
  }
  // 48 upper bowl spill drops arcing into middle bowl
  for (let i = 0; i < 48; i++) {
    seeds.push({
      kind: "upper",
      angle: (Math.floor(i / 6) / 8) * Math.PI * 2 + (rand() - 0.5) * 0.16,
      phase: rand(),
      period: 0.52 + rand() * 0.2,
      spread: 0.58 + rand() * 0.18,
      size: 0.022 + rand() * 0.018,
    });
  }
  // 64 middle cascade falling water beads plunging into the lower basin
  for (let i = 0; i < 64; i++) {
    seeds.push({
      kind: "cascade",
      angle: rand() * Math.PI * 2,
      phase: rand(),
      period: 0.56 + rand() * 0.24,
      spread: 1.18 + rand() * 0.18,
      size: 0.024 + rand() * 0.022,
    });
  }
  // 36 outer bronze-spigot inward jet mist drops
  for (let i = 0; i < 36; i++) {
    seeds.push({
      kind: "rim",
      angle: (Math.floor(i / 4.5) / 8) * Math.PI * 2 + (rand() - 0.5) * 0.08,
      phase: rand(),
      period: 0.68 + rand() * 0.18,
      spread: 0.54 + rand() * 0.14,
      size: 0.02 + rand() * 0.018,
    });
  }
  // 40 leaping frothy white splash beads bouncing right off the basin impact rings
  for (let i = 0; i < 40; i++) {
    seeds.push({
      kind: "splash",
      angle: rand() * Math.PI * 2,
      phase: rand(),
      period: 0.42 + rand() * 0.26,
      spread:
        i % 2 === 0
          ? 1.24 + (rand() - 0.5) * 0.18
          : 0.62 + (rand() - 0.5) * 0.16,
      size: 0.02 + rand() * 0.024,
    });
  }
  return seeds;
}

/**
 * Realistic multi-tier European marble Cathedral Fountain featuring:
 * - True recessed octagonal limestone basin with dark turquoise mosaic pool depth,
 *   beveled coping slabs, 8 bronze rim water spigots, and 4 festive rim lanterns.
 * - Animated dual-layer rippling caustic water surfaces + expanding foam splash rings.
 * - 4 continuous UV-scrolled parabolic water arc layers (central aerated plume,
 *   8 upper crown jets, 12 middle waterfall streams + curved waterfall veil, and
 *   8 inward-arching bronze rim jets).
 * - 244 live gravity-simulated water droplets & leaping splash beads rendered in
 *   one single high-performance InstancedMesh draw call.
 */
export const CathedralFountain = memo(function CathedralFountain({
  position,
  night,
  textures,
}: {
  position: [number, number, number];
  night: boolean;
  textures: CathedralTextureSet;
}) {
  const dropletsRef = useRef<InstancedMesh>(null);
  const poolLayerARef = useRef<Mesh>(null);
  const poolLayerBRef = useRef<Mesh>(null);
  const midPoolRef = useRef<Mesh>(null);
  const topPoolRef = useRef<Mesh>(null);
  const apexCrestRef = useRef<Mesh>(null);
  const rippleRefs0 = useRef<(Mesh | null)[]>([]);
  const rippleRefs1 = useRef<(Mesh | null)[]>([]);
  const rippleRefs2 = useRef<(Mesh | null)[]>([]);
  const candleFlameRefs = useRef<(Mesh | null)[]>([]);

  const seeds = useMemo(() => createDropletSeeds(), []);

  // Cloned texture handles sharing the same GPU canvas image for independent UV scrolling
  const animatedTex = useMemo(() => {
    const fastStream = textures.waterStreamMap.clone();
    fastStream.needsUpdate = true;
    fastStream.repeat.set(2.4, 1.0);

    const cascadeStream = textures.waterStreamMap.clone();
    cascadeStream.needsUpdate = true;
    cascadeStream.repeat.set(2.0, 1.0);

    const veilStream = textures.waterStreamMap.clone();
    veilStream.needsUpdate = true;
    veilStream.repeat.set(1.8, 3.2);
    veilStream.rotation = Math.PI / 2;

    return { fastStream, cascadeStream, veilStream };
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

    // Parabolic flowing water stream geometries
    const centralPlumeGeos = Array.from({ length: 6 }, (_, i) => {
      const ang = (i / 6) * Math.PI * 2;
      return regGeo(
        createParabolicStreamGeometry(
          ang,
          0.02,
          2.64,
          0.34,
          2.44,
          0.96,
          0.028,
          18,
        ),
      );
    });
    const centralCoreGeo = regGeo(
      createParabolicStreamGeometry(0, 0.0, 2.62, 0.0, 3.66, 0.0, 0.056, 12),
    );
    const upperArcGeos = Array.from({ length: 8 }, (_, i) => {
      const ang = (i / 8) * Math.PI * 2;
      return regGeo(
        createParabolicStreamGeometry(
          ang,
          0.38,
          2.44,
          0.72,
          1.66,
          0.36,
          0.026,
          18,
        ),
      );
    });
    const middleCascadeGeos = Array.from({ length: 12 }, (_, i) => {
      const ang = (i / 12) * Math.PI * 2;
      return regGeo(
        createParabolicStreamGeometry(
          ang,
          0.89,
          1.66,
          1.24,
          0.64,
          0.14,
          0.028,
          18,
        ),
      );
    });
    const rimJetGeos = Array.from({ length: 8 }, (_, i) => {
      const ang = ((i + 0.5) / 8) * Math.PI * 2;
      return regGeo(
        createParabolicStreamGeometry(
          ang,
          1.48,
          0.73,
          0.62,
          0.64,
          0.78,
          0.024,
          20,
        ),
      );
    });
    const waterfallVeilGeo = regGeo(
      createWaterfallVeilGeometry(0.91, 1.65, 1.23, 0.64, 0.09),
    );
    const upperVeilGeo = regGeo(
      createWaterfallVeilGeometry(0.45, 2.43, 0.67, 1.66, 0.05),
    );

    const dropletGeo = regGeo(new SphereGeometry(1, 7, 6));
    const rippleRingGeo = regGeo(new RingGeometry(0.11, 0.16, 18));
    rippleRingGeo.rotateX(-Math.PI / 2);
    const rimSegmentGeo = regGeo(new BoxGeometry(1.42, 0.72, 0.28));
    const copingSegmentGeo = regGeo(new BoxGeometry(1.54, 0.12, 0.38));
    const spigotGeo = regGeo(new CylinderGeometry(0.032, 0.046, 0.22, 8));

    // Marble & bronze materials
    const stoneMainMat = regMat(
      new MeshStandardMaterial({
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.035,
        roughness: 0.78,
      }),
    );
    const stoneLightMat = regMat(
      new MeshStandardMaterial({
        color: "#f5efe2",
        bumpMap: textures.limestoneBump,
        bumpScale: 0.02,
        roughness: 0.7,
      }),
    );
    const basinFloorMat = regMat(
      new MeshStandardMaterial({
        color: "#14495e",
        roughness: 0.45,
        metalness: 0.1,
      }),
    );
    const bronzeMat = regMat(
      new MeshStandardMaterial({
        color: "#805e32",
        roughness: 0.36,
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
    const ironMat = regMat(
      new MeshStandardMaterial({
        color: "#1b2126",
        roughness: 0.42,
        metalness: 0.76,
      }),
    );

    // Realistic flowing water materials
    const poolBaseMat = regMat(
      new MeshStandardMaterial({
        map: textures.waterSurfaceMap,
        bumpMap: textures.waterSurfaceBump,
        bumpScale: 0.035,
        color: "#6ad1ea",
        emissive: "#156480",
        emissiveIntensity: 0.22,
        roughness: 0.07,
        metalness: 0.18,
        transparent: true,
        opacity: 0.88,
      }),
    );
    const poolShimmerMat = regMat(
      new MeshStandardMaterial({
        map: textures.waterSurfaceMap,
        color: "#dcf8ff",
        emissive: "#7bdfff",
        emissiveIntensity: 0.2,
        roughness: 0.05,
        metalness: 0.22,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    const fastStreamMat = regMat(
      new MeshStandardMaterial({
        map: animatedTex.fastStream,
        color: "#effcff",
        emissive: "#b8f0ff",
        emissiveIntensity: 0.34,
        roughness: 0.08,
        metalness: 0.1,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      }),
    );
    const cascadeStreamMat = regMat(
      new MeshStandardMaterial({
        map: animatedTex.cascadeStream,
        color: "#e6faff",
        emissive: "#a8ecff",
        emissiveIntensity: 0.3,
        roughness: 0.1,
        metalness: 0.1,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
      }),
    );
    const waterfallVeilMat = regMat(
      new MeshStandardMaterial({
        map: animatedTex.veilStream,
        color: "#daf6ff",
        emissive: "#9be4fa",
        emissiveIntensity: 0.2,
        roughness: 0.1,
        transparent: true,
        opacity: 0.48,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
    const dropletMat = regMat(
      new MeshStandardMaterial({
        color: "#f4fdff",
        emissive: "#ccf4ff",
        emissiveIntensity: 0.42,
        roughness: 0.08,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    const rippleMat0 = regMat(
      new MeshStandardMaterial({
        color: "#ffffff",
        emissive: "#b5efff",
        emissiveIntensity: 0.3,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    const rippleMat1 = rippleMat0.clone();
    mats.push(rippleMat1);
    const rippleMat2 = rippleMat0.clone();
    mats.push(rippleMat2);

    const lanternGlassMat = regMat(
      new MeshStandardMaterial({
        color: "#fff2cc",
        emissive: "#ffbe55",
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.72,
        roughness: 0.18,
      }),
    );
    const flameMat = regMat(
      new MeshStandardMaterial({
        color: "#fff8d6",
        emissive: "#ffae34",
        emissiveIntensity: 1.4,
        roughness: 0.2,
      }),
    );

    return {
      geos,
      mats,
      centralPlumeGeos,
      centralCoreGeo,
      upperArcGeos,
      middleCascadeGeos,
      rimJetGeos,
      waterfallVeilGeo,
      upperVeilGeo,
      dropletGeo,
      rippleRingGeo,
      rimSegmentGeo,
      copingSegmentGeo,
      spigotGeo,
      stoneMainMat,
      stoneLightMat,
      basinFloorMat,
      bronzeMat,
      goldMat,
      ironMat,
      poolBaseMat,
      poolShimmerMat,
      fastStreamMat,
      cascadeStreamMat,
      waterfallVeilMat,
      dropletMat,
      rippleMat0,
      rippleMat1,
      rippleMat2,
      lanternGlassMat,
      flameMat,
    };
  }, [textures, animatedTex]);
  useEffect(() => {
    shared.poolBaseMat.emissiveIntensity = night ? 0.58 : 0.22;
    shared.poolShimmerMat.emissiveIntensity = night ? 0.55 : 0.2;
    shared.fastStreamMat.emissive.set(night ? "#88e0ff" : "#b8f0ff");
    shared.fastStreamMat.emissiveIntensity = night ? 0.72 : 0.34;
    shared.cascadeStreamMat.emissive.set(night ? "#7cd9ff" : "#a8ecff");
    shared.cascadeStreamMat.emissiveIntensity = night ? 0.65 : 0.3;
    shared.waterfallVeilMat.emissive.set(night ? "#6bd2f8" : "#9be4fa");
    shared.waterfallVeilMat.emissiveIntensity = night ? 0.45 : 0.2;
    shared.dropletMat.emissive.set(night ? "#9ce8ff" : "#ccf4ff");
    shared.dropletMat.emissiveIntensity = night ? 0.88 : 0.42;
    shared.rippleMat0.emissiveIntensity = night ? 0.7 : 0.3;
    shared.lanternGlassMat.emissiveIntensity = night ? 1.85 : 0.55;
    shared.flameMat.emissiveIntensity = night ? 3.2 : 1.4;
  }, [night, shared]);

  useEffect(
    () => () => {
      shared.geos.forEach((g) => g.dispose());
      shared.mats.forEach((m) => m.dispose());
    },
    [shared],
  );

  useEffect(
    () => () => {
      animatedTex.fastStream.dispose();
      animatedTex.cascadeStream.dispose();
      animatedTex.veilStream.dispose();
    },
    [animatedTex],
  );

  // Reusable scratch math objects so useFrame allocates ZERO heap objects per frame
  const scratch = useMemo(
    () => ({
      mat: new Matrix4(),
      pos: new Vector3(),
      vel: new Vector3(),
      quat: new Quaternion(),
      scale: new Vector3(),
      up: new Vector3(0, 1, 0),
    }),
    [],
  );

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;

    // 1. Scroll water stream textures continuously along flow direction
    animatedTex.fastStream.offset.x -= dt * 2.55;
    animatedTex.cascadeStream.offset.x -= dt * 2.15;
    animatedTex.veilStream.offset.y -= dt * 1.85;

    // 2. Counter-rotate & gently bob basin water surfaces for living interference ripples
    if (poolLayerARef.current) {
      poolLayerARef.current.rotation.y = t * 0.22;
      poolLayerARef.current.position.y = 0.625 + Math.sin(t * 2.8) * 0.008;
    }
    if (poolLayerBRef.current) {
      poolLayerBRef.current.rotation.y = -t * 0.34;
      poolLayerBRef.current.position.y = 0.642 + Math.cos(t * 3.4) * 0.007;
    }
    if (midPoolRef.current) {
      midPoolRef.current.rotation.y = t * 0.45;
    }
    if (topPoolRef.current) {
      topPoolRef.current.rotation.y = -t * 0.6;
    }
    if (apexCrestRef.current) {
      const pulse = 0.9 + Math.sin(t * 9.2) * 0.14;
      apexCrestRef.current.scale.set(
        pulse,
        0.88 + Math.cos(t * 11.4) * 0.18,
        pulse,
      );
      apexCrestRef.current.rotation.y = t * 3.2;
    }

    // 3. Expanding & fading concentric foam ripple rings in-place at each splash spot
    const rippleSets = [
      { refs: rippleRefs0.current, mat: shared.rippleMat0, offset: 0 },
      { refs: rippleRefs1.current, mat: shared.rippleMat1, offset: 0.333 },
      { refs: rippleRefs2.current, mat: shared.rippleMat2, offset: 0.666 },
    ];
    for (const rs of rippleSets) {
      const p = (t * 0.92 + rs.offset) % 1;
      const sc = 0.42 + p * 1.45;
      for (const mesh of rs.refs) {
        if (mesh) mesh.scale.set(sc, 1, sc);
      }
      rs.mat.opacity = Math.sin(p * Math.PI) * (1 - p * 0.5) * 0.62;
    }

    // 4. Flicker rim candle lantern flames gently
    candleFlameRefs.current.forEach((flame, idx) => {
      if (!flame) return;
      const f =
        0.88 +
        Math.sin(t * 8.5 + idx * 1.9) * 0.14 +
        Math.cos(t * 13.2 + idx) * 0.08;
      flame.scale.set(1, f, 1);
    });

    // 5. Simulate 244 ballistic gravity water droplets & bouncy splash beads in 1 draw call
    const inst = dropletsRef.current;
    if (inst) {
      const { mat, pos, vel, quat, scale, up } = scratch;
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
          y = 2.66 + 4.0 * 1.02 * u * (1 - u) - 0.22 * u;
          vr = s.spread / s.period;
          vy = (4.0 * 1.02 * (1 - 2 * u) - 0.22) / s.period;
        } else if (s.kind === "upper") {
          r = 0.38 + (s.spread - 0.38) * u;
          y = 2.44 - 0.78 * u + 4.0 * 0.38 * u * (1 - u);
          vr = (s.spread - 0.38) / s.period;
          vy = (-0.78 + 4.0 * 0.38 * (1 - 2 * u)) / s.period;
        } else if (s.kind === "cascade") {
          r = 0.9 + (s.spread - 0.9) * Math.pow(u, 0.78);
          y = 1.66 - 1.02 * (u * u);
          vr = ((s.spread - 0.9) * 0.78) / s.period;
          vy = (-2.04 * u) / s.period;
        } else if (s.kind === "rim") {
          r = 1.48 + (s.spread - 1.48) * u;
          y = 0.73 - 0.09 * u + 4.0 * 0.78 * u * (1 - u);
          vr = (s.spread - 1.48) / s.period;
          vy = (-0.09 + 4.0 * 0.78 * (1 - 2 * u)) / s.period;
        } else {
          // Bouncing frothy micro-splash leaping up off impact circle
          const bounceH = 0.24 + (i % 4) * 0.05;
          r = s.spread + (u - 0.5) * 0.16;
          y = 0.64 + 4.0 * bounceH * u * (1 - u);
          vr = 0.16 / s.period;
          vy = (4.0 * bounceH * (1 - 2 * u)) / s.period;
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
        // Fade droplet gracefully at spawn/impact and elongate slightly along fall velocity
        const env = Math.sin(u * Math.PI);
        const rad = s.size * (0.45 + env * 0.75);
        const stretch = Math.min(2.6, 1.0 + speed * 0.24);
        scale.set(rad, rad * stretch, rad);
        mat.compose(pos, quat, scale);
        inst.setMatrixAt(i, mat);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  });

  // Splash ring locations matching middle cascade landings & inward rim jet landings
  const cascadeLandingSpots = useMemo(
    () =>
      Array.from({ length: 8 }, (_, k) => {
        const ang = (k / 8) * Math.PI * 2;
        return [Math.cos(ang) * 1.24, 0.655, Math.sin(ang) * 1.24] as const;
      }),
    [],
  );
  const rimJetLandingSpots = useMemo(
    () =>
      Array.from({ length: 8 }, (_, k) => {
        const ang = ((k + 0.5) / 8) * Math.PI * 2;
        return [Math.cos(ang) * 0.62, 0.655, Math.sin(ang) * 0.62] as const;
      }),
    [],
  );

  return (
    <group name="StMapleFlowingFountain" position={position}>
      {/* === 1. TRUE RECESSED OCTAGONAL CARVED MARBLE BASIN === */}
      {/* Outer stepped octagonal base apron */}
      <mesh
        position={[0, 0.07, 0]}
        material={shared.stoneMainMat}
        receiveShadow
      >
        <cylinderGeometry args={[1.92, 1.98, 0.14, 8]} />
      </mesh>
      {/* Deep recessed dark-turquoise mosaic pool floor */}
      <mesh
        position={[0, 0.2, 0]}
        material={shared.basinFloorMat}
        receiveShadow
      >
        <cylinderGeometry args={[1.64, 1.64, 0.12, 16]} />
      </mesh>
      {/* 8 Hollow Octagonal Marble Rim Walls & Overhanging Carved Coping Slabs */}
      {Array.from({ length: 8 }, (_, i) => {
        const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const rWall = 1.66;
        return (
          <group
            key={i}
            position={[Math.cos(ang) * rWall, 0, Math.sin(ang) * rWall]}
            rotation={[0, -ang + Math.PI / 2, 0]}
          >
            <mesh
              position={[0, 0.38, 0]}
              geometry={shared.rimSegmentGeo}
              material={shared.stoneLightMat}
              castShadow
              receiveShadow
            />
            <mesh
              position={[0, 0.77, 0]}
              geometry={shared.copingSegmentGeo}
              material={shared.stoneMainMat}
              castShadow
            />
            {/* Ornate Bronze Water Spigot mounted on inner wall shooting inward & upward */}
            <mesh
              position={[0, 0.72, -0.18]}
              rotation={[-Math.PI / 3, 0, 0]}
              geometry={shared.spigotGeo}
              material={shared.bronzeMat}
            />
          </group>
        );
      })}

      {/* 4 Festive Brass & Glass Christmas Candle Lanterns on alternating coping corners */}
      {[0, 2, 4, 6].map((cornerIdx, li) => {
        const ang = (cornerIdx / 8) * Math.PI * 2;
        const lr = 1.74;
        return (
          <group
            key={cornerIdx}
            position={[Math.cos(ang) * lr, 0.84, Math.sin(ang) * lr]}
          >
            <mesh position={[0, 0.04, 0]} material={shared.ironMat}>
              <boxGeometry args={[0.22, 0.06, 0.22]} />
            </mesh>
            <mesh position={[0, 0.2, 0]} material={shared.lanternGlassMat}>
              <cylinderGeometry args={[0.085, 0.085, 0.26, 6]} />
            </mesh>
            <mesh
              ref={(el) => {
                candleFlameRefs.current[li] = el;
              }}
              position={[0, 0.2, 0]}
              material={shared.flameMat}
            >
              <coneGeometry args={[0.032, 0.09, 6]} />
            </mesh>
            <mesh position={[0, 0.37, 0]} material={shared.goldMat}>
              <coneGeometry args={[0.13, 0.11, 6]} />
            </mesh>
          </group>
        );
      })}

      {/* === 2. ANIMATED DUAL-LAYER RIPPLING POOL WATER & EXPANDING SPLASH RINGS === */}
      <mesh
        ref={poolLayerARef}
        position={[0, 0.625, 0]}
        material={shared.poolBaseMat}
      >
        <cylinderGeometry args={[1.56, 1.56, 0.04, 24]} />
      </mesh>
      <mesh
        ref={poolLayerBRef}
        position={[0, 0.642, 0]}
        material={shared.poolShimmerMat}
      >
        <cylinderGeometry args={[1.54, 1.54, 0.02, 24]} />
      </mesh>

      {/* Concentric expanding white foam ripple rings where cascades & rim jets splash */}
      {cascadeLandingSpots.map(([rx, ry, rz], idx) => (
        <mesh
          key={`c0-${idx}`}
          ref={(el) => {
            rippleRefs0.current[idx] = el;
          }}
          position={[rx, ry, rz]}
          geometry={shared.rippleRingGeo}
          material={shared.rippleMat0}
        />
      ))}
      {rimJetLandingSpots.map(([rx, ry, rz], idx) => (
        <mesh
          key={`r1-${idx}`}
          ref={(el) => {
            rippleRefs1.current[idx] = el;
          }}
          position={[rx, ry, rz]}
          geometry={shared.rippleRingGeo}
          material={shared.rippleMat1}
        />
      ))}
      {cascadeLandingSpots.map(([rx, ry, rz], idx) => (
        <mesh
          key={`c2-${idx}`}
          ref={(el) => {
            rippleRefs2.current[idx] = el;
          }}
          position={[rx * 0.96, ry + 0.004, rz * 0.96]}
          geometry={shared.rippleRingGeo}
          material={shared.rippleMat2}
        />
      ))}

      {/* === 3. SCULPTED 3-TIER MARBLE PEDESTAL, HOLLOW WATER BOWLS & FINIAL === */}
      {/* Lower Fluted Column */}
      <mesh position={[0, 0.92, 0]} material={shared.stoneLightMat} castShadow>
        <cylinderGeometry args={[0.28, 0.44, 1.38, 12]} />
      </mesh>
      {/* Middle Wide Scalloped Marble Bowl + Inner Rippling Water Surface */}
      <mesh position={[0, 1.54, 0]} material={shared.stoneLightMat} castShadow>
        <cylinderGeometry args={[0.96, 0.44, 0.28, 16]} />
      </mesh>
      <mesh
        position={[0, 1.66, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={shared.stoneMainMat}
      >
        <torusGeometry args={[0.92, 0.055, 8, 24]} />
      </mesh>
      <mesh
        ref={midPoolRef}
        position={[0, 1.66, 0]}
        material={shared.poolBaseMat}
      >
        <cylinderGeometry args={[0.88, 0.88, 0.03, 20]} />
      </mesh>

      {/* Upper Fluted Column + Top Carved Bowl + Inner Rippling Water Surface */}
      <mesh position={[0, 2.04, 0]} material={shared.stoneLightMat} castShadow>
        <cylinderGeometry args={[0.17, 0.25, 0.78, 12]} />
      </mesh>
      <mesh position={[0, 2.38, 0]} material={shared.stoneLightMat} castShadow>
        <cylinderGeometry args={[0.48, 0.2, 0.18, 14]} />
      </mesh>
      <mesh
        ref={topPoolRef}
        position={[0, 2.45, 0]}
        material={shared.poolBaseMat}
      >
        <cylinderGeometry args={[0.43, 0.43, 0.03, 16]} />
      </mesh>
      {/* Golden Bronze Crown Nozzle Finial */}
      <mesh position={[0, 2.58, 0]} material={shared.goldMat}>
        <cylinderGeometry args={[0.07, 0.13, 0.24, 10]} />
      </mesh>
      <mesh position={[0, 2.71, 0]} material={shared.goldMat}>
        <sphereGeometry args={[0.095, 10, 8]} />
      </mesh>

      {/* === 4. CONTINUOUS UV-SCROLLED PARABOLIC FLOWING WATER ARCS & WATERFALL VEILS === */}
      {/* Central Aerated Crown Geyser + 6 Flaring Top Plumes */}
      <mesh geometry={shared.centralCoreGeo} material={shared.fastStreamMat} />
      {shared.centralPlumeGeos.map((geo, i) => (
        <mesh key={`cp-${i}`} geometry={geo} material={shared.fastStreamMat} />
      ))}
      {/* Frothy Shimmering Aerated Apex Spray Crest */}
      <mesh
        ref={apexCrestRef}
        position={[0, 3.66, 0]}
        material={shared.dropletMat}
      >
        <sphereGeometry args={[0.13, 10, 8]} />
      </mesh>

      {/* 8 Upper-Bowl Parabolic Overflow Arcs + Translucent Upper Veil */}
      {shared.upperArcGeos.map((geo, i) => (
        <mesh key={`ua-${i}`} geometry={geo} material={shared.fastStreamMat} />
      ))}
      <mesh geometry={shared.upperVeilGeo} material={shared.waterfallVeilMat} />

      {/* 12 Middle-Bowl Parabolic Waterfall Streams + Continuous Translucent Waterfall Curtain */}
      {shared.middleCascadeGeos.map((geo, i) => (
        <mesh
          key={`mc-${i}`}
          geometry={geo}
          material={shared.cascadeStreamMat}
        />
      ))}
      <mesh
        geometry={shared.waterfallVeilGeo}
        material={shared.waterfallVeilMat}
      />

      {/* 8 Outer Bronze-Spigot Inward-Arching Perimeter Jets */}
      {shared.rimJetGeos.map((geo, i) => (
        <mesh key={`rj-${i}`} geometry={geo} material={shared.fastStreamMat} />
      ))}

      {/* === 5. 244 REAL-TIME BALLISTIC FALLING WATER DROPLETS & SPLASH BEADS === */}
      <instancedMesh
        ref={dropletsRef}
        args={[shared.dropletGeo, shared.dropletMat, seeds.length]}
        frustumCulled={false}
      />
    </group>
  );
});
