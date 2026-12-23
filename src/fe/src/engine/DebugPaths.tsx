import { redAt } from "./signals";
import { distance } from "./city";
import { useEffect, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, BufferAttribute } from "three";
import { fleet } from "./traffic";
import { walks, people } from "./people";
import { lanes, lanePoint } from "./lanes";
import type { Point } from "./city";
function Paths() {
  const geometry = useMemo(
    () =>
      new BufferGeometry()
        .setAttribute(
          "position",
          new BufferAttribute(new Float32Array(24000), 3),
        )
        .setAttribute("color", new BufferAttribute(new Float32Array(24000), 3)),
    [],
  );
  useFrame(({ clock }) => {
    let i = 0;
    const pos = geometry.attributes.position,
      color = geometry.attributes.color;
    function line(a: Point, b: Point, r: number, g: number, blue: number) {
      for (const p of [a, b]) {
        pos.setXYZ(i, p.x, 0.18, p.z);
        color.setXYZ(i++, r, g, blue);
      }
    }
    for (const l of lanes) {
      line(l.a, l.b, 1, 1, 1);
      const red = redAt(clock.elapsedTime, l.a.x === l.b.x);
      line(
        lanePoint(l, 4),
        lanePoint(l, distance(l.a, l.b) - 4),
        +red,
        +!red,
        0,
      );
    }
    for (const a of walks) for (const b of a.links) line(a, b, 0, 0.7, 1);
    for (const c of [...fleet, ...people]) {
      const route = "plan" in c ? c.plan : c.route;
      route.forEach((p, i) => line(i ? route[i - 1] : c, p, 1, 0.6, 0.1));
      const dx = "plan" in c ? 2.1 : 0.3,
        dz = "plan" in c ? 1 : 0.3;
      const corners = [
        [-dx, -dz],
        [dx, -dz],
        [dx, dz],
        [-dx, dz],
      ].map(([x, z]) => ({
        x: c.x + x * Math.cos(c.yaw) + z * Math.sin(c.yaw),
        z: c.z - x * Math.sin(c.yaw) + z * Math.cos(c.yaw),
      }));
      corners.forEach((p, i) => line(p, corners[(i + 1) % 4], 1, 0, 0.8));
    }
    geometry.setDrawRange(0, i);
    pos.needsUpdate = true;
    color.needsUpdate = true;
  });
  return (
    <lineSegments geometry={geometry} frustumCulled={false}>
      <lineBasicMaterial vertexColors depthTest={false} />
    </lineSegments>
  );
}
export function DebugPaths() {
  const [show, toggle] = useState(false);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.code === "F3") {
        e.preventDefault();
        toggle((v) => !v);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return show ? <Paths /> : null;
}
