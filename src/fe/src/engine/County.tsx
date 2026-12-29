import {
  lazy,
  memo,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  BackSide,
  Vector3,
  type Group,
} from "three";
import belt from "../../public/assets/3d/environment/county.json";
import {
  CHURCH_PRECINCT_BOUNDS,
  EUROPEAN_PARK_BOUNDS,
  EUROPEAN_PARK_OFFSET,
  createClearedEastBlocksGeometry,
  createClearedLanternsGeometry,
  createClearedSouthBlocksGeometry,
  createOpenedExtensionsGeometry,
  isTreeInsideChurchPrecinct,
  isTreeInsideEuropeanPark,
} from "./southExtension";
import type { CathedralTextureSet } from "./cathedralTextures";
import type { ParkTextureSet } from "./parkTextures";
import {
  SOUTH_BOULEVARD_STREETLAMPS,
  StreetLampLighting,
} from "./StreetLampLighting";
import { localPlayerRuntime } from "./multiplayerRuntime";
import {
  registerStaticWorldObject,
  unregisterStaticWorldObject,
} from "./spatial/VisibilityRegistry";
import { assetCacheManager } from "./streaming/AssetCacheManager";
import { frameBudgetScheduler } from "./streaming/FrameBudgetScheduler";
import { gpuWarmupManager } from "./streaming/GPUWarmupManager";
import {
  useProgressiveMount,
  useStreamedGltf,
} from "./streaming/useStreamedGltf";

const ChurchPrecinctFence = lazy(() =>
  import("./ChurchPrecinctFence").then((m) => ({
    default: m.ChurchPrecinctFence,
  })),
);
const CathedralChristmasAlley = lazy(() =>
  import("./CathedralChristmasAlley").then((m) => ({
    default: m.CathedralChristmasAlley,
  })),
);
const GrandCathedral = lazy(() =>
  import("./GrandCathedral").then((m) => ({ default: m.GrandCathedral })),
);
const EuropeanRoyalPark = lazy(() =>
  import("./EuropeanRoyalPark").then((m) => ({ default: m.EuropeanRoyalPark })),
);

export const daylight = [
  {
    time: "Morning",
    horizon: "#d1e5ec",
    top: "#4c99dd",
    sun: [0.65, 0.32, -0.8],
    cloud: "#fffaf0",
    power: 1.65,
  },
  {
    time: "Noon",
    horizon: "#c9e6f6",
    top: "#267dcc",
    sun: [0.3, 0.92, 0.4],
    cloud: "#ffffff",
    power: 2.3,
  },
  {
    time: "Sunset",
    horizon: "#ffd2a6",
    top: "#687ab6",
    sun: [-0.94, 0.19, 0.3],
    cloud: "#fff0dc",
    power: 1.18,
  },
  {
    time: "Night",
    horizon: "#344766",
    top: "#09132c",
    sun: [-0.5, 0.54, -0.75],
    cloud: "#3f5171",
    power: 0.55,
  },
];
type Light = (typeof daylight)[number];
const vertex = `
varying vec3 ray;
void main(){
 ray=position;
 vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 gl_Position=p.xyww;
}`;
const fragment = `
varying vec3 ray;
uniform vec3 zenith,horizon,sun,cloud;
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);
 u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
void main(){
 vec3 d=normalize(ray);
 float h=max(d.y,0.);
 vec3 sky=mix(horizon,zenith,smoothstep(0.,.8,sqrt(h)));
 float light=max(dot(d,sun),0.);
 sky+=vec3(1.,.82,.58)*(.18*pow(light,32.)+.42*pow(light,350.));
 sky=mix(sky,vec3(1.,.96,.82),smoothstep(.99945,.99965,light));
 vec2 p=d.xz*1.7/(h+.09);
 float f=.56*noise(p)+.27*noise(p*2.4)+.12*noise(p*5.2)+.05*noise(p*11.);
 float opacity=smoothstep(.51,.69,f)*smoothstep(.045,.23,h);
 gl_FragColor=vec4(mix(sky,cloud,opacity*.94),1.);
 #include <colorspace_fragment>
}`;
export function Sky({ light }: { light: Light }) {
  const uniforms = useMemo(
    () => ({
      zenith: { value: new Color(light.top) },
      horizon: { value: new Color(light.horizon) },
      cloud: { value: new Color(light.cloud) },
      sun: { value: new Vector3().fromArray(light.sun).normalize() },
    }),
    [light],
  );
  return (
    <mesh renderOrder={100} frustumCulled={false}>
      <sphereGeometry args={[1, 32, 16]} />
      <shaderMaterial
        side={BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
      />
    </mesh>
  );
}

const Grove = memo(
  function Grove({
    id,
    model,
    points,
  }: {
    id: string;
    model: Mesh;
    points: number[][];
  }) {
    const ref = useRef<InstancedMesh>(null);
    useLayoutEffect(() => {
      const trees = ref.current!,
        matrix = new Matrix4();
      points.forEach(([x, z, s], i) =>
        trees.setMatrixAt(
          i,
          matrix.makeScale(s, s, s).setPosition(x, -0.15, z),
        ),
      );
      trees.instanceMatrix.needsUpdate = true;
      trees.computeBoundingBox();
      trees.computeBoundingSphere();
      trees.matrixAutoUpdate = false;
      trees.updateMatrix();
      const spatialKey = `grove:${id}`;
      registerStaticWorldObject(spatialKey, trees, "foliage", {
        shadowCaster: false,
      });
      return () => unregisterStaticWorldObject(spatialKey);
    }, [id, points]);
    return (
      <instancedMesh
        ref={ref}
        args={[model.geometry, model.material, points.length]}
        dispose={null}
      />
    );
  },
  (previous, next) =>
    previous.id === next.id &&
    previous.model === next.model &&
    previous.points.length === next.points.length &&
    previous.points.every((point, index) => point === next.points[index]),
);

function ProgressiveGrove(props: {
  id: string;
  model: Mesh;
  points: number[][];
  playerX: number;
  playerZ: number;
}) {
  const [x, z] = props.points[0];
  const priority = 8_000 - Math.hypot(x - props.playerX, z - props.playerZ);
  const mounted = useProgressiveMount(`grove:${props.id}`, true, priority);
  if (!mounted) return null;
  return <Grove id={props.id} model={props.model} points={props.points} />;
}

function EastAvenueTwoWayMarkings() {
  const centerX = 71.4;
  const lineOffsets = [-0.105, 0.105];
  const yellowSegments: readonly (readonly [number, number])[] = [
    [-48.2, -38.23],
    [-26.43, -5.9],
    [5.9, 15.95],
  ];
  const crosswalkCentersZ = [-37.09, -27.57, -4.76, 4.76];
  const crosswalkStripeXs = [71.4, 72.12, 72.83, 73.55, 74.27];

  return (
    <group>
      {yellowSegments.map(([minZ, maxZ]) => {
        const length = maxZ - minZ;
        const centerZ = (minZ + maxZ) / 2;
        return lineOffsets.map((dx) => (
          <mesh
            key={`east-yellow-${minZ}-${dx}`}
            position={[centerX + dx, -0.006, centerZ]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[0.085, length]} />
            <meshStandardMaterial color="#ffbf31" roughness={0.95} />
          </mesh>
        ));
      })}
      {crosswalkCentersZ.map((cz) =>
        crosswalkStripeXs.map((sx) => (
          <mesh
            key={`east-xwalk-${cz}-${sx}`}
            position={[sx, -0.006, cz]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[0.36, 1.55]} />
            <meshStandardMaterial color="#e5e7eb" roughness={0.95} />
          </mesh>
        )),
      )}
    </group>
  );
}

function OpenedSouthGate() {
  return (
    <group>
      {[
        { x: 20.12, armDir: 1 },
        { x: 27.48, armDir: -1 },
      ].map(({ x, armDir }) => (
        <group key={x} position={[x, 0, 16.32]}>
          {/* Dark steel motorized barrier housing */}
          <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.42, 1.12, 0.38]} />
            <meshStandardMaterial
              color="#263238"
              roughness={0.5}
              metalness={0.35}
            />
          </mesh>
          {/* Golden warning cap trim */}
          <mesh position={[0, 1.14, 0]}>
            <boxGeometry args={[0.46, 0.08, 0.42]} />
            <meshStandardMaterial color="#e6b43c" roughness={0.4} />
          </mesh>
          {/* Green OPEN beacon lamp */}
          <mesh position={[0, 1.24, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.12, 12]} />
            <meshStandardMaterial
              color="#34d399"
              emissive="#10b981"
              emissiveIntensity={1.6}
              roughness={0.25}
            />
          </mesh>
          {/* Raised red-and-white barrier arm pointing upright (OPEN!) */}
          <group
            position={[armDir * 0.18, 0.96, 0]}
            rotation={[0, 0, armDir * -0.14]}
          >
            <mesh position={[0, 1.45, 0]} castShadow>
              <boxGeometry args={[0.085, 2.9, 0.065]} />
              <meshStandardMaterial color="#f5f5f5" roughness={0.45} />
            </mesh>
            {[0.45, 1.15, 1.85, 2.55].map((sy) => (
              <mesh key={sy} position={[0, sy, 0]}>
                <boxGeometry args={[0.092, 0.34, 0.072]} />
                <meshStandardMaterial color="#d93829" roughness={0.45} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
    </group>
  );
}

function SouthResidentialFences() {
  const eastPosts = [
    17.0, 19.4, 21.8, 24.2, 26.6, 29.0, 31.4, 33.8, 36.2, 38.2,
  ];
  const southPosts = [
    -17.4, -14.4, -11.4, -8.4, -5.4, -2.4, 0.6, 3.6, 6.6, 9.6, 12.6, 15.6, 18.2,
  ];
  const roadStripes = [-4.2, -3.0, -1.8, -0.6, 0.6, 1.8, 3.0, 4.2];
  return (
    <group>
      {/* East curb barrier fence blocking unused residential houses opposite St. Maple Cathedral */}
      <group position={[29.2, 0, 27.6]}>
        <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.09, 0.14, 21.4]} />
          <meshStandardMaterial color="#f5f5f5" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.07, 0.08, 21.4]} />
          <meshStandardMaterial
            color="#263238"
            roughness={0.5}
            metalness={0.35}
          />
        </mesh>
        {[-9.6, -7.2, -4.8, -2.4, 0, 2.4, 4.8, 7.2, 9.6].map((sz) => (
          <mesh key={sz} position={[0, 1.05, sz]}>
            <boxGeometry args={[0.1, 0.145, 0.9]} />
            <meshStandardMaterial color="#d93829" roughness={0.45} />
          </mesh>
        ))}
      </group>
      {eastPosts.map((pz) => (
        <group key={pz} position={[29.2, 0, pz]}>
          <mesh position={[0, 0.64, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.14, 1.28, 0.14]} />
            <meshStandardMaterial
              color="#263238"
              roughness={0.5}
              metalness={0.35}
            />
          </mesh>
          <mesh position={[0, 1.3, 0]}>
            <boxGeometry args={[0.18, 0.06, 0.18]} />
            <meshStandardMaterial color="#e6b43c" roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Closed motorized road barrier across Middle South Avenue past St. Maple Cathedral */}
      <group position={[23.7, 0, 38.2]}>
        {[-5.3, 5.3].map((hx) => (
          <group key={hx} position={[hx, 0, 0]}>
            <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.42, 1.12, 0.38]} />
              <meshStandardMaterial
                color="#263238"
                roughness={0.5}
                metalness={0.35}
              />
            </mesh>
            <mesh position={[0, 1.14, 0]}>
              <boxGeometry args={[0.46, 0.08, 0.42]} />
              <meshStandardMaterial color="#e6b43c" roughness={0.4} />
            </mesh>
            <mesh position={[0, 1.24, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 0.12, 12]} />
              <meshStandardMaterial
                color="#f87171"
                emissive="#ef4444"
                emissiveIntensity={1.6}
                roughness={0.25}
              />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.96, 0]} castShadow>
          <boxGeometry args={[10.6, 0.14, 0.08]} />
          <meshStandardMaterial color="#f5f5f5" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.54, 0]} castShadow>
          <boxGeometry args={[10.6, 0.08, 0.07]} />
          <meshStandardMaterial
            color="#263238"
            roughness={0.5}
            metalness={0.35}
          />
        </mesh>
        {roadStripes.map((sx) => (
          <mesh key={sx} position={[sx, 0.96, 0]}>
            <boxGeometry args={[0.55, 0.148, 0.09]} />
            <meshStandardMaterial color="#d93829" roughness={0.45} />
          </mesh>
        ))}
      </group>

      {/* Low steel perimeter fence behind Cathedral South Promenade blocking Row 2/3 West houses */}
      <group position={[0.4, 0, 39.2]}>
        <mesh position={[0, 0.98, 0]} castShadow receiveShadow>
          <boxGeometry args={[35.8, 0.08, 0.08]} />
          <meshStandardMaterial
            color="#263238"
            roughness={0.5}
            metalness={0.35}
          />
        </mesh>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[35.8, 0.07, 0.07]} />
          <meshStandardMaterial
            color="#263238"
            roughness={0.5}
            metalness={0.35}
          />
        </mesh>
      </group>
      {southPosts.map((px) => (
        <mesh key={px} position={[px, 0.56, 39.2]} castShadow receiveShadow>
          <boxGeometry args={[0.12, 1.12, 0.12]} />
          <meshStandardMaterial
            color="#263238"
            roughness={0.5}
            metalness={0.35}
          />
        </mesh>
      ))}
    </group>
  );
}

// Begin progressive landmark mounting before the player reaches the South Gate.
// The early stages build shared procedural textures over yielded frames, while
// later geometry stages remain budget-scheduled and the original landmark stays
// visible once loaded. The spawn remains outside the park trigger.
const CATHEDRAL_MOUNT_ENTER_DIST = 28;
const CATHEDRAL_MOUNT_EXIT_DIST = 40;
const PARK_MOUNT_ENTER_DIST = 40;
const PARK_MOUNT_EXIT_DIST = 52;

function distanceToAabbXZ(
  px: number,
  pz: number,
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
): number {
  const dx = px < minX ? minX - px : px > maxX ? px - maxX : 0;
  const dz = pz < minZ ? minZ - pz : pz > maxZ ? pz - maxZ : 0;
  return Math.hypot(dx, dz);
}

function isMovingTowardAabb(
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
): boolean {
  if (!localPlayerRuntime.moving) return false;
  const targetX = Math.max(minX, Math.min(maxX, localPlayerRuntime.avatarX));
  const targetZ = Math.max(minZ, Math.min(maxZ, localPlayerRuntime.avatarZ));
  const towardX = targetX - localPlayerRuntime.avatarX;
  const towardZ = targetZ - localPlayerRuntime.avatarZ;
  return (
    towardX * localPlayerRuntime.actualMoveX +
      towardZ * localPlayerRuntime.actualMoveZ >
    0.15
  );
}

const CountyScene = memo(
  function CountyScene({
    x,
    z,
    night,
    scene,
  }: {
    x: number;
    z: number;
    night: boolean;
    scene: Group;
  }) {
    const [cathedralStage, setCathedralStage] = useState(0);
    const [parkStage, setParkStage] = useState(0);
    const [cathedralTextures, setCathedralTextures] =
      useState<CathedralTextureSet | null>(null);
    const [parkTextures, setParkTextures] = useState<ParkTextureSet | null>(
      null,
    );
    const fenceGroupRef = useRef<Group>(null);
    const alleyGroupRef = useRef<Group>(null);
    const cathedralMainGroupRef = useRef<Group>(null);
    const parkGroupRef = useRef<Group>(null);

    const cathedralMountedRef = useRef(false);
    const parkMountedRef = useRef(false);

    const cathedralDist = distanceToAabbXZ(
      x,
      z,
      CHURCH_PRECINCT_BOUNDS.minX,
      CHURCH_PRECINCT_BOUNDS.minZ,
      CHURCH_PRECINCT_BOUNDS.maxX,
      CHURCH_PRECINCT_BOUNDS.maxZ,
    );
    const parkDist = distanceToAabbXZ(
      x,
      z,
      EUROPEAN_PARK_BOUNDS.minX,
      EUROPEAN_PARK_BOUNDS.minZ,
      EUROPEAN_PARK_BOUNDS.maxX,
      EUROPEAN_PARK_BOUNDS.maxZ,
    );

    const showCathedral = cathedralMountedRef.current
      ? cathedralDist <= CATHEDRAL_MOUNT_EXIT_DIST
      : cathedralDist <= CATHEDRAL_MOUNT_ENTER_DIST &&
        (cathedralDist <= 18 ||
          isMovingTowardAabb(
            CHURCH_PRECINCT_BOUNDS.minX,
            CHURCH_PRECINCT_BOUNDS.minZ,
            CHURCH_PRECINCT_BOUNDS.maxX,
            CHURCH_PRECINCT_BOUNDS.maxZ,
          ));
    const showPark = parkMountedRef.current
      ? parkDist <= PARK_MOUNT_EXIT_DIST
      : parkDist <= PARK_MOUNT_ENTER_DIST &&
        (parkDist <= 22 ||
          isMovingTowardAabb(
            EUROPEAN_PARK_BOUNDS.minX,
            EUROPEAN_PARK_BOUNDS.minZ,
            EUROPEAN_PARK_BOUNDS.maxX,
            EUROPEAN_PARK_BOUNDS.maxZ,
          ));

    useEffect(() => {
      cathedralMountedRef.current = showCathedral;
      parkMountedRef.current = showPark;
    }, [showCathedral, showPark]);

    // Time-sliced progressive mounting for Cathedral (4 stages across budgeted frames)
    useEffect(() => {
      if (!showCathedral) {
        frameBudgetScheduler.cancel("mount:cathedral");
        setCathedralStage(0);
        return;
      }
      if (cathedralStage < 4) {
        frameBudgetScheduler.enqueue("mount:cathedral", 500, () => {
          setCathedralStage((s) => (s < 4 ? s + 1 : s));
        });
      }
      return () => frameBudgetScheduler.cancel("mount:cathedral");
    }, [showCathedral, cathedralStage]);

    // Time-sliced progressive mounting for European Royal Park (2 stages across budgeted frames)
    useEffect(() => {
      if (!showPark) {
        frameBudgetScheduler.cancel("mount:park");
        setParkStage(0);
        return;
      }
      if (parkStage < 2) {
        frameBudgetScheduler.enqueue("mount:park", 450, () => {
          setParkStage((s) => (s < 2 ? s + 1 : s));
        });
      }
      return () => frameBudgetScheduler.cancel("mount:park");
    }, [showPark, parkStage]);

    const extensionsMesh = scene.getObjectByName("Extensions") as Mesh | null;
    const lanternsMesh = scene.getObjectByName("Lanterns") as Mesh | null;
    const southBlocksMesh = scene.getObjectByName("South_blocks") as
      Mesh | null | undefined;
    const southBlocksFallback =
      southBlocksMesh ??
      (scene.children.find(
        (o) =>
          o instanceof Mesh &&
          (o.name === "South blocks" || o.name === "South_blocks"),
      ) as Mesh | undefined);
    const eastBlocksMesh = scene.getObjectByName("East_blocks") as
      Mesh | null | undefined;
    const eastBlocksFallback =
      eastBlocksMesh ??
      (scene.children.find(
        (o) =>
          o instanceof Mesh &&
          (o.name === "East blocks" || o.name === "East_blocks"),
      ) as Mesh | undefined);
    const openedExtensionsGeo = useMemo(
      () =>
        extensionsMesh
          ? createOpenedExtensionsGeometry(extensionsMesh.geometry)
          : null,
      [extensionsMesh],
    );
    const clearedLanternsGeo = useMemo(
      () =>
        lanternsMesh
          ? createClearedLanternsGeometry(lanternsMesh.geometry)
          : null,
      [lanternsMesh],
    );
    const clearedSouthBlocksGeo = useMemo(
      () =>
        southBlocksFallback
          ? createClearedSouthBlocksGeometry(southBlocksFallback.geometry)
          : null,
      [southBlocksFallback],
    );
    const clearedEastBlocksGeo = useMemo(
      () =>
        eastBlocksFallback
          ? createClearedEastBlocksGeometry(eastBlocksFallback.geometry)
          : null,
      [eastBlocksFallback],
    );
    useEffect(
      () => () => {
        openedExtensionsGeo?.dispose();
        clearedLanternsGeo?.dispose();
        clearedSouthBlocksGeo?.dispose();
        clearedEastBlocksGeo?.dispose();
      },
      [
        openedExtensionsGeo,
        clearedLanternsGeo,
        clearedSouthBlocksGeo,
        clearedEastBlocksGeo,
      ],
    );
    const needCathedralTextures = cathedralStage >= 1 || parkStage >= 1;
    const needParkTextures = parkStage >= 1;

    useEffect(() => {
      if (!needCathedralTextures) {
        setCathedralTextures(null);
        return;
      }
      let active = true;
      let acquired = false;
      void import("./cathedralTextures").then(
        async ({
          createCathedralTextureSet,
          createCathedralTextureSetAsync,
        }) => {
          if (!active) return;
          let set: CathedralTextureSet | null = null;
          if (assetCacheManager.has("textures:cathedral")) {
            set = assetCacheManager.acquire(
              "textures:cathedral",
              createCathedralTextureSet,
              (t) => t.dispose(),
            );
          } else {
            const built = await createCathedralTextureSetAsync(() => !active);
            if (!built) return;
            if (!active) {
              built.dispose();
              return;
            }
            set = assetCacheManager.acquire(
              "textures:cathedral",
              () => built,
              (t) => t.dispose(),
            );
            if (set !== built) {
              built.dispose();
            }
          }
          acquired = true;
          setCathedralTextures(set);
        },
      );
      return () => {
        active = false;
        if (acquired) assetCacheManager.release("textures:cathedral");
      };
    }, [needCathedralTextures]);

    useEffect(() => {
      if (!needParkTextures) {
        setParkTextures(null);
        return;
      }
      let active = true;
      let acquired = false;
      void import("./parkTextures").then(
        async ({ createParkTextureSet, createParkTextureSetAsync }) => {
          if (!active) return;
          let set: ParkTextureSet | null = null;
          if (assetCacheManager.has("textures:park")) {
            set = assetCacheManager.acquire(
              "textures:park",
              createParkTextureSet,
              (t) => t.dispose(),
            );
          } else {
            const built = await createParkTextureSetAsync(() => !active);
            if (!built) return;
            if (!active) {
              built.dispose();
              return;
            }
            set = assetCacheManager.acquire(
              "textures:park",
              () => built,
              (t) => t.dispose(),
            );
            if (set !== built) {
              built.dispose();
            }
          }
          acquired = true;
          setParkTextures(set);
        },
      );
      return () => {
        active = false;
        if (acquired) assetCacheManager.release("textures:park");
      };
    }, [needParkTextures]);

    useLayoutEffect(() => {
      if (cathedralStage >= 2 && cathedralTextures && fenceGroupRef.current) {
        registerStaticWorldObject(
          "district:cathedral-fence",
          fenceGroupRef.current,
          "landmark",
        );
        gpuWarmupManager.enqueue(
          "warmup:cathedral-fence",
          fenceGroupRef.current,
          undefined,
          80,
        );
      }
      return () => {
        if (cathedralStage < 2) {
          unregisterStaticWorldObject("district:cathedral-fence");
        }
      };
    }, [cathedralStage, cathedralTextures]);

    useLayoutEffect(() => {
      if (cathedralStage >= 3 && cathedralTextures && alleyGroupRef.current) {
        registerStaticWorldObject(
          "district:cathedral-alley",
          alleyGroupRef.current,
          "landmark",
        );
        gpuWarmupManager.enqueue(
          "warmup:cathedral-alley",
          alleyGroupRef.current,
          undefined,
          70,
        );
      }
      return () => {
        if (cathedralStage < 3) {
          unregisterStaticWorldObject("district:cathedral-alley");
        }
      };
    }, [cathedralStage, cathedralTextures]);

    useLayoutEffect(() => {
      if (
        cathedralStage >= 4 &&
        cathedralTextures &&
        cathedralMainGroupRef.current
      ) {
        registerStaticWorldObject(
          "district:cathedral-main",
          cathedralMainGroupRef.current,
          "landmark",
        );
        gpuWarmupManager.enqueue(
          "warmup:cathedral-main",
          cathedralMainGroupRef.current,
          undefined,
          60,
        );
      }
      return () => {
        if (cathedralStage < 4) {
          unregisterStaticWorldObject("district:cathedral-main");
        }
      };
    }, [cathedralStage, cathedralTextures]);

    useLayoutEffect(() => {
      if (
        parkStage >= 2 &&
        cathedralTextures &&
        parkTextures &&
        parkGroupRef.current
      ) {
        registerStaticWorldObject(
          "district:park",
          parkGroupRef.current,
          "landmark",
        );
        gpuWarmupManager.enqueue(
          "warmup:park",
          parkGroupRef.current,
          undefined,
          50,
        );
      }
      return () => {
        if (parkStage < 2) {
          unregisterStaticWorldObject("district:park");
        }
      };
    }, [parkStage, cathedralTextures, parkTextures]);
    const gx = Math.round(x / 10),
      gz = Math.round(z / 10);
    const groups = useMemo(() => {
      const batches = new Map<string, { model: Mesh; points: number[][] }>();
      for (const tree of belt.trees) {
        if (
          isTreeInsideChurchPrecinct(tree[0], tree[1]) ||
          isTreeInsideEuropeanPark(tree[0], tree[1])
        ) {
          continue;
        }
        const d = Math.hypot(tree[0] - gx * 10, tree[1] - gz * 10);
        if (d >= 221) continue;
        const lod = d < 38 ? "Maple_near" : "Maple_distant";
        const sector = Math.floor((Math.atan2(tree[1], tree[0]) * 4) / Math.PI);
        const id = lod + sector;
        if (!batches.has(id))
          batches.set(id, {
            model: scene.getObjectByName(lod) as Mesh,
            points: [],
          });
        batches.get(id)!.points.push(tree);
      }
      return [...batches];
    }, [gx, gz, scene]);
    return (
      <>
        {scene.children.map((o) =>
          o instanceof Mesh &&
          (o.name === "Office_lights" || o.name === "Lanterns") ? (
            <mesh
              key={o.name}
              visible={night || o.name === "Lanterns"}
              geometry={
                o.name === "Lanterns" && clearedLanternsGeo
                  ? clearedLanternsGeo
                  : o.geometry
              }
            >
              <meshBasicMaterial
                vertexColors
                color={
                  o.name === "Lanterns"
                    ? night
                      ? "#fff4cc"
                      : "#dfd6c4"
                    : "#ffffff"
                }
                toneMapped={!(o.name === "Lanterns" && night)}
              />
            </mesh>
          ) : o instanceof Mesh && !o.name.startsWith("Maple_") ? (
            <mesh
              key={o.name}
              geometry={
                o.name === "Extensions" && openedExtensionsGeo
                  ? openedExtensionsGeo
                  : (o.name === "South blocks" || o.name === "South_blocks") &&
                      clearedSouthBlocksGeo
                    ? clearedSouthBlocksGeo
                    : (o.name === "East blocks" || o.name === "East_blocks") &&
                        clearedEastBlocksGeo
                      ? clearedEastBlocksGeo
                      : o.geometry
              }
              material={o.material}
              dispose={null}
            />
          ) : null,
        )}
        <EastAvenueTwoWayMarkings />
        <OpenedSouthGate />
        <SouthResidentialFences />
        {cathedralStage >= 2 && cathedralTextures && (
          <Suspense fallback={null}>
            <group ref={fenceGroupRef}>
              <ChurchPrecinctFence night={night} textures={cathedralTextures} />
            </group>
            {cathedralStage >= 3 && (
              <group ref={alleyGroupRef}>
                <CathedralChristmasAlley
                  night={night}
                  textures={cathedralTextures}
                />
              </group>
            )}
            {cathedralStage >= 4 && (
              <group ref={cathedralMainGroupRef}>
                <GrandCathedral night={night} textures={cathedralTextures} />
              </group>
            )}
          </Suspense>
        )}
        {parkStage >= 2 && cathedralTextures && parkTextures && (
          <Suspense fallback={null}>
            <group
              ref={parkGroupRef}
              position={[EUROPEAN_PARK_OFFSET.x, 0, EUROPEAN_PARK_OFFSET.z]}
            >
              <EuropeanRoyalPark
                night={night}
                textures={cathedralTextures}
                parkTextures={parkTextures}
              />
            </group>
          </Suspense>
        )}
        <StreetLampLighting
          lamps={SOUTH_BOULEVARD_STREETLAMPS}
          night={night}
          playerX={x}
          playerZ={z}
          maxLights={0}
        />
        {groups.map(([id, batch]) => (
          <ProgressiveGrove
            key={id}
            id={id}
            {...batch}
            playerX={x}
            playerZ={z}
          />
        ))}
      </>
    );
  },
  (a, b) =>
    a.scene === b.scene &&
    a.night === b.night &&
    Math.round(a.x / 10) === Math.round(b.x / 10) &&
    Math.round(a.z / 10) === Math.round(b.z / 10),
);

export const County = memo(function County({
  x,
  z,
  night,
}: {
  x: number;
  z: number;
  night: boolean;
}) {
  const gltf = useStreamedGltf(
    "/assets/3d/environment/County.glb",
    "county",
    9_500,
  );
  const mounted = useProgressiveMount(
    "county",
    !!gltf,
    9_500,
    undefined,
    gltf?.scene,
  );
  if (!gltf || !mounted) return null;
  return <CountyScene x={x} z={z} night={night} scene={gltf.scene} />;
});
