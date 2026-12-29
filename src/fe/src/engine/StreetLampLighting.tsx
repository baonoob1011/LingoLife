import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  SpriteMaterial,
  type BufferGeometry,
  type Material,
} from "three";

export interface StreetLampSpot {
  x: number;

  z: number;

  bulbY?: number;
  /** Render the 12-sided emissive diffuser sleeve matching `Light.glb` (`r=0.225, y=3.33..3.93`). */
  includeBulbMesh?: boolean;
}

const DEFAULT_BULB_Y = 3.63;
const MAX_DYNAMIC_POINT_LIGHTS = 4;
const MAX_LAMP_INSTANCES = 128;

export const SOUTH_BOULEVARD_STREETLAMPS: readonly StreetLampSpot[] = [
  { x: 20.99, z: 23.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 26.61, z: 23.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 20.99, z: 49.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 26.61, z: 49.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 20.99, z: 62.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 26.61, z: 62.165, bulbY: 4.832, includeBulbMesh: false },
];

function createRadialGlowTexture(
  stops: ReadonlyArray<readonly [number, string]>,
): CanvasTexture {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function createLightConeTexture(): CanvasTexture {
  const w = 64;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, "rgba(255, 224, 152, 0.78)");
  g.addColorStop(0.28, "rgba(255, 206, 118, 0.34)");
  g.addColorStop(0.72, "rgba(255, 188, 92, 0.08)");
  g.addColorStop(1.0, "rgba(255, 180, 80, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/**
 * Nighttime streetlamp lighting layer for city & South Boulevard streetlamps:
 * - Glowing 12-sided warm-tungsten emissive diffuser sleeves wrapping `Light.glb`
 * - Soft additive atmospheric bloom halos + subtle downward volumetric light cones
 * - Warm golden ground light pools illuminating sidewalks & asphalt
 * - Real 3D Three.js pointLights dynamically bound to the nearest 4 visible lamps
 */
export const StreetLampLighting = memo(function StreetLampLighting({
  lamps,
  extraLightLamps,
  night,
  playerX,
  playerZ,
  maxLights = MAX_DYNAMIC_POINT_LIGHTS,
}: {
  lamps: readonly StreetLampSpot[];
  extraLightLamps?: readonly StreetLampSpot[];
  night: boolean;
  playerX: number;
  playerZ: number;
  maxLights?: number;
}) {
  const bulbRef = useRef<InstancedMesh>(null);
  const coneRef = useRef<InstancedMesh>(null);
  const poolRef = useRef<InstancedMesh>(null);

  const bulbLamps = useMemo(
    () => lamps.filter((l) => l.includeBulbMesh !== false),
    [lamps],
  );

  // Pick up to `maxLights` nearest streetlamps to drive a strictly fixed-size pool of pointLights.
  // Keeping the mounted pointLight count constant prevents full-scene WebGL shader recompilation
  // when moving across cells or mounting districts.
  const nearestLamps = useMemo(() => {
    if (maxLights <= 0) return [];
    const candidates =
      extraLightLamps && extraLightLamps.length > 0
        ? [...lamps, ...extraLightLamps]
        : lamps;
    if (candidates.length === 0) return [];
    if (!night) return candidates.slice(0, maxLights);
    return [...candidates]
      .sort(
        (a, b) =>
          (a.x - playerX) * (a.x - playerX) +
          (a.z - playerZ) * (a.z - playerZ) -
          ((b.x - playerX) * (b.x - playerX) +
            (b.z - playerZ) * (b.z - playerZ)),
      )
      .slice(0, maxLights);
  }, [lamps, extraLightLamps, maxLights, night, playerX, playerZ]);

  const shared = useMemo(() => {
    const geos: BufferGeometry[] = [];
    const mats: Material[] = [];
    const texs: CanvasTexture[] = [];

    const regGeo = <T extends BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const regMat = <T extends Material>(m: T): T => {
      mats.push(m);
      return m;
    };
    const regTex = (t: CanvasTexture): CanvasTexture => {
      texs.push(t);
      return t;
    };

    // Exact 12-sided diffuser match to `Light.glb` (`r=0.225 -> 0.229`, `y=3.335..3.925`)
    const bulbGeo = regGeo(new CylinderGeometry(0.229, 0.229, 0.59, 12));
    // Soft downward light cone beneath lamp cap (top radius 0.24 -> bottom radius 2.25)
    const coneGeo = regGeo(new CylinderGeometry(0.24, 2.25, 3.25, 16, 1, true));
    const poolGeo = regGeo(new PlaneGeometry(8.8, 8.8));
    poolGeo.rotateX(-Math.PI / 2);

    const haloTex = regTex(
      createRadialGlowTexture([
        [0.0, "rgba(255, 248, 214, 0.95)"],
        [0.24, "rgba(255, 212, 122, 0.58)"],
        [0.58, "rgba(255, 180, 74, 0.16)"],
        [1.0, "rgba(255, 168, 60, 0.0)"],
      ]),
    );
    const poolTex = regTex(
      createRadialGlowTexture([
        [0.0, "rgba(255, 226, 152, 0.72)"],
        [0.36, "rgba(255, 198, 108, 0.34)"],
        [0.72, "rgba(255, 174, 82, 0.09)"],
        [1.0, "rgba(255, 165, 72, 0.0)"],
      ]),
    );
    const coneTex = regTex(createLightConeTexture());

    const bulbMat = regMat(
      new MeshStandardMaterial({
        color: "#fff8db",
        emissive: "#ffc24c",
        emissiveIntensity: 3.4,
        roughness: 0.14,
        toneMapped: false,
      }),
    );
    const haloMat = regMat(
      new SpriteMaterial({
        map: haloTex,
        color: "#ffd98c",
        transparent: true,
        opacity: 0.58,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    const coneMat = regMat(
      new MeshBasicMaterial({
        map: coneTex,
        transparent: true,
        opacity: 0.13,
        blending: AdditiveBlending,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
    const poolMat = regMat(
      new MeshBasicMaterial({
        map: poolTex,
        transparent: true,
        opacity: 0.36,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );

    return {
      geos,
      mats,
      texs,
      bulbGeo,
      coneGeo,
      poolGeo,
      bulbMat,
      haloMat,
      coneMat,
      poolMat,
    };
  }, []);

  useEffect(
    () => () => {
      shared.geos.forEach((g) => g.dispose());
      shared.mats.forEach((m) => m.dispose());
      shared.texs.forEach((t) => t.dispose());
    },
    [shared],
  );

  useLayoutEffect(() => {
    const m = new Matrix4();
    const bulbCount = Math.min(bulbLamps.length, MAX_LAMP_INSTANCES);
    const lampCount = Math.min(lamps.length, MAX_LAMP_INSTANCES);

    if (bulbRef.current) {
      bulbRef.current.count = bulbCount;
      for (let i = 0; i < bulbCount; i++) {
        const l = bulbLamps[i];
        m.makeTranslation(l.x, l.bulbY ?? DEFAULT_BULB_Y, l.z);
        bulbRef.current.setMatrixAt(i, m);
      }
      bulbRef.current.instanceMatrix.needsUpdate = true;
      bulbRef.current.matrixAutoUpdate = false;
      bulbRef.current.updateMatrix();
    }

    if (coneRef.current) {
      coneRef.current.count = lampCount;
      for (let i = 0; i < lampCount; i++) {
        const l = lamps[i];
        const bulbY = l.bulbY ?? DEFAULT_BULB_Y;
        const coneH = Math.max(1.8, bulbY - 0.35);
        m.makeScale(1, coneH / 3.25, 1).setPosition(
          l.x,
          0.12 + coneH * 0.5,
          l.z,
        );
        coneRef.current.setMatrixAt(i, m);
      }
      coneRef.current.instanceMatrix.needsUpdate = true;
      coneRef.current.matrixAutoUpdate = false;
      coneRef.current.updateMatrix();
    }

    if (poolRef.current) {
      poolRef.current.count = lampCount;
      for (let i = 0; i < lampCount; i++) {
        const l = lamps[i];
        m.makeTranslation(l.x, 0.048, l.z);
        poolRef.current.setMatrixAt(i, m);
      }
      poolRef.current.instanceMatrix.needsUpdate = true;
      poolRef.current.matrixAutoUpdate = false;
      poolRef.current.updateMatrix();
    }
  }, [lamps, bulbLamps]);

  return (
    <group name="StreetLampNightGlow" userData={{ mapExclude: true }}>
      <group visible={night && lamps.length > 0}>
        {/* Glowing 12-sided warm tungsten diffusers matching Light.glb */}
        <instancedMesh
          ref={bulbRef}
          args={[shared.bulbGeo, shared.bulbMat, MAX_LAMP_INSTANCES]}
          frustumCulled={false}
        />

        {/* Soft downward volumetric light cones */}
        <instancedMesh
          ref={coneRef}
          args={[shared.coneGeo, shared.coneMat, MAX_LAMP_INSTANCES]}
          frustumCulled={false}
        />

        {/* Warm golden ground light pools on sidewalks & street asphalt */}
        <instancedMesh
          ref={poolRef}
          args={[shared.poolGeo, shared.poolMat, MAX_LAMP_INSTANCES]}
          frustumCulled={false}
        />

        {/* Soft atmospheric bloom halos around active streetlamp heads (mounted only at night) */}
        {night &&
          lamps.map((l, i) => (
            <sprite
              key={`halo-${i}-${l.x}-${l.z}`}
              position={[l.x, l.bulbY ?? DEFAULT_BULB_Y, l.z]}
              scale={[2.65, 2.65, 1]}
              material={shared.haloMat}
            />
          ))}
      </group>

      {/* Strictly fixed-size pool of pointLights kept always mounted (intensity 0 in daytime or unused slots) */}
      {Array.from({ length: maxLights }, (_, i) => {
        const l = nearestLamps[i];
        return (
          <pointLight
            key={`pl-${i}`}
            position={
              l ? [l.x, (l.bulbY ?? DEFAULT_BULB_Y) - 0.14, l.z] : [0, -100, 0]
            }
            color="#ffd280"
            intensity={night && l ? 20 : 0}
            distance={16}
            decay={2}
          />
        );
      })}
    </group>
  );
});
