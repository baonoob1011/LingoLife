import { Entrances } from "./Entrances";
import { Suspense, useLayoutEffect, useMemo, useRef, useEffect } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import {
  CanvasTexture,
  InstancedMesh,
  Matrix4,
  Mesh,
  SRGBColorSpace,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { cells, kit, sites } from "./city";
import { fleet } from "./traffic";
type Instance = [number, number, number, number?];
function Batch({ asset, items }: { asset: string; items: Instance[] }) {
  const { scene } = useLoader(GLTFLoader, kit[asset].url);
  const mesh = scene.children[0] as Mesh;
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const group = ref.current!;
    const matrix = new Matrix4();
    items.forEach(([x, z, side, scale = 1], i) =>
      group.setMatrixAt(
        i,
        matrix.makeScale(-side * scale, 1, -side).setPosition(x, 0, z),
      ),
    );
    group.instanceMatrix.needsUpdate = true;
    group.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh
      ref={ref}
      args={[mesh.geometry, mesh.material, items.length]}
      castShadow
      receiveShadow
      dispose={null}
    />
  );
}
export function Sign({
  title,
  x,
  z,
  side,
  y = 3.47,
}: {
  title: string;
  x: number;
  z: number;
  side: number;
  y?: number;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 96;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#153e3b";
    ctx.fillRect(0, 0, 768, 96);
    ctx.fillStyle = "#fff1c9";
    ctx.textAlign = "center";
    ctx.font = "bold 59px Arial";
    ctx.fillText(title, 384, 69, 710);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [title]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[x, y, z]} rotation={[0, side > 0 ? Math.PI : 0, 0]}>
      <planeGeometry args={y === 3.47 ? [5.96, 0.78] : [4, 0.75]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  );
}
export const stats = {
  fps: 0,
  ms: 0,
  calls: 0,
  triangles: 0,
  active: 0,
  vehicles: 0,
  neighbors: 0,
  loaded: 0,
  geometries: 0,
};
function Meter() {
  const sample = useRef({ seconds: 0, frames: 0 });
  useFrame(({ gl, camera }, dt) => {
    const timer = sample.current;
    timer.seconds += dt;
    timer.frames++;
    if (timer.seconds > 0.8) {
      stats.ms = (timer.seconds * 1000) / timer.frames;
      stats.fps = 1000 / stats.ms;
      stats.calls = gl.info.render.calls;
      stats.triangles = gl.info.render.triangles;
      stats.geometries = gl.info.memory.geometries;
      stats.vehicles = fleet.filter(
        (c) =>
          Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < 41,
      ).length;
      timer.seconds = timer.frames = 0;
    }
  });
  return null;
}
function Streets() {
  const { scene } = useLoader(GLTFLoader, "/assets/3d/city/Streets.glb");
  scene.traverse((o) => {
    o.receiveShadow = true;
  });
  return <primitive object={scene} dispose={null} />;
}
export function CityScene({
  x,
  z,
  range,
}: {
  x: number;
  z: number;
  range: number;
}) {
  const gx = Math.round(x / 8) * 8,
    gz = Math.round(z / 8) * 8;
  const content = useMemo(() => {
    const batches = new Map<string, Instance[]>();
    function add(asset: string, x: number, z: number, side: number, scale = 1) {
      if (!batches.has(asset)) batches.set(asset, []);
      batches.get(asset)!.push([x, z, side, scale]);
    }
    const visible = cells.filter(
      (c) => Math.hypot(gx - c.x, gz - c.z) < range + 34,
    );
    const hosts = sites.filter(
      (s) => Math.hypot(gx - s.entrance[0], gz - s.entrance[1]) < 30,
    );
    for (const c of visible) {
      for (const lot of c.lots) add(lot.asset, lot.x, lot.z, lot.side);
      for (const [key, px, pz, side] of c.props)
        if (
          Math.hypot(gx - Number(px), gz - Number(pz)) < range ||
          key === "Harbor" ||
          key === "Parking"
        )
          add(String(key), Number(px), Number(pz), Number(side));
    }
    for (const s of hosts) {
      add(
        s.interior,
        s.entrance[0],
        s.entrance[1] + s.side,
        s.side,
        s.bayScale,
      );
      add("Host" + s.variant, s.npc[0], s.npc[1], s.side);
    }
    return { visible, hosts, batches };
  }, [gx, gz, range]);
  useEffect(() => {
    stats.active = content.hosts.length;
    stats.neighbors = content.visible.length;
    stats.loaded = content.batches.size;
  }, [content]);
  return (
    <>
      <Meter />
      <Streets />
      <Entrances />
      {[...content.batches].map(([key, items]) => (
        <Suspense key={key} fallback={null}>
          <Batch asset={key} items={items} />
        </Suspense>
      ))}
      {sites
        .filter((s) => Math.hypot(s.entrance[0] - gx, s.entrance[1] - gz) < 58)
        .map((s) => (
          <Sign
            key={s.id}
            title={s.name.toUpperCase()}
            x={s.entrance[0]}
            z={s.entrance[1] + s.side * 0.625}
            side={s.side}
          />
        ))}
      {content.hosts.map((s) => (
        <Sign
          key={s.id}
          title={
            s.item +
            "  " +
            (s.price ? "$" + (s.price / 100).toFixed(2) : "FREE")
          }
          x={s.npc[0]}
          z={s.npc[1] + s.side * 2.69}
          side={s.side}
          y={2.26}
        />
      ))}
    </>
  );
}
