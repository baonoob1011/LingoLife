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
    function line(
      ax: number,
      az: number,
      bx: number,
      bz: number,
      r: number,
      g: number,
      blue: number,
    ) {
      pos.setXYZ(i, ax, 0.18, az);
      color.setXYZ(i++, r, g, blue);
      pos.setXYZ(i, bx, 0.18, bz);
      color.setXYZ(i++, r, g, blue);
    }
    for (let li = 0; li < lanes.length; li++) {
      const l = lanes[li];
      line(l.a.x, l.a.z, l.b.x, l.b.z, 1, 1, 1);
      const red = redAt(clock.elapsedTime, l.a.x === l.b.x);
      const p0 = lanePoint(l, 4);
      const p1 = lanePoint(l, distance(l.a, l.b) - 4);
      line(p0.x, p0.z, p1.x, p1.z, +red, +!red, 0);
    }
    for (let wi = 0; wi < walks.length; wi++) {
      const a = walks[wi];
      for (let bi = 0; bi < a.links.length; bi++) {
        const b = a.links[bi];
        line(a.x, a.z, b.x, b.z, 0, 0.7, 1);
      }
    }
    const drawActor = (
      x: number,
      z: number,
      yaw: number,
      route: Point[],
      dx: number,
      dz: number,
    ) => {
      for (let ri = 0; ri < route.length; ri++) {
        const fromX = ri === 0 ? x : route[ri - 1].x;
        const fromZ = ri === 0 ? z : route[ri - 1].z;
        line(fromX, fromZ, route[ri].x, route[ri].z, 1, 0.6, 0.1);
      }
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const c0x = x - dx * cos - dz * sin;
      const c0z = z + dx * sin - dz * cos;
      const c1x = x + dx * cos - dz * sin;
      const c1z = z - dx * sin - dz * cos;
      const c2x = x + dx * cos + dz * sin;
      const c2z = z - dx * sin + dz * cos;
      const c3x = x - dx * cos + dz * sin;
      const c3z = z + dx * sin + dz * cos;
      line(c0x, c0z, c1x, c1z, 1, 0, 0.8);
      line(c1x, c1z, c2x, c2z, 1, 0, 0.8);
      line(c2x, c2z, c3x, c3z, 1, 0, 0.8);
      line(c3x, c3z, c0x, c0z, 1, 0, 0.8);
    };
    for (let fi = 0; fi < fleet.length; fi++) {
      const c = fleet[fi];
      drawActor(c.x, c.z, c.yaw, c.plan, 2.1, 1);
    }
    for (let pi = 0; pi < people.length; pi++) {
      const p = people[pi];
      drawActor(p.x, p.z, p.yaw, p.route, 0.3, 0.3);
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
