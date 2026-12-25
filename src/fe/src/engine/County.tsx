import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useLoader } from "@react-three/fiber";
import { Color, InstancedMesh, Matrix4, Mesh, BackSide, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import belt from "../../public/assets/3d/environment/county.json";
import {
  createClearedLanternsGeometry,
  createClearedSouthBlocksGeometry,
  createOpenedExtensionsGeometry,
  isTreeInsideChurchPrecinct,
  isTreeInsideEuropeanPark,
} from "./southExtension";
import { createCathedralTextureSet } from "./cathedralTextures";
import { createParkTextureSet } from "./parkTextures";
import { CathedralChristmasAlley } from "./CathedralChristmasAlley";
import { ChurchPrecinctFence } from "./ChurchPrecinctFence";
import { EuropeanRoyalPark } from "./EuropeanRoyalPark";
import { GrandCathedral } from "./GrandCathedral";
import { StreetLampLighting, type StreetLampSpot } from "./StreetLampLighting";

const SOUTH_BOULEVARD_STREETLAMPS: readonly StreetLampSpot[] = [
  { x: 20.99, z: 23.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 26.61, z: 23.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 20.99, z: 49.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 26.61, z: 49.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 20.99, z: 62.165, bulbY: 4.832, includeBulbMesh: false },
  { x: 26.61, z: 62.165, bulbY: 4.832, includeBulbMesh: false },
];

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

function Grove({ model, points }: { model: Mesh; points: number[][] }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const trees = ref.current!,
      matrix = new Matrix4();
    points.forEach(([x, z, s], i) =>
      trees.setMatrixAt(i, matrix.makeScale(s, s, s).setPosition(x, -0.15, z)),
    );
    trees.instanceMatrix.needsUpdate = true;
    trees.computeBoundingSphere();
  }, [points]);
  return (
    <instancedMesh
      ref={ref}
      args={[model.geometry, model.material, points.length]}
      dispose={null}
    />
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

export const County = memo(
  function County({ x, z, night }: { x: number; z: number; night: boolean }) {
    const { scene } = useLoader(
      GLTFLoader,
      "/assets/3d/environment/County.glb",
    );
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
    const cathedralTextures = useMemo(() => createCathedralTextureSet(), []);
    const parkTextures = useMemo(() => createParkTextureSet(), []);
    useEffect(
      () => () => {
        openedExtensionsGeo?.dispose();
        clearedLanternsGeo?.dispose();
        clearedSouthBlocksGeo?.dispose();
        cathedralTextures.dispose();
        parkTextures.dispose();
      },
      [
        openedExtensionsGeo,
        clearedLanternsGeo,
        clearedSouthBlocksGeo,
        cathedralTextures,
        parkTextures,
      ],
    );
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
        const sector = Math.floor(
          (Math.atan2(tree[1] - gz * 10, tree[0] - gx * 10) * 4) / Math.PI,
        );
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
            night || o.name === "Lanterns" ? (
              <mesh
                key={o.name}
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
            ) : null
          ) : o instanceof Mesh && !o.name.startsWith("Maple_") ? (
            <mesh
              key={o.name}
              geometry={
                o.name === "Extensions" && openedExtensionsGeo
                  ? openedExtensionsGeo
                  : (o.name === "South blocks" || o.name === "South_blocks") &&
                      clearedSouthBlocksGeo
                    ? clearedSouthBlocksGeo
                    : o.geometry
              }
              material={o.material}
              dispose={null}
            />
          ) : null,
        )}
        <OpenedSouthGate />
        <ChurchPrecinctFence night={night} textures={cathedralTextures} />
        <CathedralChristmasAlley night={night} textures={cathedralTextures} />
        <GrandCathedral night={night} textures={cathedralTextures} />
        <EuropeanRoyalPark
          night={night}
          textures={cathedralTextures}
          parkTextures={parkTextures}
        />
        <StreetLampLighting
          lamps={SOUTH_BOULEVARD_STREETLAMPS}
          night={night}
          playerX={x}
          playerZ={z}
        />
        {groups.map(([id, batch]) => (
          <Grove key={id} {...batch} />
        ))}
      </>
    );
  },
  (a, b) =>
    a.night === b.night &&
    Math.round(a.x / 10) === Math.round(b.x / 10) &&
    Math.round(a.z / 10) === Math.round(b.z / 10),
);
