import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { InstancedMesh, Matrix4, MathUtils } from "three";
import { cells, distance } from "./city";
import { markers } from "./world";
import { people } from "./people";
const fronts = [
  ...cells.flatMap((c) =>
    c.lots.map((l) => ({ x: l.x, z: l.z, width: l.width, opening: 1.72 })),
  ),
  ...markers
    .filter((m) => m.objectId.startsWith("DOOR_"))
    .map((m) => ({
      x: m.position[0],
      z: m.position[2],
      width: 8.4,
      opening: 1.48,
    })),
];
const transform = new Matrix4();
export function Entrances() {
  const glass = useRef<InstancedMesh>(null),
    frames = useRef<InstancedMesh>(null);
  const slides = useRef(fronts.map(() => 0));
  useFrame(({ camera }, dt) => {
    const panes = glass.current!,
      trim = frames.current!;
    let i = 0,
      j = 0;
    for (const [index, f] of fronts.entries()) {
      if (distance(camera.position, f) > 42) continue;
      const active =
        distance(camera.position, f) < 2.8 ||
        people.some((p) => !p.riding && distance(p, f) < 2.2);
      const slide = (slides.current[index] = MathUtils.damp(
        slides.current[index],
        active ? 1 : 0,
        14,
        dt,
      ));
      for (const t of [-1, 1]) {
        const half = f.opening / 2;
        const x = f.x + t * half * (0.5 + slide);
        panes.setMatrixAt(
          i++,
          transform
            .makeScale(half, 2.57, 0.035)
            .setPosition(x, 1.29, f.z + 0.15),
        );
        panes.setMatrixAt(
          i++,
          transform
            .makeScale(f.width / 2 - 1.21, 1.6, 0.026)
            .setPosition(f.x + t * (f.width / 4 + 0.46), 1.73, f.z),
        );
        for (const sign of [-1, 1]) {
          trim.setMatrixAt(
            j++,
            transform
              .makeScale(0.045, 2.57, 0.072)
              .setPosition(x + sign * (half / 2 - 0.022), 1.29, f.z + 0.15),
          );
          trim.setMatrixAt(
            j++,
            transform
              .makeScale(half, 0.09, 0.072)
              .setPosition(x, 1.29 + sign * 1.24, f.z + 0.15),
          );
        }
        trim.setMatrixAt(
          j++,
          transform
            .makeScale(0.05, 0.41, 0.18)
            .setPosition(x - t * 0.13, 1.14, f.z + 0.15),
        );
      }
    }
    panes.count = i;
    trim.count = j;
    panes.instanceMatrix.needsUpdate = true;
    trim.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh
        ref={glass}
        args={[undefined, undefined, fronts.length * 4]}
        frustumCulled={false}
      >
        <boxGeometry />
        <meshStandardMaterial
          color="#91d3de"
          metalness={0.15}
          roughness={0.16}
          transparent
          opacity={0.19}
          depthWrite={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={frames}
        args={[undefined, undefined, fronts.length * 10]}
        frustumCulled={false}
      >
        <boxGeometry />
        <meshStandardMaterial color="#284248" />
      </instancedMesh>
    </>
  );
}
