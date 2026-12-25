import { canStep } from "./signals";
import { passable, tier } from "./cinema/layout";
import { useCinema } from "./cinema/state";
import { usePortal } from "./Portals";
import { takeTableDrinkOnStandUp } from "./cafeSimulation";
import { roomClear, outside } from "./buildings";
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils } from "three";
import { clear, nearby, spawn, onMap } from "./world";
import {
  europeanParkBridgeY,
  inSouthExtension,
  southExtensionClear,
} from "./southExtension";
import { cab } from "./ride";
import { isRidingGrabBike } from "./grabBike";
import { free } from "./traffic";
import { playerPose } from "./map/mapRuntime";
export function Walk({
  onReady,
  onWord,
  onMove,
}: {
  onReady: (value: boolean) => void;
  onWord: (s: string) => void;
  onMove: (x: number, z: number) => void;
}) {
  const camera = useThree((s) => s.camera);
  const safe = useRef([spawn[0], spawn[2]]);
  const vertical = useRef({ height: 0, speed: 0 });
  const held = useRef(new Set<string>());
  const last = useRef("");
  useEffect(() => {
    onReady(true);
    camera.rotation.order = "YXZ";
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
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const isBlocked = () => {
      if (cab.inside) return true;
      const { loading, talking, inspectingId } = usePortal.getState();
      return Boolean(
        loading ||
        talking ||
        inspectingId ||
        document.querySelector('[role="dialog"]') ||
        document.activeElement instanceof HTMLInputElement,
      );
    };
    const rotateBy = (dx: number, dy: number) => {
      camera.rotation.order = "YXZ";
      camera.rotation.y -= dx * 0.0042;
      camera.rotation.x = MathUtils.clamp(
        camera.rotation.x - dy * 0.0036,
        -0.65,
        0.65,
      );
    };
    const reset = () => {
      keys.clear();
      dragging = false;
    };
    const pointerDown = (e: PointerEvent) => {
      if (
        (e.button !== 0 && e.button !== 2) ||
        !(e.target instanceof HTMLCanvasElement) ||
        isBlocked()
      )
        return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const pointerUp = () => {
      dragging = false;
    };
    const pointerMove = (e: PointerEvent) => {
      if (isBlocked()) return;
      const locked = document.pointerLockElement instanceof HTMLCanvasElement;
      if (locked) {
        rotateBy(e.movementX, e.movementY);
        return;
      }
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      rotateBy(dx, dy);
    };
    const doubleClick = (e: MouseEvent) => {
      if (!(e.target instanceof HTMLCanvasElement) || isBlocked()) return;
      if (document.pointerLockElement) {
        document.exitPointerLock();
      } else {
        e.target.requestPointerLock?.();
      }
    };
    const contextMenu = (e: MouseEvent) => {
      if (e.target instanceof HTMLCanvasElement) e.preventDefault();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", reset);
    window.addEventListener("pointerdown", pointerDown);
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("pointercancel", pointerUp);
    window.addEventListener("pointermove", pointerMove);
    window.addEventListener("dblclick", doubleClick);
    window.addEventListener("contextmenu", contextMenu);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", reset);
      window.removeEventListener("pointerdown", pointerDown);
      window.removeEventListener("pointerup", pointerUp);
      window.removeEventListener("pointercancel", pointerUp);
      window.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("dblclick", doubleClick);
      window.removeEventListener("contextmenu", contextMenu);
      if (document.pointerLockElement) document.exitPointerLock();
    };
  }, [onReady, camera]);
  useFrame(({ camera, clock }, delta) => {
    const { visit, loading, talking, inspectingId, seated } =
      usePortal.getState();
    if (
      loading ||
      talking ||
      inspectingId ||
      cab.inside ||
      isRidingGrabBike() ||
      document.querySelector('[role="dialog"]') ||
      document.activeElement instanceof HTMLInputElement
    ) {
      if (loading || cab.inside || isRidingGrabBike()) {
        vertical.current.height = 0;
        vertical.current.speed = 0;
      }
      if (document.pointerLockElement) document.exitPointerLock();
      held.current.clear();
      return;
    }
    const dt = Math.min(delta, 0.05);
    const key = (code: string) => Number(held.current.has(code));
    if (seated) {
      camera.rotation.y += (key("ArrowLeft") - key("ArrowRight")) * dt * 2;
      if (held.current.delete("Space")) {
        takeTableDrinkOnStandUp();
        camera.position.set(seated.standPos[0], 1.62, seated.standPos[1]);
        camera.rotation.x = 0;
        usePortal.setState({ seated: null });
      }
      return;
    }
    if (!visit) {
      const p = camera.position;
      const inPlayableWorld = onMap(p.x, p.z) || inSouthExtension(p.x, p.z);
      if (!inPlayableWorld || !Number.isFinite(p.y) || p.y < 0) {
        const [a, b] = safe.current;
        if ((clear(a, b) || southExtensionClear(a, b)) && free(a, b))
          p.set(a, 1.62, b);
        else p.set(spawn[0], 1.62, spawn[2]);
        held.current.clear();
        vertical.current = { height: 0, speed: 0 };
        onMove(p.x, p.z);
      } else if (
        (clear(p.x, p.z) || southExtensionClear(p.x, p.z)) &&
        outside(p.x, p.z) &&
        free(p.x, p.z)
      ) {
        safe.current[0] = p.x;
        safe.current[1] = p.z;
      }
    }
    const cinema = visit?.building.id === "cinema";
    const { room, posture } = useCinema.getState();
    const motion = vertical.current;
    if (cinema && posture === "SITTING") {
      motion.height = motion.speed = 0;
      camera.rotation.order = "YXZ";
      camera.rotation.y +=
        (Number(held.current.has("ArrowLeft")) -
          Number(held.current.has("ArrowRight"))) *
        dt *
        1.5;
      camera.rotation.x = Math.max(
        -0.65,
        Math.min(
          0.85,
          camera.rotation.x +
            (Number(held.current.has("ArrowUp")) -
              Number(held.current.has("ArrowDown"))) *
              dt,
        ),
      );
      held.current.delete("Space");
      return;
    }
    if (held.current.delete("Space") && motion.height === 0)
      motion.speed = 3.65;
    motion.speed -= 9.81 * dt;
    motion.height = Math.max(0, motion.height + motion.speed * dt);
    if (motion.height === 0) motion.speed = 0;
    camera.position.y =
      1.62 +
      motion.height +
      (cinema && room >= 0
        ? tier(camera.position.z)
        : !visit
          ? europeanParkBridgeY(camera.position.x, camera.position.z)
          : 0);
    camera.rotation.y += (key("ArrowLeft") - key("ArrowRight")) * dt * 2;
    if (!visit) {
      playerPose.x = camera.position.x;
      playerPose.z = camera.position.z;
      playerPose.yaw = camera.rotation.y;
    }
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
      cinema
        ? passable(room, a, b)
        : visit
          ? roomClear(visit.building.room!, a, b)
          : canStep(p, a, b, clock.elapsedTime) &&
            outside(a, b) &&
            (clear(a, b) || southExtensionClear(a, b)) &&
            free(a, b);
    if (valid(x, p.z)) p.x = x;
    if (valid(p.x, z)) p.z = z;
    if (visit) return;
    playerPose.x = p.x;
    playerPose.z = p.z;
    playerPose.yaw = camera.rotation.y;
    onMove(p.x, p.z);
    const word = nearby(p.x, p.z);
    if (last.current !== word) {
      onWord(word);
      last.current = word;
    }
  }, -1);
  return null;
}
