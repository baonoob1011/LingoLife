import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { clear, nearby } from "./world";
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
  const held = useRef(new Set<string>());
  const last = useRef("");
  useEffect(() => {
    onReady(true);
    const keys = held.current;
    const down = (e: KeyboardEvent) => {
      if (!(e.target instanceof HTMLInputElement)) keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => keys.delete(e.code);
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
    if (
      cab.inside ||
      document.querySelector('[role="dialog"]') ||
      document.activeElement instanceof HTMLInputElement
    ) {
      held.current.clear();
      return;
    }
    const dt = Math.min(delta, 0.05);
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
    if (clear(x, p.z) && free(x, p.z)) p.x = x;
    if (clear(p.x, z) && free(p.x, z)) p.z = z;
    onMove(p.x, p.z);
    const word = nearby(p.x, p.z);
    if (last.current !== word) {
      onWord(word);
      last.current = word;
    }
  });
  return null;
}
