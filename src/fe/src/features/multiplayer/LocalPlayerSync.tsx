import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  prepareAvatarRig,
  resolveAvatarModelUrl,
} from "../../engine/avatarRig";
import { usePortal } from "../../engine/Portals";
import { cab } from "../../engine/ride";
import { isRidingGrabBike } from "../../engine/grabBike";
import { outside } from "../../engine/buildings";
import { clear, spawn } from "../../engine/world";
import { southExtensionClear } from "../../engine/southExtension";
import { pointClearOfStreetObjects } from "../../engine/worldColliders";
import {
  localPlayerRuntime,
  multiplayerMetrics,
  wrapAngleDelta,
} from "../../engine/multiplayerRuntime";
import { worldSocket } from "./worldSocket";
import { createNameplateSprite } from "./RemotePlayers";
import { useAuthStore, type WorldEnterDto } from "../auth";
import { OUTDOOR_SCENE_CODE } from "../../engine/sceneCodes";

const INPUT_SEND_INTERVAL_MS = 50; // 20 Hz
const MAX_AVATAR_DELTA_SECONDS = 1 / 30;

function isWalkableOutdoor(x: number, z: number): boolean {
  return (
    (clear(x, z) || southExtensionClear(x, z)) &&
    outside(x, z) &&
    pointClearOfStreetObjects(x, z)
  );
}

function resolveRestoredOutdoorPos(
  x: number,
  z: number,
): readonly [number, number] | null {
  if (isWalkableOutdoor(x, z)) return [x, z];
  for (const radius of [0.5, 1.0, 1.5]) {
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const cx = x + Math.cos(ang) * radius;
      const cz = z + Math.sin(ang) * radius;
      if (isWalkableOutdoor(cx, cz)) return [cx, cz];
    }
  }
  return null;
}

/**
 * Bridges local Walk.tsx movement with server-authoritative WebSocket input streaming,
 * reconciliation, scene transitions, and optional third-person human character preview (V key).
 */
export const LocalPlayerSync = memo(function LocalPlayerSync({
  worldEnter,
}: {
  worldEnter: WorldEnterDto;
}) {
  const camera = useThree((s) => s.camera);
  const visit = usePortal((s) => s.visit);
  const character = useAuthStore((s) => s.character);
  const modelUrl = resolveAvatarModelUrl(
    character?.avatar?.modelUrl ?? worldEnter.avatarModelUrl,
  );
  const avatarCode = character?.avatar?.code ?? worldEnter.avatarCode;
  const model = useLoader(GLTFLoader, modelUrl);

  const keysRef = useRef(new Set<string>());
  const lastSceneCode = useRef(worldEnter.sceneCode);
  const initializedPos = useRef(false);
  const walkPhase = useRef(0);
  const walkBlend = useRef(0);
  const thirdPersonRef = useRef(false);

  // Local player's own 3D human body (visible when third-person camera is toggled with V)
  const selfRig = useMemo(() => {
    const rig = prepareAvatarRig(model, modelUrl, avatarCode, character);
    const displayName =
      character?.displayName?.trim() ||
      worldEnter.characterName?.trim() ||
      `Player ${worldEnter.playerId}`;
    const nameplate = createNameplateSprite(displayName);
    nameplate.sprite.position.set(0, rig.nameplateHeight, 0);
    rig.scene.add(nameplate.sprite);
    rig.scene.visible = false;
    return { rig, nameplate };
  }, [
    model,
    modelUrl,
    avatarCode,
    worldEnter.characterName,
    worldEnter.playerId,
    character,
  ]);

  useEffect(
    () => () => {
      selfRig.nameplate.dispose();
      selfRig.rig.dispose();
    },
    [selfRig],
  );

  // Restore authoritative checkpoint spawn position on initial world entry
  useEffect(() => {
    if (initializedPos.current) return;
    initializedPos.current = true;
    const hasCoordinates =
      Number.isFinite(worldEnter.positionX) &&
      Number.isFinite(worldEnter.positionY) &&
      Number.isFinite(worldEnter.positionZ);
    const restoredOutdoor =
      hasCoordinates && worldEnter.sceneCode === OUTDOOR_SCENE_CODE
        ? resolveRestoredOutdoorPos(worldEnter.positionX, worldEnter.positionZ)
        : null;
    const validCheckpoint =
      hasCoordinates &&
      (worldEnter.sceneCode !== OUTDOOR_SCENE_CODE || restoredOutdoor !== null);
    const startX = restoredOutdoor
      ? restoredOutdoor[0]
      : validCheckpoint
        ? worldEnter.positionX
        : spawn[0];
    const startY = validCheckpoint ? Math.max(0, worldEnter.positionY) : 0;
    const startZ = restoredOutdoor
      ? restoredOutdoor[1]
      : validCheckpoint
        ? worldEnter.positionZ
        : spawn[2];
    camera.position.set(startX, startY + 1.62, startZ);
    camera.rotation.y = Number.isFinite(worldEnter.rotationY)
      ? worldEnter.rotationY
      : 0;
    localPlayerRuntime.avatarX = startX;
    localPlayerRuntime.avatarY = startY;
    localPlayerRuntime.avatarZ = startZ;
  }, [camera, worldEnter]);

  // Establish authenticated WebSocket connection on mount
  useEffect(() => {
    worldSocket.connect(worldEnter);
    return () => {
      worldSocket.disconnect(true);
    };
  }, [worldEnter]);

  // Sync building enter / exit with server SceneTransitionService
  useEffect(() => {
    const nextSceneCode = visit ? visit.building.id : OUTDOOR_SCENE_CODE;
    if (nextSceneCode !== lastSceneCode.current) {
      lastSceneCode.current = nextSceneCode;
      worldSocket.sendSceneTransition(nextSceneCode);
    }
  }, [visit]);

  // Track movement keys + V key for optional third-person toggle
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === "KeyV" && !e.repeat) {
        thirdPersonRef.current = !thirdPersonRef.current;
        localPlayerRuntime.thirdPerson = thirdPersonRef.current;
      }
      keysRef.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const blur = () => keysRef.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!multiplayerMetrics.connected) return;
      const moveX = localPlayerRuntime.actualMoveX;
      const moveZ = localPlayerRuntime.actualMoveZ;
      const sprint = localPlayerRuntime.sprinting;
      const seq = ++localPlayerRuntime.inputSeq;
      localPlayerRuntime.pendingInputs.push({
        seq,
        moveX,
        moveZ,
        sprint,
        dt: INPUT_SEND_INTERVAL_MS / 1000,
      });
      if (localPlayerRuntime.pendingInputs.length > 64) {
        localPlayerRuntime.pendingInputs.shift();
      }
      worldSocket.sendInput(
        seq,
        moveX,
        moveZ,
        sprint,
        localPlayerRuntime.jumping || keysRef.current.has("Space"),
        localPlayerRuntime.lookYaw,
        localPlayerRuntime.avatarX,
        localPlayerRuntime.avatarY,
        localPlayerRuntime.avatarZ,
      );
    }, INPUT_SEND_INTERVAL_MS);

    const flushCheckpointOnExit = () => {
      if (!multiplayerMetrics.connected) return;
      const seq = ++localPlayerRuntime.inputSeq;
      worldSocket.sendInput(
        seq,
        0,
        0,
        false,
        false,
        localPlayerRuntime.lookYaw,
        localPlayerRuntime.avatarX,
        localPlayerRuntime.avatarY,
        localPlayerRuntime.avatarZ,
      );
      worldSocket.disconnect(true);
    };
    window.addEventListener("pagehide", flushCheckpointOnExit);
    window.addEventListener("beforeunload", flushCheckpointOnExit);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pagehide", flushCheckpointOnExit);
      window.removeEventListener("beforeunload", flushCheckpointOnExit);
    };
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, MAX_AVATAR_DELTA_SECONDS);

    // Third-person local human avatar positioned at true character anchor
    const { seated } = usePortal.getState();
    const showBody =
      thirdPersonRef.current && !seated && !cab.inside && !isRidingGrabBike();
    selfRig.rig.scene.visible = showBody;
    if (showBody) {
      const moving = localPlayerRuntime.moving;
      const isSprinting = localPlayerRuntime.sprinting;
      const isJumping = localPlayerRuntime.jumping;
      const walkTarget = moving && !isJumping ? 1 : 0;
      walkBlend.current +=
        (walkTarget - walkBlend.current) * (1 - Math.exp(-14 * dt));

      if (moving && !isJumping) {
        walkPhase.current += dt * (isSprinting ? 12.5 : 8.2);
      }

      // Smoothly turn character body toward WASD movement direction (standard TPS feel)
      if (
        moving &&
        Math.hypot(localPlayerRuntime.moveDirX, localPlayerRuntime.moveDirZ) >
          0.01
      ) {
        const targetBodyYaw = Math.atan2(
          localPlayerRuntime.moveDirX,
          localPlayerRuntime.moveDirZ,
        );
        const turnDelta = wrapAngleDelta(
          localPlayerRuntime.bodyYaw,
          targetBodyYaw,
        );
        localPlayerRuntime.bodyYaw +=
          turnDelta * (1 - Math.exp(-12 * Math.max(dt, 0.001)));
      }

      const walkBob = selfRig.rig.hasClipLocomotion
        ? 0
        : (1 - Math.cos(walkPhase.current * 2)) *
          0.5 *
          (isSprinting ? 0.022 : 0.012) *
          walkBlend.current;
      selfRig.rig.scene.position.set(
        localPlayerRuntime.avatarX,
        localPlayerRuntime.avatarY + walkBob,
        localPlayerRuntime.avatarZ,
      );
      selfRig.rig.scene.rotation.y = localPlayerRuntime.bodyYaw;

      selfRig.rig.updateLocomotion(
        {
          moving,
          running: isSprinting,
          jumping: isJumping,
          walkPhase: walkPhase.current,
          walkBlend: walkBlend.current,
          idleSeed: worldEnter.playerId,
        },
        dt,
        clock.elapsedTime,
      );
    }
  }, -1);

  return (
    <group userData={{ mapExclude: true }}>
      <primitive object={selfRig.rig.scene} dispose={null} />
    </group>
  );
});
