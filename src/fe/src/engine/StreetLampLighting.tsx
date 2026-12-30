import { useFrame } from "@react-three/fiber";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  type PointLight,
  BoxGeometry,
  SRGBColorSpace,
  SphereGeometry,
  type BufferGeometry,
  type Material,
} from "three";
import {
  localPlayerRuntime,
  remotePlayers,
  type RemotePlayerRuntime,
} from "./multiplayerRuntime";
import { OUTDOOR_SCENE_CODE } from "./sceneCodes";

export interface StreetLampSpot {
  x: number;

  z: number;

  bulbY?: number;
  /** Render the 12-sided emissive diffuser sleeve matching `Light.glb` (`r=0.225, y=3.33..3.93`). */
  includeBulbMesh?: boolean;
  /** Add a lightweight pole where the source GLB does not already contain one. */
  includePole?: boolean;
}

const DEFAULT_BULB_Y = 3.63;
const MAX_DYNAMIC_POINT_LIGHTS = 4;
const MAX_LAMP_INSTANCES = 128;
const MAX_PROXIMITY_LAMPS = MAX_LAMP_INSTANCES * 2;
const ACTIVATION_RADIUS = 17;
const DEACTIVATION_RADIUS = 22;
const REMOTE_VISIBILITY_RADIUS_SQ = 90 * 90;
const FADE_IN_SPEED = 8;
const FADE_OUT_SPEED = 4;
const MIN_VISIBLE_BRIGHTNESS = 0.01;
const POINT_LIGHT_INTENSITY = 20;

/** Additional sidewalk fixtures on the south roads and east park frontage. */
export const UNLIT_ZONE_STREETLAMPS: readonly StreetLampSpot[] = [
  // Keep West Avenue fixtures south of the downtown crossings at z=-16.165/16.165.
  ...[24, 36].map((z) => ({
    x: -18.8,
    z,
    includePole: true,
  })),
  ...[-12, 0, 12].flatMap((x) => [
    { x, z: 39.6, includePole: true },
    { x, z: 47.2, includePole: true },
  ]),
  // East Avenue: west sidewalk opposite Jardin Royal; avoid crosswalks at
  // z=-37.09, -27.57, -4.76, and 4.76.
  ...[-43, -21, -11, 11].map((z) => ({
    x: 65.6,
    z,
    includePole: true,
  })),
  // Park-side lamps along East Avenue stay clear of the west gates
  // (z=-34.4..-28.4, -17.4..-13, -2.6..1.6) and the North/South park road junctions.
  ...[-41.6, -23, -8, 9.2].map((z) => ({ x: 77.2, z, includePole: true })),
  // North Park Perimeter Road (z = -46.2): inner (z = -42.2) & outer (z = -50.2) sidewalks
  ...[84, 96, 108].map((x) => ({ x, z: -42.2, includePole: true })),
  ...[78, 90, 102, 114].map((x) => ({ x, z: -50.2, includePole: true })),
  // South Park Perimeter Road (z = 13.8): inner (z = 9.8) & outer (z = 17.8) sidewalks
  ...[84, 96, 108].map((x) => ({ x, z: 9.8, includePole: true })),
  ...[78, 90, 102, 114].map((x) => ({ x, z: 17.8, includePole: true })),
  // East Park Perimeter Road (x = 118.4): inner (x = 114.4) & outer (x = 122.4) sidewalks
  ...[-36, -22, -8, 6].map((z) => ({ x: 114.4, z, includePole: true })),
  ...[-44, -30, -16, -2, 12].map((z) => ({ x: 122.4, z, includePole: true })),
];

export const SOUTH_BOULEVARD_STREETLAMPS: readonly StreetLampSpot[] = [
  { x: 20.99, z: 23.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 26.61, z: 23.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 20.99, z: 49.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 26.61, z: 49.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 20.99, z: 62.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 26.61, z: 62.165, bulbY: 4.832, includeBulbMesh: false },
];

export const SOUTH_AND_UNLIT_STREETLAMPS: readonly StreetLampSpot[] = [
  ...SOUTH_BOULEVARD_STREETLAMPS,
  ...UNLIT_ZONE_STREETLAMPS,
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

function markLampMeshDirty(mesh: InstancedMesh | null, count: number): void {
  if (!mesh) return;
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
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
  const haloRef = useRef<InstancedMesh>(null);
  const coneRef = useRef<InstancedMesh>(null);
  const poolRef = useRef<InstancedMesh>(null);
  const poleRef = useRef<InstancedMesh>(null);
  const lightRefs = useRef<(PointLight | null)[]>([]);
  const brightnessRef = useRef(new Float32Array(MAX_PROXIMITY_LAMPS));
  const activeRef = useRef(new Uint8Array(MAX_PROXIMITY_LAMPS));
  const previousCandidatesRef = useRef<readonly StreetLampSpot[]>([]);
  const nearestIndicesRef = useRef(new Int16Array(MAX_DYNAMIC_POINT_LIGHTS));
  const nearestDistancesRef = useRef(
    new Float32Array(MAX_DYNAMIC_POINT_LIGHTS),
  );
  const matrixRef = useRef(new Matrix4());
  const colorRef = useRef(new Color());
  const refreshRef = useRef(true);
  const probeRef = useRef({
    x: 0,
    z: 0,
    radiusSq: 0,
    cameraX: 0,
    cameraZ: 0,
    hit: false,
  });

  const poleLamps = useMemo(() => lamps.filter((l) => l.includePole), [lamps]);
  const lightCandidates = useMemo(
    () => (extraLightLamps?.length ? [...lamps, ...extraLightLamps] : lamps),
    [lamps, extraLightLamps],
  );
  const lightCount = Math.min(Math.max(maxLights, 0), MAX_DYNAMIC_POINT_LIGHTS);
  const lightSlots = useMemo(
    () => Array.from({ length: lightCount }, (_, index) => index),
    [lightCount],
  );

  const inspectRemote = useCallback((player: RemotePlayerRuntime) => {
    const probe = probeRef.current;
    if (probe.hit || player.sceneCode !== OUTDOOR_SCENE_CODE) return;
    const cameraDx = player.renderX - probe.cameraX;
    const cameraDz = player.renderZ - probe.cameraZ;
    if (cameraDx * cameraDx + cameraDz * cameraDz > REMOTE_VISIBILITY_RADIUS_SQ)
      return;
    const dx = player.renderX - probe.x;
    const dz = player.renderZ - probe.z;
    probe.hit = dx * dx + dz * dz <= probe.radiusSq;
  }, []);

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
    const haloGeo = regGeo(new SphereGeometry(1, 12, 8));
    // Soft downward light cone beneath lamp cap (top radius 0.24 -> bottom radius 2.25)
    const coneGeo = regGeo(new CylinderGeometry(0.24, 2.25, 3.25, 16, 1, true));
    const poolGeo = regGeo(new PlaneGeometry(8.8, 8.8));
    const poleGeo = regGeo(new BoxGeometry(0.16, 3.55, 0.16));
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
      new MeshBasicMaterial({
        color: "#fff8db",
        toneMapped: false,
      }),
    );
    const poleMat = regMat(
      new MeshStandardMaterial({ color: "#252c30", roughness: 0.7 }),
    );
    const haloMat = regMat(
      new MeshBasicMaterial({
        map: haloTex,
        color: "#ffd98c",
        transparent: true,
        opacity: 0.58,
        blending: AdditiveBlending,
        side: DoubleSide,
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
      haloGeo,
      coneGeo,
      poolGeo,
      poleGeo,
      bulbMat,
      haloMat,
      coneMat,
      poolMat,
      poleMat,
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
    const previousCandidates = previousCandidatesRef.current;
    const previousBrightness = brightnessRef.current.slice();
    const previousActive = activeRef.current.slice();
    brightnessRef.current.fill(0);
    activeRef.current.fill(0);
    for (
      let i = 0;
      i < Math.min(lightCandidates.length, MAX_PROXIMITY_LAMPS);
      i++
    ) {
      const lamp = lightCandidates[i];
      for (
        let previous = 0;
        previous < Math.min(previousCandidates.length, MAX_PROXIMITY_LAMPS);
        previous++
      ) {
        const oldLamp = previousCandidates[previous];
        if (oldLamp.x !== lamp.x || oldLamp.z !== lamp.z) continue;
        brightnessRef.current[i] = previousBrightness[previous];
        activeRef.current[i] = previousActive[previous];
        break;
      }
    }
    previousCandidatesRef.current = lightCandidates;
    refreshRef.current = true;
    const m = new Matrix4();
    const lampCount = Math.min(lightCandidates.length, MAX_LAMP_INSTANCES);

    if (bulbRef.current) {
      bulbRef.current.count = lampCount;
      bulbRef.current.matrixAutoUpdate = false;
      bulbRef.current.updateMatrix();
    }

    if (coneRef.current) {
      coneRef.current.count = lampCount;
      for (let i = 0; i < lampCount; i++) {
        const l = lightCandidates[i];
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
        const l = lightCandidates[i];
        m.makeTranslation(l.x, 0.048, l.z);
        poolRef.current.setMatrixAt(i, m);
      }
      poolRef.current.instanceMatrix.needsUpdate = true;
      poolRef.current.matrixAutoUpdate = false;
      poolRef.current.updateMatrix();
    }
    if (poleRef.current) {
      poleRef.current.count = Math.min(poleLamps.length, MAX_LAMP_INSTANCES);
      for (let i = 0; i < poleRef.current.count; i++) {
        const l = poleLamps[i];
        m.makeTranslation(l.x, 1.775, l.z);
        poleRef.current.setMatrixAt(i, m);
      }
      poleRef.current.instanceMatrix.needsUpdate = true;
      poleRef.current.computeBoundingSphere();
    }
  }, [lamps, poleLamps, lightCandidates]);

  useFrame((_, dt) => {
    const brightness = brightnessRef.current;
    const active = activeRef.current;
    const probe = probeRef.current;
    const nearestIndices = nearestIndicesRef.current;
    const nearestDistances = nearestDistancesRef.current;
    const localX = localPlayerRuntime.avatarX;
    const localZ = localPlayerRuntime.avatarZ;
    const localOutdoor =
      !localPlayerRuntime.indoor &&
      localPlayerRuntime.currentSceneCode === OUTDOOR_SCENE_CODE;
    const candidateCount = Math.min(
      lightCandidates.length,
      MAX_PROXIMITY_LAMPS,
    );
    const lampCount = Math.min(candidateCount, MAX_LAMP_INSTANCES);
    let dirty = refreshRef.current;

    nearestIndices.fill(-1);
    nearestDistances.fill(Infinity);
    probe.cameraX = playerX;
    probe.cameraZ = playerZ;

    for (let i = 0; i < candidateCount; i++) {
      const lamp = lightCandidates[i];
      const wasActive = active[i] === 1;
      const radius = wasActive ? DEACTIVATION_RADIUS : ACTIVATION_RADIUS;
      probe.x = lamp.x;
      probe.z = lamp.z;
      probe.radiusSq = radius * radius;
      const localDx = localX - lamp.x;
      const localDz = localZ - lamp.z;
      probe.hit =
        night &&
        localOutdoor &&
        localDx * localDx + localDz * localDz <= probe.radiusSq;
      if (night && !probe.hit) remotePlayers.forEach(inspectRemote);

      const target = probe.hit ? 1 : 0;
      active[i] = target;
      const previous = brightness[i];
      let next = night
        ? previous +
          (target - previous) *
            Math.min(
              1,
              Math.max(0, dt) * (target ? FADE_IN_SPEED : FADE_OUT_SPEED),
            )
        : 0;
      if (target === 0 && next < MIN_VISIBLE_BRIGHTNESS) next = 0;
      if (target === 1 && next > 0.99) next = 1;
      if (Math.abs(next - previous) > 0.0005) dirty = true;
      brightness[i] = next;

      if (next <= 0.05 || lightCount === 0) continue;
      const cameraDx = lamp.x - playerX;
      const cameraDz = lamp.z - playerZ;
      const distanceSq = cameraDx * cameraDx + cameraDz * cameraDz;
      if (distanceSq > REMOTE_VISIBILITY_RADIUS_SQ) continue;
      for (let slot = 0; slot < lightCount; slot++) {
        if (distanceSq >= nearestDistances[slot]) continue;
        for (let shift = lightCount - 1; shift > slot; shift--) {
          nearestDistances[shift] = nearestDistances[shift - 1];
          nearestIndices[shift] = nearestIndices[shift - 1];
        }
        nearestDistances[slot] = distanceSq;
        nearestIndices[slot] = i;
        break;
      }
    }

    for (let slot = 0; slot < lightCount; slot++) {
      const light = lightRefs.current[slot];
      if (!light) continue;
      const index = nearestIndices[slot];
      if (index < 0) {
        light.intensity = 0;
        continue;
      }
      const lamp = lightCandidates[index];
      light.position.set(lamp.x, (lamp.bulbY ?? DEFAULT_BULB_Y) - 0.14, lamp.z);
      light.intensity = POINT_LIGHT_INTENSITY * brightness[index];
    }

    if (!dirty) return;
    refreshRef.current = false;
    const matrix = matrixRef.current;
    const color = colorRef.current;
    const bulb = bulbRef.current;
    const halo = haloRef.current;
    const cone = coneRef.current;
    const pool = poolRef.current;
    for (let i = 0; i < lampCount; i++) {
      const lamp = lightCandidates[i];
      const value = brightness[i] < MIN_VISIBLE_BRIGHTNESS ? 0 : brightness[i];
      const bulbY = lamp.bulbY ?? DEFAULT_BULB_Y;
      color.setRGB(value, value, value);
      if (bulb) {
        const scale = lamp.includeBulbMesh === false ? 0 : value;
        matrix
          .makeScale(scale, scale, scale)
          .setPosition(lamp.x, bulbY, lamp.z);
        bulb.setMatrixAt(i, matrix);
        bulb.setColorAt(i, color);
      }
      if (halo) {
        const scale = 1.32 * value;
        matrix
          .makeScale(scale, scale, scale)
          .setPosition(lamp.x, bulbY, lamp.z);
        halo.setMatrixAt(i, matrix);
        halo.setColorAt(i, color);
      }
      if (cone) {
        const coneH = Math.max(1.8, bulbY - 0.35);
        matrix
          .makeScale(value, (coneH / 3.25) * value, value)
          .setPosition(lamp.x, 0.12 + coneH * 0.5, lamp.z);
        cone.setMatrixAt(i, matrix);
        cone.setColorAt(i, color);
      }
      if (pool) {
        matrix
          .makeScale(value, value, value)
          .setPosition(lamp.x, 0.048, lamp.z);
        pool.setMatrixAt(i, matrix);
        pool.setColorAt(i, color);
      }
    }
    markLampMeshDirty(bulb, lampCount);
    markLampMeshDirty(halo, lampCount);
    markLampMeshDirty(cone, lampCount);
    markLampMeshDirty(pool, lampCount);
  });

  return (
    <group name="StreetLampNightGlow" userData={{ mapExclude: true }}>
      <instancedMesh
        ref={poleRef}
        args={[shared.poleGeo, shared.poleMat, MAX_LAMP_INSTANCES]}
        frustumCulled={false}
      />
      <group>
        {/* Glowing 12-sided warm tungsten diffusers matching Light.glb */}
        <instancedMesh
          ref={bulbRef}
          args={[shared.bulbGeo, shared.bulbMat, MAX_LAMP_INSTANCES]}
          frustumCulled={false}
        />

        <instancedMesh
          ref={haloRef}
          args={[shared.haloGeo, shared.haloMat, MAX_LAMP_INSTANCES]}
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
      </group>

      {lightSlots.map((slot) => (
        <pointLight
          key={`pl-${slot}`}
          ref={(light) => {
            lightRefs.current[slot] = light;
          }}
          position={[0, -100, 0]}
          color="#ffd280"
          intensity={0}
          distance={16}
          decay={2}
        />
      ))}
    </group>
  );
});
