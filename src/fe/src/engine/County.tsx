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
  CanvasTexture,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  BackSide,
  SRGBColorSpace,
  Shape,
  Vector3,
  type Group,
} from "three";
import belt from "../../public/assets/3d/environment/county.json";
import {
  CHURCH_PRECINCT_BOUNDS,
  EUROPEAN_PARK_BOUNDS,
  EUROPEAN_PARK_OFFSET,
  PARK_EAST_ROAD_X,
  PARK_NORTH_ROAD_Z,
  PARK_SOUTH_ROAD_Z,
  SOUTH_CATHEDRAL_ROAD_Z,
  createClearedEastBlocksGeometry,
  createClearedLanternsGeometry,
  createClearedSouthBlocksGeometry,
  createOpenedExtensionsGeometry,
  isTreeInsideChurchPrecinct,
  isTreeInsideEuropeanPark,
  isTreeInsidePerimeterBuildings,
} from "./southExtension";
import type { CathedralTextureSet } from "./cathedralTextures";
import type { ParkTextureSet } from "./parkTextures";
import {
  SOUTH_BOULEVARD_STREETLAMPS,
  UNLIT_ZONE_STREETLAMPS,
  StreetLampLighting,
} from "./StreetLampLighting";
import { SaigonSkyline } from "./SaigonSkyline";
import { BUS_STOPS } from "./busBrand";
import { PerimeterBackdropBuildings } from "./PerimeterBackdropBuildings";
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
    [-42.8, -38.23],
    [-26.43, -5.9],
    [5.9, 10.4],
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

function WestAvenueTwoWayMarkings() {
  const centerX = -23.8;
  const lineOffsets = [-0.105, 0.105];
  const yellowSegments: readonly (readonly [number, number])[] = [
    [-48.2, -38.23],
    [-26.43, -5.9],
    [5.9, 15.95],
  ];
  const crosswalkCentersZ = [-37.09, -27.57, -4.76, 4.76];
  const crosswalkStripeXs = [-26.67, -25.95, -25.23, -24.52, -23.8];

  return (
    <group>
      {yellowSegments.map(([minZ, maxZ]) => {
        const length = maxZ - minZ;
        const centerZ = (minZ + maxZ) / 2;
        return lineOffsets.map((dx) => (
          <mesh
            key={`west-yellow-${minZ}-${dx}`}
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
            key={`west-xwalk-${cz}-${sx}`}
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

function SouthCathedralLoopRoad() {
  const roadZ = SOUTH_CATHEDRAL_ROAD_Z;
  const roadHalfW = 3.4;
  const asphaltY = -0.025;
  const paintY = -0.007;
  const lineOffsets = [-0.105, 0.105];
  const ewCrosswalkXs = [-19.04, 19.04];
  const ewStripeOffsetsZ = [-2.7, -1.98, -1.26, -0.54, 0.18, 0.9, 1.62, 2.34];
  const nsCrosswalkZ = roadZ - 4.76;
  const nsJunctionXs = [-23.8, 23.8];
  const nsStripeOffsetsX = [-2.7, -1.98, -1.26, -0.54, 0.18, 0.9, 1.62, 2.34];
  const avenueYellowSegments: readonly (readonly [number, number])[] = [
    [16.17, 37.65],
    [48.0, 70.17],
  ];
  const innerSidewalkSegments: readonly (readonly [number, number])[] = [
    [16.17, 40.0],
    [46.8, 70.17],
  ];

  return (
    <group>
      {/* Main E-W 2-way asphalt roadway between West & Middle South Avenues (x = -20.4..20.4, z = 40.0..46.8) */}
      <mesh
        position={[0, asphaltY, roadZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[40.8, roadHalfW * 2]} />
        <meshStandardMaterial color="#475462" roughness={0.95} />
      </mesh>

      {/* Split inner sidewalks & kerbs on West & Middle South Avenues with clean T-junction openings (z = 40.0..46.8) */}
      {[-1, 1].map((side) =>
        innerSidewalkSegments.map(([minZ, maxZ]) => {
          const len = maxZ - minZ;
          const cz = (minZ + maxZ) / 2;
          return (
            <group key={`inner-sw-${side}-${minZ}`}>
              <mesh
                position={[side * 19.4, 0.0, cz]}
                rotation={[-Math.PI / 2, 0, 0]}
                receiveShadow
              >
                <planeGeometry args={[2.0, len]} />
                <meshStandardMaterial color="#d7bf9b" roughness={0.95} />
              </mesh>
              <mesh
                position={[side * 20.33, 0.012, cz]}
                rotation={[-Math.PI / 2, 0, 0]}
                receiveShadow
              >
                <planeGeometry args={[0.14, len]} />
                <meshStandardMaterial color="#fff4d6" roughness={0.9} />
              </mesh>
            </group>
          );
        }),
      )}

      {/* North sidewalk strip along Cathedral South Promenade (x = -20.4..20.4, z = 37.6..40.0) */}
      <mesh
        position={[0, 0.0, 38.8]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[40.8, 2.4]} />
        <meshStandardMaterial color="#d7bf9b" roughness={0.95} />
      </mesh>
      <mesh
        position={[0, 0.012, 39.93]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[40.8, 0.14]} />
        <meshStandardMaterial color="#fff4d6" roughness={0.9} />
      </mesh>

      {/* South sidewalk strip along south edge of South Cathedral Road (x = -20.4..20.4, z = 46.8..49.2) */}
      <mesh
        position={[0, 0.0, 48.0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[40.8, 2.4]} />
        <meshStandardMaterial color="#d7bf9b" roughness={0.95} />
      </mesh>
      <mesh
        position={[0, 0.012, 46.87]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[40.8, 0.14]} />
        <meshStandardMaterial color="#fff4d6" roughness={0.9} />
      </mesh>

      {/* Double yellow center line along South Cathedral Road (stops cleanly before east & west crosswalks) */}
      {lineOffsets.map((dz) => (
        <mesh
          key={`south-cathedral-yellow-${dz}`}
          position={[0, paintY, roadZ + dz]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[35.7, 0.085]} />
          <meshStandardMaterial color="#ffbf31" roughness={0.95} />
        </mesh>
      ))}

      {/* Double yellow center lines along West & Middle South Avenues with clean breaks at both T-junctions */}
      {nsJunctionXs.map((ax) =>
        avenueYellowSegments.map(([minZ, maxZ]) => {
          const len = maxZ - minZ;
          const cz = (minZ + maxZ) / 2;
          return lineOffsets.map((dx) => (
            <mesh
              key={`south-ave-yellow-${ax}-${minZ}-${dx}`}
              position={[ax + dx, paintY, cz]}
              rotation={[-Math.PI / 2, 0, 0]}
              receiveShadow
            >
              <planeGeometry args={[0.085, len]} />
              <meshStandardMaterial color="#ffbf31" roughness={0.95} />
            </mesh>
          ));
        }),
      )}

      {/* Crosswalks across South Cathedral Road at West & East T-junctions */}
      {ewCrosswalkXs.map((cx) =>
        ewStripeOffsetsZ.map((dz) => (
          <mesh
            key={`south-ew-xwalk-${cx}-${dz}`}
            position={[cx, paintY, roadZ + dz]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[1.55, 0.36]} />
            <meshStandardMaterial color="#e5e7eb" roughness={0.95} />
          </mesh>
        )),
      )}

      {/* Crosswalks across West & Middle South Avenues entering both T-junctions */}
      {nsJunctionXs.map((jx) =>
        nsStripeOffsetsX.map((dx) => (
          <mesh
            key={`south-ns-xwalk-${jx}-${dx}`}
            position={[jx + dx, paintY, nsCrosswalkZ]}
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

const PARK_WEST_SIDEWALK_START_X = 74.8;
const PARK_WEST_SIDEWALK_WIDTH = 3.0;
const PARK_CROSSWALK_CENTER_X = 76.16;
const PARK_CROSSWALK_LENGTH = 1.55;
const PARK_SIDEWALK_RAMP_DEPTH = 0.8;

function createParkSidewalkRampShape(inwardSign: -1 | 1): Shape {
  const shape = new Shape();
  const crosswalkEdgeX = PARK_CROSSWALK_CENTER_X + PARK_CROSSWALK_LENGTH / 2;
  const widthAtRoadEdge = crosswalkEdgeX - PARK_WEST_SIDEWALK_START_X;
  const inwardShapeY = -inwardSign * PARK_SIDEWALK_RAMP_DEPTH;

  shape.moveTo(0, 0);
  if (inwardSign > 0) {
    shape.lineTo(0, inwardShapeY);
    shape.lineTo(PARK_WEST_SIDEWALK_WIDTH, inwardShapeY);
    shape.lineTo(widthAtRoadEdge, 0);
  } else {
    shape.lineTo(widthAtRoadEdge, 0);
    shape.lineTo(PARK_WEST_SIDEWALK_WIDTH, inwardShapeY);
    shape.lineTo(0, inwardShapeY);
  }
  shape.closePath();

  return shape;
}

function ParkSidewalkRamp({
  edgeZ,
  inwardSign,
}: {
  edgeZ: number;
  inwardSign: -1 | 1;
}) {
  const shape = useMemo(
    () => createParkSidewalkRampShape(inwardSign),
    [inwardSign],
  );

  return (
    <mesh
      position={[PARK_WEST_SIDEWALK_START_X, 0, edgeZ]}
      rotation={[-Math.PI / 2, 0, 0]}
      receiveShadow
    >
      <shapeGeometry args={[shape]} />
      <meshStandardMaterial color="#d7bf9b" roughness={0.95} />
    </mesh>
  );
}

function ParkPerimeterLoopRoad() {
  const northZ = PARK_NORTH_ROAD_Z;
  const southZ = PARK_SOUTH_ROAD_Z;
  const eastX = PARK_EAST_ROAD_X;
  const roadHalfW = 3.4;
  const westSidewalkStartZ = northZ + roadHalfW;
  const westSidewalkEndZ = southZ - roadHalfW;
  const asphaltY = -0.025;
  const paintY = -0.007;
  const lineOffsets = [-0.105, 0.105];
  const ewStripeOffsetsZ = [-2.7, -1.98, -1.26, -0.54, 0.18, 0.9, 1.62, 2.34];
  const parkNorthFencePosts = Array.from({ length: 20 }, (_, i) =>
    Math.min(124.2, 68.0 + i * 2.96),
  );
  const parkEastFencePosts = Array.from({ length: 25 }, (_, i) =>
    Math.min(19.6, -52.0 + i * 2.98),
  );

  return (
    <group>
      {/* North 2-way asphalt road & NE corner box (x = 74.8..121.8, z = -49.6..-42.8) */}
      <mesh
        position={[98.3, asphaltY, northZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[47.0, roadHalfW * 2]} />
        <meshStandardMaterial color="#475462" roughness={0.95} />
      </mesh>
      {/* NW East Avenue asphalt cap (x = 68.0..74.8, z = -49.6..-48.495) */}
      <mesh
        position={[71.4, asphaltY, -49.0475]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[roadHalfW * 2, 1.105]} />
        <meshStandardMaterial color="#475462" roughness={0.95} />
      </mesh>

      {/* South 2-way asphalt road & SE corner box (x = 74.8..121.8, z = 10.4..17.2) */}
      <mesh
        position={[98.3, asphaltY, southZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[47.0, roadHalfW * 2]} />
        <meshStandardMaterial color="#475462" roughness={0.95} />
      </mesh>
      {/* SW East Avenue asphalt cap (x = 68.0..74.8, z = 16.165..17.2) */}
      <mesh
        position={[71.4, asphaltY, 16.6825]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[roadHalfW * 2, 1.035]} />
        <meshStandardMaterial color="#475462" roughness={0.95} />
      </mesh>

      {/* East 2-way asphalt road connecting North & South park roads (x = 115.0..121.8, z = -42.8..10.4) */}
      <mesh
        position={[eastX, asphaltY, -16.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[roadHalfW * 2, 53.2]} />
        <meshStandardMaterial color="#475462" roughness={0.95} />
      </mesh>

      {/* Inner sidewalks & kerbs framing Jardin Royal Park (x = 77.8..112.6, z = -40.4..8.0) */}
      {/* West inner sidewalk along East Avenue east side (x = 74.8..77.8, z = -42.8..10.4) */}
      <mesh
        position={[
          PARK_WEST_SIDEWALK_START_X + PARK_WEST_SIDEWALK_WIDTH / 2,
          0.0,
          (westSidewalkStartZ + westSidewalkEndZ) / 2,
        ]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry
          args={[
            PARK_WEST_SIDEWALK_WIDTH,
            westSidewalkEndZ -
              westSidewalkStartZ -
              PARK_SIDEWALK_RAMP_DEPTH * 2,
          ]}
        />
        <meshStandardMaterial color="#d7bf9b" roughness={0.95} />
      </mesh>
      <ParkSidewalkRamp edgeZ={westSidewalkStartZ} inwardSign={1} />
      <ParkSidewalkRamp edgeZ={westSidewalkEndZ} inwardSign={-1} />
      <mesh
        position={[74.87, 0.012, -16.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[0.14, 53.2]} />
        <meshStandardMaterial color="#fff4d6" roughness={0.9} />
      </mesh>

      {/* North inner sidewalk (x = 77.8..115.0, z = -42.8..-40.4) */}
      <mesh
        position={[96.4, 0.0, -41.6]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[37.2, 2.4]} />
        <meshStandardMaterial color="#d7bf9b" roughness={0.95} />
      </mesh>
      <mesh
        position={[94.9, 0.012, -42.73]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[40.2, 0.14]} />
        <meshStandardMaterial color="#fff4d6" roughness={0.9} />
      </mesh>

      {/* South inner sidewalk (x = 77.8..115.0, z = 8.0..10.4) */}
      <mesh
        position={[96.4, 0.0, 9.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[37.2, 2.4]} />
        <meshStandardMaterial color="#d7bf9b" roughness={0.95} />
      </mesh>
      <mesh
        position={[94.9, 0.012, 10.33]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[40.2, 0.14]} />
        <meshStandardMaterial color="#fff4d6" roughness={0.9} />
      </mesh>

      {/* East inner sidewalk (x = 112.6..115.0, z = -40.4..8.0) */}
      <mesh
        position={[113.8, 0.0, -16.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[2.4, 48.4]} />
        <meshStandardMaterial color="#d7bf9b" roughness={0.95} />
      </mesh>
      <mesh
        position={[114.93, 0.012, -16.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[0.14, 53.2]} />
        <meshStandardMaterial color="#fff4d6" roughness={0.9} />
      </mesh>

      {/* Outer sidewalks & kerbs framing the outer perimeter of the park loop */}
      {/* North outer sidewalk (x = 68.0..124.2, z = -52.0..-49.6) */}
      <mesh
        position={[96.1, 0.0, -50.8]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[56.2, 2.4]} />
        <meshStandardMaterial color="#d7bf9b" roughness={0.95} />
      </mesh>
      <mesh
        position={[94.9, 0.012, -49.67]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[53.8, 0.14]} />
        <meshStandardMaterial color="#fff4d6" roughness={0.9} />
      </mesh>

      {/* South outer sidewalk (x = 68.0..124.2, z = 17.2..19.6) */}
      <mesh
        position={[96.1, 0.0, 18.4]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[56.2, 2.4]} />
        <meshStandardMaterial color="#d7bf9b" roughness={0.95} />
      </mesh>
      <mesh
        position={[94.9, 0.012, 17.27]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[53.8, 0.14]} />
        <meshStandardMaterial color="#fff4d6" roughness={0.9} />
      </mesh>

      {/* East outer sidewalk (x = 121.8..124.2, z = -49.6..17.2) */}
      <mesh
        position={[123.0, 0.0, -16.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[2.4, 66.8]} />
        <meshStandardMaterial color="#d7bf9b" roughness={0.95} />
      </mesh>
      <mesh
        position={[121.87, 0.012, -16.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[0.14, 66.8]} />
        <meshStandardMaterial color="#fff4d6" roughness={0.9} />
      </mesh>

      {/* Double yellow center lines along North, South, and East park perimeter roads */}
      {[northZ, southZ].map((rz) =>
        lineOffsets.map((dz) => (
          <mesh
            key={`park-ew-yellow-${rz}-${dz}`}
            position={[96.2, paintY, rz + dz]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[37.2, 0.085]} />
            <meshStandardMaterial color="#ffbf31" roughness={0.95} />
          </mesh>
        )),
      )}
      {lineOffsets.map((dx) => (
        <mesh
          key={`park-east-yellow-${dx}`}
          position={[eastX + dx, paintY, -16.2]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[0.085, 52.8]} />
          <meshStandardMaterial color="#ffbf31" roughness={0.95} />
        </mesh>
      ))}

      {/* Pedestrian crosswalks where East Avenue east sidewalk meets North & South park roads */}
      {[northZ, southZ].map((rz) =>
        ewStripeOffsetsZ.map((dz) => (
          <mesh
            key={`park-xwalk-${rz}-${dz}`}
            position={[PARK_CROSSWALK_CENTER_X, paintY, rz + dz]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[1.55, 0.36]} />
            <meshStandardMaterial color="#e5e7eb" roughness={0.95} />
          </mesh>
        )),
      )}

      {/* Low steel outer perimeter fences along North (z = -52.0), South (z = 19.6), and East (x = 124.2) edges */}
      {[-52.0, 19.6].map((fz) => (
        <group key={`park-ew-fence-${fz}`} position={[96.1, 0, fz]}>
          <mesh position={[0, 0.98, 0]} castShadow receiveShadow>
            <boxGeometry args={[56.2, 0.08, 0.08]} />
            <meshStandardMaterial
              color="#263238"
              roughness={0.5}
              metalness={0.35}
            />
          </mesh>
          <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
            <boxGeometry args={[56.2, 0.06, 0.06]} />
            <meshStandardMaterial
              color="#37474f"
              roughness={0.55}
              metalness={0.3}
            />
          </mesh>
          {parkNorthFencePosts.map((px) => (
            <mesh
              key={`park-ew-post-${fz}-${px}`}
              position={[px - 96.1, 0.56, 0]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.1, 1.12, 0.1]} />
              <meshStandardMaterial
                color="#263238"
                roughness={0.5}
                metalness={0.35}
              />
            </mesh>
          ))}
        </group>
      ))}
      <group position={[124.2, 0, -16.2]}>
        <mesh position={[0, 0.98, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.08, 0.08, 71.6]} />
          <meshStandardMaterial
            color="#263238"
            roughness={0.5}
            metalness={0.35}
          />
        </mesh>
        <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.06, 0.06, 71.6]} />
          <meshStandardMaterial
            color="#37474f"
            roughness={0.55}
            metalness={0.3}
          />
        </mesh>
        {parkEastFencePosts.map((pz) => (
          <mesh
            key={`park-east-post-${pz}`}
            position={[0, 0.56, pz + 16.2]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.1, 1.12, 0.1]} />
            <meshStandardMaterial
              color="#263238"
              roughness={0.5}
              metalness={0.35}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function SouthResidentialFences() {
  const eastPosts = [
    17.0, 19.4, 21.8, 24.2, 26.6, 29.0, 31.4, 33.8, 36.2, 38.6, 41.0, 43.4,
    45.8, 48.2,
  ];
  const westPosts = Array.from({ length: 41 }, (_, i) => -47.8 + i * 2.4);
  const westStripes = Array.from({ length: 40 }, (_, i) => -46.8 + i * 2.4);
  const southPosts = [
    -29.2, -26.2, -23.2, -20.2, -17.4, -14.4, -11.4, -8.4, -5.4, -2.4, 0.6, 3.6,
    6.6, 9.6, 12.6, 15.6, 18.6, 21.6, 24.6, 27.6, 29.2,
  ];
  const roadStripes = [-4.2, -3.0, -1.8, -0.6, 0.6, 1.8, 3.0, 4.2];
  return (
    <group>
      {/* East outer curb barrier fence bounding Middle South Avenue (x = 29.2, z = 16.5..48.2) */}
      <group position={[29.2, 0, 32.6]}>
        <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.09, 0.14, 31.4]} />
          <meshStandardMaterial color="#f5f5f5" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.07, 0.08, 31.4]} />
          <meshStandardMaterial
            color="#263238"
            roughness={0.5}
            metalness={0.35}
          />
        </mesh>
        {[
          -14.4, -12.0, -9.6, -7.2, -4.8, -2.4, 0, 2.4, 4.8, 7.2, 9.6, 12.0,
          14.4,
        ].map((sz) => (
          <mesh key={sz} position={[0, 1.05, sz]}>
            <boxGeometry args={[0.1, 0.145, 0.9]} />
            <meshStandardMaterial color="#d93829" roughness={0.45} />
          </mesh>
        ))}
      </group>
      {eastPosts.map((pz) => (
        <group key={`post-east-${pz}`} position={[29.2, 0, pz]}>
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

      {/* Continuous straight West outer barrier fence sealing the entire West Avenue perimeter (x = -29.2, z = -48.2..48.2) */}
      <group position={[-29.2, 0, 0]}>
        <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.09, 0.14, 96.4]} />
          <meshStandardMaterial color="#f5f5f5" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.07, 0.08, 96.4]} />
          <meshStandardMaterial
            color="#263238"
            roughness={0.5}
            metalness={0.35}
          />
        </mesh>
        {westStripes.map((sz) => (
          <mesh key={sz} position={[0, 1.05, sz]}>
            <boxGeometry args={[0.1, 0.145, 0.9]} />
            <meshStandardMaterial color="#d93829" roughness={0.45} />
          </mesh>
        ))}
      </group>
      {westPosts.map((pz) => (
        <group key={`post-west-${pz}`} position={[-29.2, 0, pz]}>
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

      {/* Closed motorized road barriers across Middle South & West Avenues south of the Cathedral loop (z = 48.2) */}
      {[23.7, -23.7].map((bx) => (
        <group key={`south-end-barrier-${bx}`} position={[bx, 0, 48.2]}>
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
      ))}

      {/* Low steel perimeter fence along south sidewalk of South Cathedral Road (z = 49.2) */}
      <group position={[0, 0, 49.2]}>
        <mesh position={[0, 0.98, 0]} castShadow receiveShadow>
          <boxGeometry args={[58.4, 0.08, 0.08]} />
          <meshStandardMaterial
            color="#263238"
            roughness={0.5}
            metalness={0.35}
          />
        </mesh>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[58.4, 0.07, 0.07]} />
          <meshStandardMaterial
            color="#263238"
            roughness={0.5}
            metalness={0.35}
          />
        </mesh>
      </group>
      {southPosts.map((px) => (
        <mesh key={px} position={[px, 0.56, 49.2]} castShadow receiveShadow>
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
const CATHEDRAL_MOUNT_ENTER_DIST = 34;
const CATHEDRAL_MOUNT_EXIT_DIST = 55;
const PARK_MOUNT_ENTER_DIST = 48;
const PARK_MOUNT_EXIT_DIST = 72;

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

const BUS_STOP_ROAD_BAYS: readonly {
  id: string;
  x: number;
  z: number;
  rotY: number;
}[] = [
  { id: BUS_STOPS[0].id, x: 60.92, z: -2.33, rotY: 0 },
  { id: BUS_STOPS[1].id, x: 42.28, z: -34.66, rotY: 0 },
  { id: BUS_STOPS[2].id, x: 0, z: 41.07, rotY: 0 },
  { id: BUS_STOPS[3].id, x: 73.73, z: -20, rotY: Math.PI / 2 },
];

function createBusStopZigzagTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#facc15";
    ctx.fillStyle = "#facc15";
    ctx.lineWidth = 8;
    ctx.lineJoin = "miter";

    // Outer dashed/solid yellow bus bay border
    ctx.strokeRect(10, 10, 492, 108);

    // Classic M / zigzag yellow bus-stop road marking across the bay
    ctx.lineWidth = 9;
    ctx.beginPath();
    const segments = 8;
    const startX = 16;
    const endX = 496;
    const stepX = (endX - startX) / segments;
    ctx.moveTo(startX, 110);
    for (let i = 1; i <= segments; i++) {
      const px = startX + i * stepX;
      const py = i % 2 === 1 ? 18 : 110;
      ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Bold "BUS" label in the center
    ctx.font = "900 44px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(71, 84, 98, 0.85)";
    ctx.fillRect(198, 36, 116, 56);
    ctx.fillStyle = "#facc15";
    ctx.fillText("BUS", 256, 66);
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function BusStopRoadMarkings() {
  const texture = useMemo(() => createBusStopZigzagTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <group>
      {BUS_STOP_ROAD_BAYS.map((bay) => (
        <mesh
          key={`bus-bay-${bay.id}`}
          position={[bay.x, -0.005, bay.z]}
          rotation={[-Math.PI / 2, 0, bay.rotY]}
          receiveShadow
        >
          <planeGeometry args={[8.0, 2.05]} />
          <meshStandardMaterial
            map={texture}
            transparent
            roughness={0.92}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

const CountyScene = memo(
  function CountyScene({
    x,
    z,
    night,
    scene,
    onMounted,
  }: {
    x: number;
    z: number;
    night: boolean;
    scene: Group;
    onMounted?: () => void;
  }) {
    useEffect(() => {
      onMounted?.();
    }, [onMounted]);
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
        (cathedralDist <= 24 ||
          isMovingTowardAabb(
            CHURCH_PRECINCT_BOUNDS.minX,
            CHURCH_PRECINCT_BOUNDS.minZ,
            CHURCH_PRECINCT_BOUNDS.maxX,
            CHURCH_PRECINCT_BOUNDS.maxZ,
          ));
    const showPark = parkMountedRef.current
      ? parkDist <= PARK_MOUNT_EXIT_DIST
      : parkDist <= PARK_MOUNT_ENTER_DIST &&
        (parkDist <= 28 ||
          isMovingTowardAabb(
            EUROPEAN_PARK_BOUNDS.minX,
            EUROPEAN_PARK_BOUNDS.minZ,
            EUROPEAN_PARK_BOUNDS.maxX,
            EUROPEAN_PARK_BOUNDS.maxZ,
          ));

    // Once mounted, keep park & cathedral mounted and toggle visibility via
    // `visible={showPark}` / `visible={showCathedral}` so walking away and back
    // never disposes & synchronously rebuilds thousands of procedural meshes.
    useEffect(() => {
      if (showCathedral) cathedralMountedRef.current = true;
      if (showPark) parkMountedRef.current = true;
    }, [showCathedral, showPark]);

    // Time-sliced progressive mounting for Cathedral (4 stages across budgeted frames)
    useEffect(() => {
      if (!showCathedral && !cathedralMountedRef.current) {
        frameBudgetScheduler.cancel("mount:cathedral");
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
      if (!showPark && !parkMountedRef.current) {
        frameBudgetScheduler.cancel("mount:park");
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
          isTreeInsideEuropeanPark(tree[0], tree[1]) ||
          isTreeInsidePerimeterBuildings(tree[0], tree[1])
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
          o instanceof Mesh && o.name === "Lanterns" ? (
            <mesh
              key={o.name}
              geometry={clearedLanternsGeo ? clearedLanternsGeo : o.geometry}
            >
              <meshBasicMaterial
                vertexColors
                color={night ? "#fff4cc" : "#dfd6c4"}
                toneMapped={!night}
              />
            </mesh>
          ) : o instanceof Mesh &&
            !o.name.startsWith("Maple_") &&
            !o.name.startsWith("Skyline") &&
            o.name !== "Office_lights" &&
            o.name !== "Office lights" ? (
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
        <SaigonSkyline night={night} />
        <BusStopRoadMarkings />
        <EastAvenueTwoWayMarkings />
        <WestAvenueTwoWayMarkings />
        <SouthCathedralLoopRoad />
        <ParkPerimeterLoopRoad />
        <PerimeterBackdropBuildings night={night} />
        <SouthResidentialFences />
        {cathedralStage >= 2 && cathedralTextures && (
          <group visible={showCathedral}>
            <Suspense fallback={null}>
              <group ref={fenceGroupRef}>
                <ChurchPrecinctFence
                  night={night}
                  textures={cathedralTextures}
                />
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
          </group>
        )}
        {parkStage >= 2 && cathedralTextures && parkTextures && (
          <Suspense fallback={null}>
            <group
              ref={parkGroupRef}
              visible={showPark}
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
          lamps={UNLIT_ZONE_STREETLAMPS}
          night={night}
          playerX={x}
          playerZ={z}
          maxLights={0}
        />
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
  onMounted,
}: {
  x: number;
  z: number;
  night: boolean;
  onMounted?: () => void;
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
  return (
    <CountyScene
      x={x}
      z={z}
      night={night}
      scene={gltf.scene}
      onMounted={onMounted}
    />
  );
});
