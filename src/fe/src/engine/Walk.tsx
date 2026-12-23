import { usePortal } from "./Portals";
import { roomClear, outside } from "./buildings";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { clear, nearby, spawn, onMap } from "./world";
import { cab } from "./ride";
import { free } from "./traffic";
export function Walk({
  onReady,
  onWord,
  onMove,
}: {
  onReady: (value: boolean) => void;
  onWord: (s: string) => void;
  onMove: (x: number, z: number) => void;
}) {
  const safe = useRef([spawn[0], spawn[2]]);
  const vertical = useRef({ height: 0, speed: 0 });
  const held = useRef(new Set<string>());
  const last = useRef("");
  useEffect(() => {
    onReady(true);
    const keys = held.current;
    const down = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      if (
        e.code === "Space" &&
        (e.repeat || e.target instanceof HTMLButtonElement)
      )
        return;
      keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space") keys.delete(e.code);
    };
    const reset = () => keys.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", reset);
    };
  }, [onReady]);
  useFrame(({ camera }, delta) => {
    const { visit, loading, talking } = usePortal.getState();
    if (
      loading ||
      talking ||
      cab.inside ||
      document.querySelector('[role="dialog"]') ||
      document.activeElement instanceof HTMLInputElement
    ) {
      if (loading || cab.inside) {
        vertical.current.height = 0;
        vertical.current.speed = 0;
      }
      held.current.clear();
      return;
    }
    if (!visit) {
      const p = camera.position;
      if (!onMap(p.x, p.z) || !Number.isFinite(p.y) || p.y < 0) {
        const [a, b] = safe.current;
        if (clear(a, b) && free(a, b)) p.set(a, 1.62, b);
        else p.set(spawn[0], 1.62, spawn[2]);
        held.current.clear();
        vertical.current = { height: 0, speed: 0 };
        onMove(p.x, p.z);
      } else if (clear(p.x, p.z) && outside(p.x, p.z) && free(p.x, p.z)) {
        safe.current[0] = p.x;
        safe.current[1] = p.z;
      }
    }
    const dt = Math.min(delta, 0.05);
    const motion = vertical.current;
    if (held.current.delete("Space") && motion.height === 0)
      motion.speed = 3.65;
    motion.speed -= 9.81 * dt;
    motion.height = Math.max(0, motion.height + motion.speed * dt);
    if (motion.height === 0) motion.speed = 0;
    camera.position.y = 1.62 + motion.height;
    const key = (code: string) => Number(held.current.has(code));
    camera.rotation.y += (key("ArrowLeft") - key("ArrowRight")) * dt * 2;
    const forward =
      key("KeyW") - key("KeyS") + key("ArrowUp") - key("ArrowDown");
    const side = key("KeyD") - key("KeyA");
    if (!forward && !side) return;
    const speed =
      (dt * (key("ShiftLeft") ? 7.2 : 3.6)) /
      Math.max(1, Math.hypot(forward, side));
    const angle = camera.rotation.y;
    const p = camera.position;
    const x =
      p.x + speed * (side * Math.cos(angle) - forward * Math.sin(angle));
    const z =
      p.z - speed * (forward * Math.cos(angle) + side * Math.sin(angle));
    const valid = (a: number, b: number) =>
      visit
        ? roomClear(visit.building.room!, a, b)
        : outside(a, b) && clear(a, b) && free(a, b);
    if (valid(x, p.z)) p.x = x;
    if (valid(p.x, z)) p.z = z;
    if (visit) return;
    onMove(p.x, p.z);
    const word = nearby(p.x, p.z);
    if (last.current !== word) {
      onWord(word);
      last.current = word;
    }
  });
  return null;
}
