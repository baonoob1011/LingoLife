import {
  type ReactNode,
  useLayoutEffect,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useFrame } from "@react-three/fiber";
import { InstancedMesh, Matrix4, CanvasTexture, SRGBColorSpace } from "three";
import { localPlayerRuntime } from "./multiplayerRuntime";
import { signalAt, signalCorners as corners } from "./signals";

const walkWidth = 0.44;
const walkHeight = 0.5;
const walkCenter = 2.21;
const walkFace = walkWidth / 2 + 0.003;

function panel(height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = height;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return { ctx: canvas.getContext("2d")!, texture };
}

function updatePanel(
  { ctx, texture }: ReturnType<typeof panel>,
  phase: ReturnType<typeof signalAt>,
  foot: boolean,
) {
  const colors = { red: "#ff4945", amber: "#ffc038", green: "#38ff9f" };
  ctx.fillStyle = "#091422";
  ctx.fillRect(0, 0, 192, ctx.canvas.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const color = foot
    ? phase.walk
      ? colors.green
      : colors.red
    : colors[phase.color];
  if (foot) {
    ctx.fillStyle = color;
    ctx.font = "900 51px Arial";
    ctx.fillText(phase.walk ? "WALK" : "WAIT", 96, 44);
  } else {
    (["red", "amber", "green"] as const).forEach((lamp, i) => {
      ctx.fillStyle = phase.color === lamp ? colors[lamp] : "#263545";
      ctx.beginPath();
      ctx.arc(96, 64 + 119 * i, 51, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.font = "bold 120px monospace";
  ctx.fillStyle = color;
  ctx.fillText(
    String(foot ? phase.walkSeconds : phase.seconds).padStart(2, "0"),
    96,
    foot ? 144 : 428,
  );
  texture.needsUpdate = true;
}

type Placement = { x: number; z: number; yaw: number };

function Copies({
  points,
  y,
  children,
}: {
  points: Placement[];
  y: number;
  children: ReactNode;
}) {
  const ref = useRef<InstancedMesh>(null!);
  useLayoutEffect(() => {
    const mesh = ref.current,
      m = new Matrix4();
    points.forEach(({ x, z, yaw }, i) =>
      mesh.setMatrixAt(i, m.makeRotationY(yaw).setPosition(x, y, z)),
    );
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [points, y]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, points.length]}>
      {children}
    </instancedMesh>
  );
}

function Axis({ vertical }: { vertical: boolean }) {
  const [traffic, foot] = useMemo(() => [panel(504), panel(216)], []);
  const previous = useRef(-1);
  useEffect(
    () => () => {
      traffic.texture.dispose();
      foot.texture.dispose();
    },
    [traffic, foot],
  );
  useFrame(({ clock }) => {
    if (localPlayerRuntime.indoor) return;
    const second = Math.floor(clock.elapsedTime);
    if (second === previous.current) return;
    previous.current = second;
    const phase = signalAt(second, vertical);
    updatePanel(traffic, phase, false);
    updatePanel(foot, phase, true);
  });
  const faces = useMemo(
    () => ({
      vehicles: corners
        .filter((c) => c.vertical === vertical)
        .map(({ x, z, yaw }) => ({
          x: x + 0.116 * Math.sin(yaw),
          z: z + 0.116 * Math.cos(yaw),
          yaw,
        })),
      walkers: corners.map(({ x, z, sx, sz }) => ({
        x: vertical ? x : x - sx * walkFace,
        z: vertical ? z - sz * walkFace : z,
        yaw: vertical ? Math.atan2(0, -sz) : Math.atan2(-sx, 0),
      })),
    }),
    [vertical],
  );
  return (
    <>
      <Copies points={faces.vehicles} y={3.55}>
        <planeGeometry args={[0.76, 1.995]} />
        <meshBasicMaterial map={traffic.texture} toneMapped={false} />
      </Copies>
      <Copies points={faces.walkers} y={walkCenter}>
        <planeGeometry args={[walkWidth - 0.03, walkHeight - 0.04]} />
        <meshBasicMaterial map={foot.texture} toneMapped={false} />
      </Copies>
    </>
  );
}

export function Signals() {
  return (
    <>
      <Copies points={corners} y={1.78}>
        <cylinderGeometry args={[0.045, 0.055, 3.56, 8]} />
        <meshStandardMaterial color="#29394a" />
      </Copies>
      <Copies points={corners} y={3.55}>
        <boxGeometry args={[0.84, 2.075, 0.22]} />
        <meshStandardMaterial color="#18232f" />
      </Copies>
      <Copies points={corners} y={walkCenter}>
        <boxGeometry args={[walkWidth, walkHeight, walkWidth]} />
        <meshStandardMaterial color="#18232f" />
      </Copies>
      <Axis vertical={false} />
      <Axis vertical />
    </>
  );
}
