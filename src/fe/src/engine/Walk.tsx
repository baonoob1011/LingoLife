import { canStep } from "./signals";
import { passable, tier } from "./cinema/layout";
import { useCinema } from "./cinema/state";
import { usePortal } from "./Portals";
import { takeTableDrinkOnStandUp } from "./cafeSimulation";
import { roomClear, outside } from "./buildings";
import { memo, useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils } from "three";
import { clear, nearby, onMap, quantizeWorldCell, spawn } from "./world";
import {
  europeanParkBridgeY,
  inSouthExtension,
  southExtensionClear,
} from "./southExtension";
import { cab } from "./ride";
import { isRidingGrabBike } from "./grabBike";
import { free } from "./traffic";
import { sweptMoveValid, worldObjectsClear } from "./worldColliders";
import { playerPose } from "./map/mapRuntime";
import { localPlayerRuntime } from "./multiplayerRuntime";
import { OUTDOOR_SCENE_CODE } from "./sceneCodes";
const EYE_HEIGHT = 1.62;
const TPS_DEFAULT_DIST = 4.6;
const TPS_MIN_DIST = 2.6;
const TPS_MAX_DIST = 7.0;
const TPS_SHOULDER_OFFSET = 0.28;
const TPS_TARGET_HEIGHT = 1.28;
const TPS_MIN_CAM_CLEARANCE = 0.45;
const TPS_DEFAULT_PITCH = -0.26;
const TPS_MIN_PITCH = -0.78;
const TPS_MAX_PITCH = 0.35;
const MAX_MOVEMENT_DELTA_SECONDS = 1 / 30;
const CAMERA_ROTATION_ACTIVE_MS = 180;

function markCameraRotating(): void {
  localPlayerRuntime.cameraRotatingUntil =
    performance.now() + CAMERA_ROTATION_ACTIVE_MS;
}

export const Walk = memo(function Walk({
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
  const wasThirdPerson = useRef(false);
  const anchor = useRef({ x: spawn[0], z: spawn[2] });
  const orbit = useRef({
    yaw: 0,
    pitch: TPS_DEFAULT_PITCH,
    dist: TPS_DEFAULT_DIST,
    currentDist: TPS_DEFAULT_DIST,
  });
  const camSmooth = useRef({
    x: spawn[0],
    y: EYE_HEIGHT,
    z: spawn[2],
    initialized: false,
  });
  const lastRenderedCam = useRef({ x: spawn[0], y: EYE_HEIGHT, z: spawn[2] });
  const lastVisitId = useRef<string | undefined>(undefined);
  const lastMoveCell = useRef(
    quantizeWorldCell(localPlayerRuntime.avatarX, localPlayerRuntime.avatarZ),
  );
  const cameraCollision = useRef({
    targetX: Number.NaN,
    targetZ: Number.NaN,
    yaw: Number.NaN,
    pitch: Number.NaN,
    desiredDist: Number.NaN,
    visitId: undefined as string | undefined,
    cinema: false,
    allowedDist: TPS_DEFAULT_DIST,
  });
  useEffect(() => {
    onReady(true);
    camera.rotation.order = "YXZ";
    const keys = held.current;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let dialogOpenCached = false;
    let lastDialogCheckMs = 0;
    const isBlocked = (checkDom = true) => {
      if (cab.inside) return true;
      const { loading, talking, inspectingId } = usePortal.getState();
      if (
        loading ||
        talking ||
        inspectingId ||
        document.activeElement instanceof HTMLInputElement
      ) {
        return true;
      }
      if (checkDom) {
        const now = performance.now();
        if (now - lastDialogCheckMs >= 180) {
          lastDialogCheckMs = now;
          dialogOpenCached = Boolean(document.querySelector('[role="dialog"]'));
        }
      }
      return dialogOpenCached;
    };
    const down = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      if (e.code === "Space") {
        if (isBlocked(true)) return;
        if (e.target instanceof HTMLButtonElement) {
          e.target.blur();
        }
        e.preventDefault();
        if (e.repeat) return;
      }
      keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space") keys.delete(e.code);
    };
    const rotateBy = (dx: number, dy: number) => {
      if (dx !== 0 || dy !== 0) markCameraRotating();
      const sens = localPlayerRuntime.mouseSensitivity || 1.0;
      if (localPlayerRuntime.thirdPerson) {
        orbit.current.yaw -= dx * 0.0042 * sens;
        orbit.current.pitch = MathUtils.clamp(
          orbit.current.pitch - dy * 0.0036 * sens,
          TPS_MIN_PITCH,
          TPS_MAX_PITCH,
        );
        return;
      }
      camera.rotation.order = "YXZ";
      camera.rotation.y -= dx * 0.0042 * sens;
      camera.rotation.x = MathUtils.clamp(
        camera.rotation.x - dy * 0.0036 * sens,
        -0.65,
        0.65,
      );
    };
    const onWheel = (e: WheelEvent) => {
      if (
        !localPlayerRuntime.thirdPerson ||
        !(e.target instanceof HTMLCanvasElement) ||
        isBlocked()
      )
        return;
      e.preventDefault();
      orbit.current.dist = MathUtils.clamp(
        orbit.current.dist + e.deltaY * 0.0025,
        TPS_MIN_DIST,
        TPS_MAX_DIST,
      );
      markCameraRotating();
      localPlayerRuntime.orbitDistance = orbit.current.dist;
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
      if (document.activeElement instanceof HTMLButtonElement) {
        document.activeElement.blur();
      }
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const pointerUp = () => {
      dragging = false;
    };
    const pointerMove = (e: PointerEvent) => {
      const locked = document.pointerLockElement instanceof HTMLCanvasElement;
      if (!locked && !dragging) return;
      if (isBlocked(true)) return;
      if (locked) {
        rotateBy(e.movementX, e.movementY);
        return;
      }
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
    window.addEventListener("wheel", onWheel, { passive: false });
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
      window.removeEventListener("wheel", onWheel);
      if (document.pointerLockElement) document.exitPointerLock();
    };
  }, [onReady, camera]);
  useFrame(({ camera, clock }, delta) => {
    const { visit, loading, talking, inspectingId, seated } =
      usePortal.getState();
    const visitId = visit?.building.id;
    const visitChanged = visitId !== lastVisitId.current;
    lastVisitId.current = visitId;

    if (
      loading ||
      talking ||
      inspectingId ||
      cab.inside ||
      isRidingGrabBike() ||
      document.activeElement instanceof HTMLInputElement ||
      document.activeElement instanceof HTMLTextAreaElement
    ) {
      if (loading || cab.inside || isRidingGrabBike()) {
        vertical.current.height = 0;
        vertical.current.speed = 0;
      }
      if (document.pointerLockElement) document.exitPointerLock();
      held.current.clear();
      localPlayerRuntime.moving = false;
      localPlayerRuntime.sprinting = false;
      localPlayerRuntime.jumping = false;
      localPlayerRuntime.moveDirX = 0;
      localPlayerRuntime.moveDirZ = 0;
      localPlayerRuntime.actualMoveX = 0;
      localPlayerRuntime.actualMoveZ = 0;
      return;
    }
    const dt = Math.min(delta, MAX_MOVEMENT_DELTA_SECONDS);
    const key = (code: string) => Number(held.current.has(code));
    if (seated) {
      const turnInput = key("ArrowLeft") - key("ArrowRight");
      if (turnInput !== 0) markCameraRotating();
      camera.rotation.y += turnInput * dt * 2;
      if (held.current.delete("Space")) {
        takeTableDrinkOnStandUp(seated.id);
        camera.position.set(seated.standPos[0], EYE_HEIGHT, seated.standPos[1]);
        camera.rotation.x = 0;
        anchor.current.x = seated.standPos[0];
        anchor.current.z = seated.standPos[1];
        camSmooth.current.initialized = false;
        usePortal.setState({ seated: null });
      }
      localPlayerRuntime.moving = false;
      return;
    }

    const cinema = visit?.building.id === "cinema";
    const { room, posture } = useCinema.getState();
    const motion = vertical.current;
    if (cinema && posture === "SITTING") {
      motion.height = motion.speed = 0;
      camera.rotation.order = "YXZ";
      const turnInput =
        Number(held.current.has("ArrowLeft")) -
        Number(held.current.has("ArrowRight"));
      if (turnInput !== 0) markCameraRotating();
      camera.rotation.y += turnInput * dt * 1.5;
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
      localPlayerRuntime.moving = false;
      return;
    }

    const thirdPerson = localPlayerRuntime.thirdPerson;

    // Handle 1st <-> 3rd person toggle and external camera teleports
    if (thirdPerson && !wasThirdPerson.current) {
      anchor.current.x = camera.position.x;
      anchor.current.z = camera.position.z;
      orbit.current.yaw = camera.rotation.y;
      orbit.current.pitch = MathUtils.clamp(
        camera.rotation.x + TPS_DEFAULT_PITCH,
        TPS_MIN_PITCH,
        TPS_MAX_PITCH,
      );
      orbit.current.currentDist = orbit.current.dist;
      localPlayerRuntime.bodyYaw = orbit.current.yaw + Math.PI;
      camSmooth.current.initialized = false;
    } else if (!thirdPerson && wasThirdPerson.current) {
      const groundY =
        cinema && room >= 0
          ? tier(anchor.current.z)
          : !visit
            ? europeanParkBridgeY(anchor.current.x, anchor.current.z)
            : 0;
      camera.position.set(
        anchor.current.x,
        EYE_HEIGHT + motion.height + groundY,
        anchor.current.z,
      );
      camera.rotation.order = "YXZ";
      camera.rotation.set(
        MathUtils.clamp(orbit.current.pitch - TPS_DEFAULT_PITCH, -0.65, 0.65),
        orbit.current.yaw,
        0,
      );
    } else if (thirdPerson) {
      // Detect external teleports (portal enter/exit, initial checkpoint, reconciliation)
      const extDx = camera.position.x - lastRenderedCam.current.x;
      const extDz = camera.position.z - lastRenderedCam.current.z;
      if (visitChanged || Math.hypot(extDx, extDz) > 0.35) {
        anchor.current.x = camera.position.x;
        anchor.current.z = camera.position.z;
        orbit.current.yaw = camera.rotation.y;
        orbit.current.currentDist = orbit.current.dist;
        localPlayerRuntime.bodyYaw = orbit.current.yaw + Math.PI;
        camSmooth.current.initialized = false;
      }
    }
    wasThirdPerson.current = thirdPerson;

    // Logical player position (anchor in 3rd-person, camera.position in 1st-person)
    const logical = thirdPerson ? anchor.current : camera.position;

    if (!visit) {
      const inPlayableWorld =
        onMap(logical.x, logical.z) || inSouthExtension(logical.x, logical.z);
      if (
        !inPlayableWorld ||
        (!thirdPerson &&
          (!Number.isFinite(camera.position.y) || camera.position.y < 0))
      ) {
        const [a, b] = safe.current;
        if ((clear(a, b) || southExtensionClear(a, b)) && free(a, b)) {
          logical.x = a;
          logical.z = b;
        } else {
          logical.x = spawn[0];
          logical.z = spawn[2];
        }
        if (!thirdPerson) camera.position.y = EYE_HEIGHT;
        held.current.clear();
        vertical.current = { height: 0, speed: 0 };
        camSmooth.current.initialized = false;
        const moveCell = quantizeWorldCell(logical.x, logical.z);
        if (moveCell !== lastMoveCell.current) {
          lastMoveCell.current = moveCell;
          onMove(logical.x, logical.z);
        }
      } else if (
        (clear(logical.x, logical.z) ||
          southExtensionClear(logical.x, logical.z)) &&
        outside(logical.x, logical.z) &&
        free(logical.x, logical.z)
      ) {
        safe.current[0] = logical.x;
        safe.current[1] = logical.z;
      }
    }

    if (held.current.delete("Space") && motion.height === 0)
      motion.speed = 4.25;
    motion.speed -= 9.81 * dt;
    motion.height = Math.max(0, motion.height + motion.speed * dt);
    if (motion.height === 0) motion.speed = 0;

    if (thirdPerson) {
      const turnInput = key("ArrowLeft") - key("ArrowRight");
      if (turnInput !== 0) markCameraRotating();
      orbit.current.yaw += turnInput * dt * 2;
    } else {
      const turnInput = key("ArrowLeft") - key("ArrowRight");
      if (turnInput !== 0) markCameraRotating();
      camera.rotation.y += turnInput * dt * 2;
    }

    const lookYaw = thirdPerson ? orbit.current.yaw : camera.rotation.y;
    const forward =
      key("KeyW") - key("KeyS") + key("ArrowUp") - key("ArrowDown");
    const side = key("KeyD") - key("KeyA");
    const sprinting = Boolean(key("ShiftLeft") || key("ShiftRight"));
    const moveDirX = side * Math.cos(lookYaw) - forward * Math.sin(lookYaw);
    const moveDirZ = -(forward * Math.cos(lookYaw) + side * Math.sin(lookYaw));
    const hasMoveInput = Boolean(forward || side);
    let actualMoveX = 0;
    let actualMoveZ = 0;

    if (hasMoveInput) {
      const prevX = logical.x;
      const prevZ = logical.z;
      const speed =
        (dt * (sprinting ? 7.2 : 3.6)) / Math.max(1, Math.hypot(forward, side));
      const x = logical.x + speed * moveDirX;
      const z = logical.z + speed * moveDirZ;
      const sceneCode = visit ? visit.building.id : OUTDOOR_SCENE_CODE;
      const valid = (a: number, b: number) =>
        (cinema
          ? passable(room, a, b)
          : visit
            ? roomClear(visit.building.room!, a, b)
            : canStep(logical, a, b, clock.elapsedTime) &&
              outside(a, b) &&
              (clear(a, b) || southExtensionClear(a, b)) &&
              free(a, b)) &&
        worldObjectsClear(logical.x, logical.z, a, b, sceneCode, !visit);
      if (sweptMoveValid(logical.x, logical.z, x, logical.z, valid)) {
        logical.x = x;
      }
      if (sweptMoveValid(logical.x, logical.z, logical.x, z, valid)) {
        logical.z = z;
      }

      const dx = logical.x - prevX;
      const dz = logical.z - prevZ;
      const movedLen = Math.hypot(dx, dz);
      if (movedLen > 1e-4) {
        actualMoveX = dx / movedLen;
        actualMoveZ = dz / movedLen;
      }
    }

    const actuallyMoved = actualMoveX !== 0 || actualMoveZ !== 0;

    const groundY =
      cinema && room >= 0
        ? tier(logical.z)
        : !visit
          ? europeanParkBridgeY(logical.x, logical.z)
          : 0;
    const footY = groundY + motion.height;

    // Sync shared runtime state for LocalPlayerSync & Portals
    localPlayerRuntime.avatarX = logical.x;
    localPlayerRuntime.avatarY = footY;
    localPlayerRuntime.avatarZ = logical.z;
    localPlayerRuntime.lookYaw = lookYaw;
    localPlayerRuntime.lookPitch = thirdPerson
      ? orbit.current.pitch
      : camera.rotation.x;
    localPlayerRuntime.moving = actuallyMoved;
    localPlayerRuntime.sprinting = sprinting && actuallyMoved;
    localPlayerRuntime.jumping = motion.height > 0.04;
    localPlayerRuntime.moveDirX = actuallyMoved ? actualMoveX : moveDirX;
    localPlayerRuntime.moveDirZ = actuallyMoved ? actualMoveZ : moveDirZ;
    localPlayerRuntime.actualMoveX = actualMoveX;
    localPlayerRuntime.actualMoveZ = actualMoveZ;

    if (thirdPerson) {
      const yaw = orbit.current.yaw;
      const pitch = orbit.current.pitch;
      const desiredDist = orbit.current.dist;
      const targetX = logical.x + Math.cos(yaw) * TPS_SHOULDER_OFFSET;
      const targetY = footY + TPS_TARGET_HEIGHT;
      const targetZ = logical.z - Math.sin(yaw) * TPS_SHOULDER_OFFSET;

      const horizDirX = Math.sin(yaw);
      const horizDirZ = Math.cos(yaw);
      const cosPitch = Math.cos(pitch);
      const idealHorizDist = desiredDist * cosPitch;

      // Lightweight camera-wall pull-in so the camera never clips inside buildings
      const collisionCache = cameraCollision.current;
      const needsCollisionCheck =
        Math.abs(targetX - collisionCache.targetX) > 0.01 ||
        Math.abs(targetZ - collisionCache.targetZ) > 0.01 ||
        Math.abs(yaw - collisionCache.yaw) > 0.005 ||
        Math.abs(pitch - collisionCache.pitch) > 0.005 ||
        Math.abs(desiredDist - collisionCache.desiredDist) > 0.005 ||
        visitId !== collisionCache.visitId ||
        cinema !== collisionCache.cinema;
      if (needsCollisionCheck) {
        let allowedDist = desiredDist;
        const steps = 14;
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const sx = targetX + horizDirX * idealHorizDist * t;
          const sz = targetZ + horizDirZ * idealHorizDist * t;
          const blocked =
            visit && !cinema && visit.building.room
              ? !roomClear(visit.building.room, sx, sz)
              : !visit
                ? !outside(sx, sz)
                : false;
          if (blocked) {
            allowedDist = Math.max(
              0.95,
              desiredDist * Math.max(0.22, t - 0.08),
            );
            break;
          }
        }
        collisionCache.targetX = targetX;
        collisionCache.targetZ = targetZ;
        collisionCache.yaw = yaw;
        collisionCache.pitch = pitch;
        collisionCache.desiredDist = desiredDist;
        collisionCache.visitId = visitId;
        collisionCache.cinema = cinema;
        collisionCache.allowedDist = allowedDist;
      }
      const allowedDist = collisionCache.allowedDist;

      const distLambda = allowedDist < orbit.current.currentDist ? 20 : 8;
      orbit.current.currentDist = MathUtils.damp(
        orbit.current.currentDist,
        allowedDist,
        distLambda,
        dt,
      );

      const activeDist = orbit.current.currentDist;
      const camX = targetX + horizDirX * activeDist * cosPitch;
      const camZ = targetZ + horizDirZ * activeDist * cosPitch;
      const camY = Math.max(
        footY + TPS_MIN_CAM_CLEARANCE,
        targetY - Math.sin(pitch) * activeDist,
      );

      // Lock horizontal camera position to the character anchor (only damping distance & Y)
      // so varying frame deltas never cause character micro-jitter relative to the camera.
      if (!camSmooth.current.initialized) {
        camSmooth.current.y = camY;
        camSmooth.current.initialized = true;
      } else {
        const camYLambda = motion.height > 0.04 ? 7 : 18;
        camSmooth.current.y = MathUtils.damp(
          camSmooth.current.y,
          camY,
          camYLambda,
          dt,
        );
      }

      camera.position.set(camX, camSmooth.current.y, camZ);
      camera.lookAt(targetX, targetY, targetZ);
      lastRenderedCam.current.x = camera.position.x;
      lastRenderedCam.current.y = camera.position.y;
      lastRenderedCam.current.z = camera.position.z;
    } else {
      camera.position.y = EYE_HEIGHT + footY;
    }

    if (!visit) {
      playerPose.x = logical.x;
      playerPose.z = logical.z;
      playerPose.yaw = lookYaw;
      if (hasMoveInput) {
        const moveCell = quantizeWorldCell(logical.x, logical.z);
        if (moveCell !== lastMoveCell.current) {
          lastMoveCell.current = moveCell;
          onMove(logical.x, logical.z);
        }
        const word = nearby(logical.x, logical.z);
        if (last.current !== word) {
          onWord(word);
          last.current = word;
        }
      }
    }
  }, -2);
  return null;
});
