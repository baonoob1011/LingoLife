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
  night,
  playerX,
  playerZ,
}: {
  lamps: readonly StreetLampSpot[];
  night: boolean;
  playerX: number;
  playerZ: number;
}) {
  const bulbRef = useRef<InstancedMesh>(null);
  const coneRef = useRef<InstancedMesh>(null);
  const poolRef = useRef<InstancedMesh>(null);

  const bulbLamps = useMemo(
    () => lamps.filter((l) => l.includeBulbMesh !== false),
    [lamps],
  );

  // Pick up to 4 nearest streetlamps to drive real 3D dynamic pointLights at 60 FPS
  const nearestLamps = useMemo(() => {
    if (!night || lamps.length === 0) return [];
    return [...lamps]
      .sort(
        (a, b) =>
          Math.hypot(a.x - playerX, a.z - playerZ) -
          Math.hypot(b.x - playerX, b.z - playerZ),
      )
      .slice(0, MAX_DYNAMIC_POINT_LIGHTS);
  }, [lamps, night, playerX, playerZ]);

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
    if (!night) return;
    const m = new Matrix4();

    if (bulbRef.current) {
      bulbLamps.forEach((l, i) => {
        m.makeTranslation(l.x, l.bulbY ?? DEFAULT_BULB_Y, l.z);
        bulbRef.current!.setMatrixAt(i, m);
      });
      bulbRef.current.instanceMatrix.needsUpdate = true;
      bulbRef.current.computeBoundingSphere();
    }

    if (coneRef.current) {
      lamps.forEach((l, i) => {
        const bulbY = l.bulbY ?? DEFAULT_BULB_Y;
        const coneH = Math.max(1.8, bulbY - 0.35);
        m.makeScale(1, coneH / 3.25, 1).setPosition(
          l.x,
          0.12 + coneH * 0.5,
          l.z,
        );
        coneRef.current!.setMatrixAt(i, m);
      });
      coneRef.current.instanceMatrix.needsUpdate = true;
      coneRef.current.computeBoundingSphere();
    }

    if (poolRef.current) {
      lamps.forEach((l, i) => {
        m.makeTranslation(l.x, 0.048, l.z);
        poolRef.current!.setMatrixAt(i, m);
      });
      poolRef.current.instanceMatrix.needsUpdate = true;
      poolRef.current.computeBoundingSphere();
    }
  }, [night, lamps, bulbLamps]);

  if (!night || lamps.length === 0) return null;

  return (
    <group name="StreetLampNightGlow" userData={{ mapExclude: true }}>
      {/* Glowing 12-sided warm tungsten diffusers matching Light.glb */}
      {bulbLamps.length > 0 && (
        <instancedMesh
          ref={bulbRef}
          key={`bulbs-${bulbLamps.length}`}
          args={[shared.bulbGeo, shared.bulbMat, bulbLamps.length]}
          frustumCulled={false}
        />
      )}

      {/* Soft downward volumetric light cones */}
      <instancedMesh
        ref={coneRef}
        key={`cones-${lamps.length}`}
        args={[shared.coneGeo, shared.coneMat, lamps.length]}
        frustumCulled={false}
      />

      {/* Warm golden ground light pools on sidewalks & street asphalt */}
      <instancedMesh
        ref={poolRef}
        key={`pools-${lamps.length}`}
        args={[shared.poolGeo, shared.poolMat, lamps.length]}
        frustumCulled={false}
      />

      {/* Soft atmospheric bloom halos around every active streetlamp head */}
      {lamps.map((l, i) => (
        <sprite
          key={`halo-${i}-${l.x}-${l.z}`}
          position={[l.x, l.bulbY ?? DEFAULT_BULB_Y, l.z]}
          scale={[2.65, 2.65, 1]}
          material={shared.haloMat}
        />
      ))}

      {/* Real dynamic 3D warm streetlights on the nearest 4 lamps to the player */}
      {nearestLamps.map((l, i) => (
        <pointLight
          key={`pl-${i}`}
          position={[l.x, (l.bulbY ?? DEFAULT_BULB_Y) - 0.14, l.z]}
          color="#ffd280"
          intensity={20}
          distance={16}
          decay={2}
        />
      ))}
    </group>
  );
});
