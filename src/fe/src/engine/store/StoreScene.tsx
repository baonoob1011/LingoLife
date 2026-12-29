import {
  interiorPlacements,
  type InteriorPlacement,
} from "../interior/layoutRuntime";
import { Suspense } from "react";
import { Products, slot } from "./Products";
import { useEffect, useMemo } from "react";
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { brand, money, seats, stations, store, zones } from "./layout";
import { Resident } from "../Residents";
import { people } from "../people";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { presence } from "./presence";
import { usePortal } from "../Portals";
import { npcToPerson } from "../npcPerson";
const blue = "#0054a6",
  cyan = "#00b6cf",
  ink = "#17324a",
  white = "#f7faf9",
  wood = "#e5ae79",
  orange = "#ff7238";
const hues = [
  "#ec4438",
  "#73af44",
  "#ffb819",
  "#0b8ace",
  "#833585",
  "#ef6989",
  "#16846a",
  "#ef7631",
];
function fitout(placements: InteriorPlacement[] | null) {
  let placementTransform: Matrix4 | null = null;
  const group = new Group();
  const bins = new Map<
    string,
    { shape: BufferGeometry; poses: Matrix4[]; colors: Color[] }
  >();
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 2048;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(0.5, 0.5);
  const tiles = new Map<string, number>();
  const faces: PlaneGeometry[] = [];
  function sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg = blue,
    yaw = 0,
    fg = white,
  ) {
    const key = text + bg + fg;
    let slot = tiles.get(key);
    if (slot === undefined) {
      slot = tiles.size;
      tiles.set(key, slot);
      if (slot >= 256) throw Error("Store sign atlas full");
      ctx.save();
      ctx.translate((slot % 8) * 512, Math.floor(slot / 8) * 128);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 78px Arial";
      ctx.fillText(text, 256, 68, 476);
      ctx.restore();
    }
    const plane = new PlaneGeometry(w, h);
    const uv = plane.attributes.uv;
    for (let i = 0; i < 4; i++)
      uv.setXY(
        i,
        ((slot % 8) + 0.01 + 0.98 * uv.getX(i)) / 8,
        1 - (Math.floor(slot / 8) + 0.03 + 0.94 * (1 - uv.getY(i))) / 32,
      );
    plane.rotateY(yaw).translate(x, y, z);
    if (placementTransform) plane.applyMatrix4(placementTransform);
    faces.push(plane);
  }
  function part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    shape = "box",
  ) {
    let bin = bins.get(shape);
    if (!bin) {
      bin = {
        shape:
          shape === "pouch"
            ? new CylinderGeometry(0.63, 0.54, 1, 4, 1, false, Math.PI / 4)
            : shape === "box" || shape === "light" || shape === "glass"
              ? new BoxGeometry()
              : new CylinderGeometry(
                  shape === "cup" ? 0.5 : 0.42,
                  shape === "cup" ? 0.36 : 0.42,
                  1,
                  10,
                ),
        poses: [],
        colors: [],
      };
      bins.set(shape, bin);
    }
    const pose = new Matrix4().makeScale(w, h, d).setPosition(x, y, z);
    if (placementTransform) pose.premultiply(placementTransform);
    bin.poses.push(pose);
    bin.colors.push(new Color(c));
  }
  const p = part;
  p(0, -0.07, -12, 20, 0.14, 24, "#d0cabe");
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 24; j++)
      p(
        i - 9.5,
        0.01,
        -j - 0.5,
        1,
        0.004,
        1,
        (i + j) % 2 ? "#f1eee5" : "#f7f4ea",
      );
  p(0, 4.1, -12, 20, 0.2, 24, "#ecefe9");
  for (const x of [-10, 10]) {
    p(x, 2, -12, 0.12, 4, 24, "#f0eee3");
    p(x * 0.99, 3.45, -12, 0.1, 0.26, 24, cyan);
  }
  for (const z of [0, -24]) p(0, 2, z, 20, 4, 0.12, white);
  for (let j = 0; j < 8; j++) {
    p(0, 3.98, -1.5 - j * 3, 20, 0.07, 0.07, "#b6c6ce");
    for (const x of [-8, -4, 0, 4, 8])
      p(x, 3.9, -1.5 - j * 3, 2.95, 0.085, 0.34, white, "light");
  }
  p(0, 3.29, -23.88, 20, 1.27, 0.16, blue);
  sign(brand + "   •   FRESH EVERY DAY", 0, 3.34, -23.77, 6, 0.75, blue);
  p(0, 2.77, -23.78, 20, 0.11, 0.09, orange);
  const shelves =
    placements === null
      ? zones.map((_, index) => ({ index, matrix: null as Matrix4 | null }))
      : placements.flatMap(({ renderer, instance, matrix }) => {
          if (renderer !== "gs25-shelf" && renderer !== "gs25-cooler")
            return [];
          const index = zones.findIndex(
            (zone) => zone.name === instance.propertyOverrides?.catalogCategory,
          );
          return index < 0 ? [] : [{ index, matrix }];
        });
  for (const { index: i, matrix } of shelves) {
    const a = zones[i];
    placementTransform = matrix
      ? matrix.clone().multiply(new Matrix4().makeTranslation(-a.x, 0, -a.z))
      : null;
    const { x, z, w, name } = a;
    const sideReveal = 0.01;
    const shelfSpan = w - sideReveal * 2;
    const endReveal = 0.01;
    const baseDepth = 1.1 - endReveal * 2;
    const floorClearance = 0.02;
    const cold = i >= 8;
    p(
      x,
      1 + floorClearance / 2,
      z,
      shelfSpan,
      2 - floorClearance,
      0.12,
      cold ? ink : "#c7d8df",
    );
    p(
      x,
      0.11 + floorClearance / 2,
      z,
      shelfSpan,
      0.22 - floorClearance,
      baseDepth,
      ink,
    );
    p(x, 2.04, z, shelfSpan, 0.13, 1.12, white);
    for (const side of [-1, 1])
      p(
        x + side * (w / 2 - 0.045),
        1 + floorClearance / 2,
        z,
        0.09,
        2 - floorClearance,
        1.1,
        white,
      );
    p(x, 2.28, z, shelfSpan, 0.36, 0.19, cold ? cyan : i % 2 ? blue : ink);
    for (const f of cold ? [1] : [1, -1]) {
      const yaw = f === 1 ? 0 : Math.PI,
        label = cold ? cyan : i % 2 ? blue : ink;
      sign(
        String(i + 1).padStart(2, "0") + "   " + name.toUpperCase(),
        x,
        2.28,
        z + f * 0.11,
        w * 0.75,
        0.34,
        label,
        yaw,
      );
      for (let row = 0; row < 4; row++) {
        const y = 0.25 + row * 0.435;
        p(x, y, z + f * 0.31, shelfSpan, 0.055, 0.5, white);
        p(x, y - 0.028, z + f * 0.565, shelfSpan, 0.083, 0.024, label);
        for (let col = 0; col < 4; col++) {
          const product = slot(a, row, col);
          const cx = x + ((col - 1.5) * (w - 0.23)) / 4;
          sign(
            product.title + "  " + money(product.price),
            cx,
            y - 0.02,
            z + f * 0.582,
            0.76,
            0.092,
            white,
            yaw,
            ink,
          );
        }
      }
    }
    if (cold)
      for (const side of [-1, 1]) {
        const dx = x + (side * w) / 4;
        p(dx, 1.1, z + 0.62, w / 2 - 0.06, 1.91, 0.02, "#9dddee", "glass");
        p(dx - side * (w / 4 - 0.04), 1.09, z + 0.65, 0.06, 1.92, 0.06, ink);
        p(dx - side * (w / 4 - 0.16), 1.07, z + 0.705, 0.046, 0.61, 0.067, ink);
        p(dx, 1.97, z + 0.45, w / 2 - 0.1, 0.04, 0.065, white, "light");
      }
  }
  placementTransform = null;
  const checkouts = placements
    ? placements
        .filter(
          (p) =>
            p.renderer === "gs25-checkout" ||
            p.renderer === "gs25-self-checkout",
        )
        .map((p) => ({
          x: p.renderer === "gs25-self-checkout" ? -8 : -4.55,
          matrix: p.matrix,
        }))
    : [
        { x: -4.55, matrix: null },
        { x: -8, matrix: null },
      ];
  for (const { x, matrix } of checkouts) {
    placementTransform =
      matrix?.clone().multiply(new Matrix4().makeTranslation(-x, 0, 2.9)) ??
      null;
    const w = x === -8 ? 1 : 3.9;
    p(x, 0.52, -2.9, w, 1, 0.85, blue);
    p(x, 1.06, -2.9, w + 0.1, 0.1, 0.94, wood);
    p(x, 1.36, -2.95, 0.09, 0.51, 0.12, ink);
    p(x, 1.58, -2.95, 0.67, 0.44, 0.1, ink);
    sign("TAP TO PAY", x, 1.58, -3.01, 0.58, 0.31, cyan, Math.PI);
    sign(
      x === -8 ? "SELF PAY" : "CHECKOUT",
      x,
      0.67,
      -3.34,
      w * 0.85,
      0.3,
      blue,
      Math.PI,
    );
    p(x, 2.91, -2.9, w, 0.46, 0.2, ink);
    sign(
      x === -8 ? "SELF PAY" : brand + "   CHECKOUT",
      x,
      2.91,
      -3.01,
      w,
      0.43,
      ink,
      Math.PI,
    );
    for (const s of [-1, 1])
      p(x + s * w * 0.4, 3.54, -2.9, 0.025, 0.9, 0.025, ink);
  }
  for (const checkout of checkouts.filter((c) => c.x === -4.55)) {
    placementTransform =
      checkout.matrix
        ?.clone()
        .multiply(new Matrix4().makeTranslation(4.55, 0, 2.9)) ?? null;
    p(-5.8, 1.31, -3, 0.48, 0.4, 0.41, ink);
    p(-5.8, 1.52, -3, 0.42, 0.035, 0.19, white);
    p(-5.8, 1.58, -3, 0.26, 0.13, 0.01, white);
    p(-5.16, 1.16, -3, 0.56, 0.09, 0.51, ink);
    p(-5.16, 1.21, -3, 0.44, 0.018, 0.37, cyan);
    p(-5.16, 1.23, -3, 0.4, 0.014, 0.025, orange);
    for (let j = 0; j < 4; j++) {
      p(-3.12, 1.34, -2.8 - j * 0.063, 0.55, 0.48, 0.055, wood);
      for (const dx of [-0.12, 0.12])
        p(-3.12 + dx, 1.65, -2.8 - j * 0.063, 0.025, 0.18, 0.025, wood);
      p(-3.12, 1.74, -2.8 - j * 0.063, 0.26, 0.025, 0.025, wood);
    }
  }
  placementTransform = null;
  for (let i = 0; i < 5; i++)
    p(-4.6, 0.009, -4 - i * 0.43, 1, 0.007, 0.055, orange);
  for (let i = 0; i < 9; i++) {
    p(-1.5, 0.2 + i * 0.075, -1.19, 0.72, 0.21, 0.62, blue);
    p(-1.5, 0.31 + i * 0.075, -1.19, 0.75, 0.03, 0.65, cyan);
  }
  sign("BASKETS", -1.5, 1.18, -1.4, 0.99, 0.25, ink, Math.PI);
  p(0, 1.84, -0.11, 19.75, 2.67, 0.06, "#8bbccc", "light");
  for (let j = 0; j < 38; j++) {
    const x = j * 0.51 - 9.5,
      h = 0.65 + ((j * 13) % 17) * 0.083;
    p(
      x,
      0.5 + h / 2,
      -0.15,
      0.49,
      h,
      0.02,
      j % 2 ? "#6996ae" : "#598398",
      "light",
    );
    for (let k = 0; k < 6 && k * 0.26 < h - 0.25; k++)
      p(
        x,
        0.7 + k * 0.26,
        -0.166,
        0.32,
        0.098,
        0.009,
        k % 3 ? "#a2ccdd" : "#ffe4a5",
        "light",
      );
  }
  for (let x = -9; x <= 9; x += 2) p(x, 1.8, -0.19, 0.08, 3.52, 0.1, ink);
  p(0, 1.57, -0.18, 19.8, 0.075, 0.05, blue);
  sign("EXIT", 0, 2.93, -0.24, 1.3, 0.37, "#008062", Math.PI);
  p(5.5, 0.96, -0.81, 7, 0.11, 0.8, wood);
  for (const {
    seatPos: [x],
  } of seats) {
    p(x, 0.34, -1.65, 0.1, 0.68, 0.1, ink, "round");
    p(x, 0.68, -1.65, 0.61, 0.1, 0.61, orange, "round");
    p(x, 0.055, -1.65, 0.53, 0.1, 0.53, ink, "round");
    p(x, 0.49, -0.76, 0.09, 0.98, 0.1, ink);
    p(x, 1.24, -0.25, 0.31, 0.17, 0.05, white);
    for (const dx of [-0.06, 0.06])
      p(x + dx, 1.24, -0.29, 0.023, 0.07, 0.025, ink);
    p(x + 0.46, 1.11, -0.75, 0.23, 0.2, 0.15, ink);
    p(x + 0.46, 1.24, -0.75, 0.15, 0.08, 0.02, white);
  }
  p(9.39, 0.5, -10, 1.1, 1, 9.2, wood);
  p(9.39, 1.04, -10, 1.2, 0.09, 9.2, white);
  stations.forEach((name, i) => {
    const z = -6.4 - i * 1.8;
    sign(name.toUpperCase(), 9.86, 2.48, z, 1.72, 0.36, blue, -Math.PI / 2);
    if (i) {
      p(9.4, 1.47, z, 0.76, 0.76, 1, ink);
      p(9, 1.49, z, 0.055, 0.55, 0.79, i === 3 ? "#577689" : white);
      p(8.96, 1.5, z, 0.05, 0.29, 0.49, i === 3 ? ink : cyan);
      p(8.93, 1.61, z + 0.31, 0.04, 0.09, 0.08, orange);
    }
    for (let j = 0; j < 4; j++)
      p(
        9.09,
        1.18 + j * 0.06,
        z + 0.7,
        0.16,
        0.19,
        0.16,
        i === 2 ? orange : white,
        "cup",
      );
  });
  for (let j = 0; j < 3; j++) {
    p(9.43, 0.48, -1 - j * 0.76, 0.72, 0.96, 0.69, [blue, cyan, ink][j]);
    sign(
      ["CANS", "PAPER", "WASTE"][j],
      9.05,
      0.66,
      -1 - j * 0.76,
      0.63,
      0.22,
      ink,
      -Math.PI / 2,
    );
  }
  for (let i = 0; i < 3; i++) {
    const z = -9.35 - i * 0.21;
    p(9.14, 1.17, z, 0.17, 0.18, 0.17, white, "cup");
    for (let j = 0; j < 4; j++) {
      const dx = 9.1 + j * 0.027;
      p(dx, 1.31, z, 0.013, 0.3, 0.015, i === 0 ? wood : ink);
      if (i > 0)
        p(dx, 1.47, z, 0.021, 0.065, 0.042, ink, i === 1 ? "round" : "box");
    }
    p(9.12, 1.21, -12.4 - i * 0.22, 0.15, 0.25, 0.15, hues[i], "round");
    p(9.12, 1.37, -12.4 - i * 0.22, 0.05, 0.08, 0.05, white, "round");
  }
  p(-9, 1.65, -17, 2, 3.3, 6, wood);
  p(-7.97, 1.15, -16, 0.07, 2.3, 1.43, ink);
  sign("STAFF ONLY", -7.91, 1.65, -16, 1.26, 0.25, blue, Math.PI / 2);
  for (const [key, { shape, poses, colors }] of bins) {
    const mat =
      key === "light"
        ? new MeshBasicMaterial()
        : new MeshStandardMaterial({
            roughness: 0.68,
            transparent: key === "glass",
            opacity: key === "glass" ? 0.19 : 1,
            depthWrite: key !== "glass",
          });
    const mesh = new InstancedMesh(shape, mat, poses.length);
    poses.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, colors[i]);
    });
    group.add(mesh);
  }
  const atlas = new CanvasTexture(canvas);
  atlas.colorSpace = SRGBColorSpace;
  atlas.anisotropy = 4;
  group.add(
    new Mesh(mergeGeometries(faces), new MeshBasicMaterial({ map: atlas })),
  );
  return {
    group,
    dispose() {
      atlas.dispose();
      for (const o of group.children) {
        if (o instanceof InstancedMesh) o.dispose();
        if (o instanceof Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      }
    },
  };
}

export default function StoreScene() {
  const machine = useLoader(GLTFLoader, "/assets/3d/rooms/coffee-unit.glb");
  const layout = usePortal((s) => s.visit?.interior ?? null);
  const room = useMemo(
    () =>
      fitout(
        layout && (layout.zones.length || layout.instances.length)
          ? interiorPlacements(layout)
          : null,
      ),
    [layout],
  );
  useEffect(() => () => room.dispose(), [room]);
  const eating = store((s) => s.eating);
  const seat = usePortal((s) => s.seated);
  const npcs = usePortal((s) => s.visit?.npcs ?? []);
  const panel = store((s) => s.panel);
  const visitors = presence((s) => s.others);
  return (
    <>
      <Suspense fallback={null}>
        <Products />
      </Suspense>
      <primitive object={room.group} dispose={null} />
      {seat && eating && (
        <group position={[seat.seatPos[0], 1.11, -1.04]}>
          <mesh>
            <cylinderGeometry args={[0.12, 0.084, 0.18, 16]} />
            <meshStandardMaterial color={orange} />
          </mesh>
          <mesh position-y={0.094}>
            <cylinderGeometry args={[0.117, 0.117, 0.01, 16]} />
            <meshBasicMaterial color="#ffe4ac" />
          </mesh>
          {[0, 0.03].map((dx) => (
            <mesh key={dx} position={[dx + 0.068, 0.18, 0]} rotation-z={-0.42}>
              <boxGeometry args={[0.009, 0.27, 0.009]} />
              <meshStandardMaterial color={wood} />
            </mesh>
          ))}
        </group>
      )}
      <primitive
        object={machine.scene}
        position={[9.4, 1.09, -6.4]}
        rotation-y={-Math.PI / 2}
        dispose={null}
      />
      <hemisphereLight args={["#fffaf2", "#e8ebfc", 2.25]} />
      <directionalLight position={[4, 8, 5]} intensity={1.12} />
      {npcs.map((npc, i) => (
        <Resident
          key={npc.id}
          p={{
            ...npcToPerson(npc, i),
            riding: false,
            moving: false,
            state: "Idle",
          }}
          modelKey={npc.modelKey}
          pose={{
            shirtColor: npc.npcType === "EMPLOYEE" ? blue : undefined,
            carry:
              npc.roleCode === "CASHIER" && panel === "Checkout"
                ? "pos"
                : npc.roleCode === "STOCK_CLERK"
                  ? "tray"
                  : npc.roleCode === "COOK"
                    ? "brew"
                    : "none",
          }}
        />
      ))}
      {visitors.map(({ key, pose: p }, i) => (
        <Resident
          key={key}
          p={{
            ...people[i % people.length],
            id: 180 + i,
            riding: false,
            x: p.x,
            z: p.z,
            yaw: p.yaw,
            moving: false,
            state: p.seat >= 0 ? "Sitting" : "Idle",
          }}
        />
      ))}
    </>
  );
}
