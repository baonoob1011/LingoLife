import { memo, useLayoutEffect, useMemo, useRef } from "react";
import { useLoader } from "@react-three/fiber";
import { Color, InstancedMesh, Matrix4, Mesh, BackSide, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import belt from "../../public/assets/3d/environment/county.json";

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
export const County = memo(
  function County({ x, z, night }: { x: number; z: number; night: boolean }) {
    const { scene } = useLoader(
      GLTFLoader,
      "/assets/3d/environment/County.glb",
    );
    const gx = Math.round(x / 10),
      gz = Math.round(z / 10);
    const groups = useMemo(() => {
      const batches = new Map<string, { model: Mesh; points: number[][] }>();
      for (const tree of belt.trees) {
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
              <mesh key={o.name} geometry={o.geometry}>
                <meshBasicMaterial vertexColors />
              </mesh>
            ) : null
          ) : o instanceof Mesh && !o.name.startsWith("Maple_") ? (
            <mesh
              key={o.name}
              geometry={o.geometry}
              material={o.material}
              dispose={null}
            />
          ) : null,
        )}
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
