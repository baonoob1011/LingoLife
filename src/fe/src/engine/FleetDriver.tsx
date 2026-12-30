import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  Bone,
  CanvasTexture,
  Color,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SkinnedMesh,
  SpriteMaterial,
} from "three";
import {
  clampDriverToBounds,
  driverLine,
  driverThankLine,
  encounters,
  ENTER_DURATION,
  EXIT_DURATION,
  type DriverPhase,
} from "./driverEncounter";
import { bounds } from "./city";
import { fleet } from "./traffic";
import { isVf3PassengerCar } from "./vf3Brand";

const AUDIO_BASE = "/assets/audio/driver-interaction";

const activeAudioCache = new Map<string, HTMLAudioElement>();

function playDriverSound(file: string, volume = 0.9) {
  if (typeof window === "undefined") return;
  try {
    let audio = activeAudioCache.get(file);
    if (!audio) {
      audio = new Audio(`${AUDIO_BASE}/${file}`);
      audio.preload = "auto";
      activeAudioCache.set(file, audio);
    }
    audio.currentTime = 0;
    audio.volume = MathUtils.clamp(volume, 0, 1);
    void audio.play().catch(() => {});
  } catch {
    // Ignore autoplay restriction before first user gesture
  }
}

function makeCaptionTexture(text: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgba(255, 249, 232, 0.96)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#0f6e6b";
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  ctx.fillStyle = "#153431";
  ctx.font = "bold 42px sans-serif";
  ctx.textAlign = "center";
  const split = text.indexOf("?") + 1;
  if (split > 0 && split < text.length) {
    ctx.fillText(text.slice(0, split).trim(), 512, 66);
    ctx.fillText(text.slice(split).trim(), 512, 124);
  } else {
    ctx.fillText(text, 512, 96);
  }
  const tex = new CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function shortestAngle(a: number, b: number) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function getSeatConfig(kind: string): {
  seat: readonly [number, number, number];
  aisleDoor?: readonly [number, number, number];
  doorOut: readonly [number, number, number];
  talkPos: readonly [number, number, number];
  scale: number;
} {
  if (kind === "bus") {
    return {
      // VinBus cockpit seat (+X forward, +Y up, -Z left driver seat)
      seat: [1.82, 0.42, -0.54],
      // Inside bus center aisle directly behind right-side Door_RR opening (x in [-0.46, 0.46], z = +0.95)
      aisleDoor: [-0.22, 0.36, 0.25],
      // Outside right/curb side (+Z), strictly behind open Door_RR swept tip (x >= 0.00)
      doorOut: [-0.22, 0, 1.52],
      // Front-right corner (+Z curb side) facing the blocking player ahead
      talkPos: [3.15, 0, 1.42],
      scale: 0.82,
    };
  }
  if (isVf3PassengerCar(kind)) {
    return {
      seat: [0.06, 0.14, -0.35],
      // Strictly behind Door_FL's open swept tip (~0.20) so driver never clips the door
      doorOut: [-0.2, 0, -1.26],
      talkPos: [1.45, 0, -1.18],
      scale: 0.78,
    };
  }
  // Xanh SM / Taxi / standard sedan
  return {
    seat: [0.18, 0.14, -0.39],
    // Strictly behind Door_FL's open swept tip (~0.49) so driver never clips the door
    doorOut: [0.05, 0, -1.32],
    talkPos: [1.75, 0, -1.22],
    scale: 0.8,
  };
}

export function FleetDriver({
  index,
  seated,
  shirtColor,
  vehicleKind = "taxi",
}: {
  index: number;
  seated?: Object3D;
  shirtColor?: string;
  vehicleKind?: string;
}) {
  const model = useLoader(GLTFLoader, "/assets/3d/resident.glb");
  const root = useRef<Group>(null);
  const caption = useRef<Group>(null);
  const lastPhaseRef = useRef<DriverPhase>("DRIVING");
  const stepAccumRef = useRef(0);
  const openPlayedRef = useRef(false);
  const closePlayedRef = useRef(false);

  const cfg = useMemo(() => getSeatConfig(vehicleKind), [vehicleKind]);

  const rig = useMemo(() => {
    const person = clone(model.scene);
    const bones: Record<string, Bone> = {};
    const clonedMats: MeshStandardMaterial[] = [];
    person.traverse((part) => {
      if (part instanceof Bone) {
        bones[part.name] = part;
      }
      if (
        part instanceof Mesh &&
        part.material instanceof MeshStandardMaterial
      ) {
        if (
          shirtColor &&
          /shirt|torso|top|body/i.test(part.material.name || part.name)
        ) {
          const mat = part.material.clone();
          mat.color = new Color(shirtColor);
          part.material = mat;
          clonedMats.push(mat);
        }
      }
    });
    const askTex = makeCaptionTexture(driverLine);
    const thankTex = makeCaptionTexture(driverThankLine);
    return {
      person,
      bones,
      clonedMats,
      askTex,
      thankTex,
    };
  }, [model, shirtColor]);

  useEffect(
    () => () => {
      rig.askTex.dispose();
      rig.thankTex.dispose();
      rig.clonedMats.forEach((m) => m.dispose());
      rig.person.traverse((part) => {
        if (part instanceof SkinnedMesh) part.skeleton.dispose();
      });
    },
    [rig],
  );

  const spriteMatRef = useRef<SpriteMaterial | null>(null);

  useFrame(({ camera, clock }, dt) => {
    const car = fleet[index];
    const state = encounters[index];
    if (!root.current || !car) return;

    // Hide legacy static dummy driver mesh if present — real NPC sits inside instead
    if (seated) seated.visible = false;

    const dist = Math.hypot(
      camera.position.x - car.x,
      camera.position.z - car.z,
    );
    const phase: DriverPhase = state?.phase ?? "DRIVING";
    const isEncounter =
      phase === "DRIVER_EXITING" ||
      phase === "TALKING" ||
      phase === "WAITING_CLEAR" ||
      phase === "THANKING" ||
      phase === "DRIVER_ENTERING";

    // Keep real NPC driver visible inside car within close viewing distance
    // (avoids per-frame SkinnedMesh boneTexture uploads for distant vehicles).
    const visible = isEncounter || dist < 18;
    root.current.visible = visible;

    if (phase !== lastPhaseRef.current) {
      if (phase === "DRIVER_EXITING") {
        playDriverSound("sfx_door_open.wav", 0.78);
        openPlayedRef.current = true;
        closePlayedRef.current = false;
        stepAccumRef.current = 0;
      } else if (phase === "TALKING") {
        playDriverSound("driver_excuse_me.mp3", 1.0);
      } else if (phase === "THANKING") {
        playDriverSound("driver_thank_you.mp3", 1.0);
      } else if (phase === "DRIVER_ENTERING") {
        openPlayedRef.current = false;
        closePlayedRef.current = false;
        stepAccumRef.current = 0;
      }
      lastPhaseRef.current = phase;
    }

    if (!visible) return;

    // Sync door open/close audio with the two-stage door choreography
    if (
      phase === "DRIVER_EXITING" &&
      state &&
      !closePlayedRef.current &&
      state.elapsed >= 1.42
    ) {
      closePlayedRef.current = true;
      playDriverSound("sfx_door_close.wav", 0.78);
    }
    if (
      phase === "DRIVER_ENTERING" &&
      state &&
      !openPlayedRef.current &&
      state.elapsed >= 1.0
    ) {
      openPlayedRef.current = true;
      playDriverSound("sfx_door_open.wav", 0.78);
    }
    if (
      phase === "DRIVER_ENTERING" &&
      state &&
      !closePlayedRef.current &&
      state.elapsed >= ENTER_DURATION - 0.35
    ) {
      closePlayedRef.current = true;
      playDriverSound("sfx_door_close.wav", 0.85);
    }

    root.current.position.set(car.x, 0, car.z);
    root.current.rotation.y = car.yaw;

    const [sx, sy, sz] = cfg.seat;
    const [dx, dy, dz] = cfg.doorOut;
    const [tx, ty, tz] = cfg.talkPos;

    let px = sx;
    let py = sy;
    let pz = sz;
    let yaw = Math.PI / 2; // Facing +X (forward along car)
    let isSeated = true;
    let reachingDoor = false;
    let steppingOut = false;
    let walking = false;

    const elapsed = state?.elapsed ?? 0;
    const isBus = vehicleKind === "bus" && !!cfg.aisleDoor;

    if (isBus && cfg.aisleDoor) {
      const [ax, ay, az] = cfg.aisleDoor;
      if (phase === "DRIVER_EXITING") {
        // Bus choreography via RIGHT-SIDE Door_RR (+Z curb side):
        // 0..0.85s: Stand up from cockpit seat & walk down aisle to Door_RR while Door_RR opens
        // 0.85..1.35s: Step down through open Door_RR onto right/curb side (behind open door blade)
        // 1.35..1.72s: Door_RR closes behind driver while turning forward (+X)
        // 1.72..2.60s: Walk forward along right side of closed bus to front-right corner
        if (elapsed < 0.85) {
          const u = MathUtils.smoothstep(elapsed, 0, 0.85);
          isSeated = u < 0.22;
          walking = !isSeated;
          px = MathUtils.lerp(sx, ax, u);
          py = MathUtils.lerp(sy, ay, u);
          pz = MathUtils.lerp(sz, az, u);
          yaw = Math.atan2(ax - sx, az - sz);
        } else if (elapsed < 1.35) {
          const u = MathUtils.smoothstep(elapsed, 0.85, 1.35);
          isSeated = false;
          steppingOut = true;
          px = MathUtils.lerp(ax, dx, u);
          py = MathUtils.lerp(ay, dy, u);
          pz = MathUtils.lerp(az, dz, u);
          yaw = 0; // Facing +Z (stepping out right door)
        } else if (elapsed < 1.72) {
          const u = MathUtils.smoothstep(elapsed, 1.35, 1.72);
          isSeated = false;
          px = dx;
          py = dy;
          pz = dz;
          yaw = MathUtils.lerp(0, Math.PI * 0.5, u);
        } else {
          const u = MathUtils.smoothstep(elapsed, 1.72, EXIT_DURATION);
          isSeated = false;
          walking = u < 0.94;
          px = MathUtils.lerp(dx, tx, u);
          py = MathUtils.lerp(dy, ty, u);
          pz = MathUtils.lerp(dz, tz, u);
          yaw = Math.PI * 0.5;
        }
      } else if (
        phase === "TALKING" ||
        phase === "WAITING_CLEAR" ||
        phase === "THANKING"
      ) {
        isSeated = false;
        px = tx;
        py = ty;
        pz = tz;
        yaw = Math.PI * 0.5;
      } else if (phase === "DRIVER_ENTERING") {
        // Reverse via RIGHT-SIDE Door_RR:
        // 0..0.92s: Door closed — walk back along right side to Door_RR
        // 0.92..1.32s: Wait at right curb while Door_RR swings open
        // 1.32..1.80s: Step up through open Door_RR into center aisle
        // 1.80..2.60s: Door_RR closes while walking back up aisle to cockpit seat
        if (elapsed < 0.92) {
          const u = MathUtils.smoothstep(elapsed, 0, 0.92);
          isSeated = false;
          walking = u < 0.92;
          px = MathUtils.lerp(tx, dx, u);
          py = MathUtils.lerp(ty, dy, u);
          pz = MathUtils.lerp(tz, dz, u);
          yaw = -Math.PI * 0.5;
        } else if (elapsed < 1.32) {
          const u = MathUtils.smoothstep(elapsed, 0.92, 1.32);
          isSeated = false;
          px = dx;
          py = dy;
          pz = dz;
          yaw = MathUtils.lerp(-Math.PI * 0.5, Math.PI, u);
        } else if (elapsed < 1.8) {
          const u = MathUtils.smoothstep(elapsed, 1.32, 1.8);
          isSeated = false;
          steppingOut = true;
          px = MathUtils.lerp(dx, ax, u);
          py = MathUtils.lerp(dy, ay, u);
          pz = MathUtils.lerp(dz, az, u);
          yaw = Math.PI; // Facing -Z (stepping into bus)
        } else {
          const u = MathUtils.smoothstep(elapsed, 1.8, ENTER_DURATION);
          isSeated = u > 0.78;
          walking = !isSeated;
          px = MathUtils.lerp(ax, sx, u);
          py = MathUtils.lerp(ay, sy, u);
          pz = MathUtils.lerp(az, sz, u);
          yaw = isSeated ? Math.PI * 0.5 : Math.atan2(sx - ax, sz - az);
        }
      }
    } else if (phase === "DRIVER_EXITING") {
      // 0..0.65s: Seated, turns & pushes Door_FL open
      // 0.65..1.18s: Steps out strictly behind the open Door_FL blade onto road
      // 1.18..1.58s: Stands at doorOut, shuts Door_FL behind them & turns forward
      // 1.58..2.60s: Door is closed — walks forward along closed car side to talkPos
      if (elapsed < 0.65) {
        const u = MathUtils.smoothstep(elapsed, 0, 0.65);
        isSeated = true;
        reachingDoor = true;
        yaw = MathUtils.lerp(Math.PI / 2, Math.PI * 0.75, u);
      } else if (elapsed < 1.18) {
        const u = MathUtils.smoothstep(elapsed, 0.65, 1.18);
        isSeated = false;
        steppingOut = true;
        reachingDoor = u < 0.65;
        px = MathUtils.lerp(sx, dx, u);
        py = MathUtils.lerp(sy, dy, u);
        pz = MathUtils.lerp(sz, dz, u);
        yaw = MathUtils.lerp(Math.PI * 0.88, Math.PI * 0.7, u);
      } else if (elapsed < 1.58) {
        const u = MathUtils.smoothstep(elapsed, 1.18, 1.58);
        isSeated = false;
        reachingDoor = u < 0.75;
        px = dx;
        py = dy;
        pz = dz;
        yaw = MathUtils.lerp(Math.PI * 0.7, Math.PI * 0.5, u);
      } else {
        const u = MathUtils.smoothstep(elapsed, 1.58, EXIT_DURATION);
        isSeated = false;
        walking = u < 0.94;
        px = MathUtils.lerp(dx, tx, u);
        py = MathUtils.lerp(dy, ty, u);
        pz = MathUtils.lerp(dz, tz, u);
        yaw = Math.PI * 0.5;
      }
    } else if (
      phase === "TALKING" ||
      phase === "WAITING_CLEAR" ||
      phase === "THANKING"
    ) {
      isSeated = false;
      px = tx;
      py = ty;
      pz = tz;
      yaw = Math.PI * 0.5;
    } else if (phase === "DRIVER_ENTERING") {
      // 0..1.00s: Door is closed — walks back along car side to doorOut
      // 1.00..1.45s: Stands at doorOut and opens Door_FL
      // 1.45..2.02s: Steps into driver's seat behind open Door_FL
      // 2.02..2.60s: Seated, pulls Door_FL shut & returns hands to wheel
      if (elapsed < 1.0) {
        const u = MathUtils.smoothstep(elapsed, 0, 1.0);
        isSeated = false;
        walking = u < 0.92;
        px = MathUtils.lerp(tx, dx, u);
        py = MathUtils.lerp(ty, dy, u);
        pz = MathUtils.lerp(tz, dz, u);
        yaw = -Math.PI * 0.5;
      } else if (elapsed < 1.45) {
        const u = MathUtils.smoothstep(elapsed, 1.0, 1.45);
        isSeated = false;
        reachingDoor = true;
        px = dx;
        py = dy;
        pz = dz;
        yaw = MathUtils.lerp(-Math.PI * 0.5, 0, u);
      } else if (elapsed < 2.02) {
        const u = MathUtils.smoothstep(elapsed, 1.45, 2.02);
        isSeated = u > 0.72;
        steppingOut = !isSeated;
        reachingDoor = true;
        px = MathUtils.lerp(dx, sx, u);
        py = MathUtils.lerp(dy, sy, u);
        pz = MathUtils.lerp(dz, sz, u);
        yaw = MathUtils.lerp(0, Math.PI * 0.5, u);
      } else {
        const u = MathUtils.smoothstep(elapsed, 2.02, ENTER_DURATION);
        isSeated = true;
        reachingDoor = u < 0.75;
        yaw = Math.PI / 2;
      }
    }

    const isInsideBus =
      isBus &&
      ((phase === "DRIVER_EXITING" && elapsed < 0.85) ||
        (phase === "DRIVER_ENTERING" && elapsed >= 1.8));
    if (!isSeated && !isInsideBus) {
      const clamped = clampDriverToBounds(car, px, pz, bounds);
      px = clamped.px;
      pz = clamped.pz;
      if (
        (phase === "TALKING" ||
          phase === "WAITING_CLEAR" ||
          phase === "THANKING") &&
        state
      ) {
        const toPlayerWorld = Math.atan2(
          state.playerX - clamped.worldX,
          state.playerZ - clamped.worldZ,
        );
        const localTarget = toPlayerWorld - car.yaw;
        yaw = yaw + shortestAngle(yaw, localTarget) * 0.9;
      }
    }

    const t = clock.elapsedTime + index * 1.7;
    const walkCycle = t * 8.4;
    const bob = walking
      ? 0.042 * Math.abs(Math.sin(walkCycle))
      : isSeated
        ? 0.004 * Math.sin(t * 2.4)
        : 0.008 * Math.sin(t * 2.6);

    if (walking) {
      stepAccumRef.current += dt;
      if (stepAccumRef.current >= 0.42) {
        stepAccumRef.current = 0;
        playDriverSound("sfx_footsteps.wav", 0.38);
      }
    }

    rig.person.scale.setScalar(isSeated ? cfg.scale : 0.86);
    rig.person.position.set(px, py + bob + (steppingOut ? -0.1 : 0), pz);
    rig.person.rotation.y = yaw;
    rig.person.visible = true;

    const { Body, Head, ArmL, ArmR, ThighL, KneeL, ThighR, KneeR } = rig.bones;
    const damp = (cur: number, target: number, lambda = 12) =>
      MathUtils.damp(cur, target, lambda, dt);
    const swing = walking ? Math.sin(walkCycle) * 0.6 : 0;

    if (Body) {
      const targetBodyX = steppingOut
        ? 0.24
        : isSeated
          ? 0.05
          : walking
            ? 0.06
            : phase === "TALKING"
              ? 0.04 * Math.sin(t * 3.5)
              : 0;
      Body.rotation.x = damp(Body.rotation.x, targetBodyX, 12);
      Body.rotation.y = damp(
        Body.rotation.y,
        walking ? Math.sin(walkCycle) * 0.08 : 0,
        10,
      );
    }

    if (Head) {
      const targetHeadX =
        phase === "TALKING"
          ? 0.09 * Math.sin(t * 9.5)
          : phase === "THANKING"
            ? 0.22 * Math.sin(Math.min(1, elapsed / 0.8) * Math.PI)
            : 0.02 * Math.sin(t * 2.2);
      const targetHeadY = reachingDoor
        ? 0.55
        : phase === "TALKING"
          ? 0.12 * Math.sin(t * 2.8)
          : isSeated
            ? car.turn * 0.5
            : 0;
      Head.rotation.x = damp(Head.rotation.x, targetHeadX, 14);
      Head.rotation.y = damp(Head.rotation.y, targetHeadY, 10);
    }

    if (ArmL) {
      const targetArmLX = reachingDoor
        ? -0.92
        : isSeated
          ? -1.12
          : walking
            ? -swing * 0.78
            : phase === "TALKING"
              ? -0.45 + 0.16 * Math.sin(t * 5.2)
              : 0.04 * Math.sin(t * 2.2);
      ArmL.rotation.x = damp(ArmL.rotation.x, targetArmLX, 12);
      ArmL.rotation.z = damp(
        ArmL.rotation.z,
        reachingDoor ? 0.52 : isSeated ? -0.14 : 0.05,
        10,
      );
    }

    if (ArmR) {
      const targetArmRX = isSeated
        ? -1.12
        : steppingOut
          ? -0.4
          : walking
            ? swing * 0.78
            : phase === "TALKING"
              ? -1.02 + 0.28 * Math.sin(t * 6.0)
              : phase === "THANKING"
                ? -1.35 + 0.22 * Math.sin(t * 10.0)
                : -0.04 * Math.sin(t * 2.2);
      const targetArmRZ = isSeated
        ? 0.14
        : phase === "TALKING"
          ? -0.28
          : phase === "THANKING"
            ? -0.35
            : -0.05;
      ArmR.rotation.x = damp(ArmR.rotation.x, targetArmRX, 12);
      ArmR.rotation.z = damp(ArmR.rotation.z, targetArmRZ, 10);
    }

    if (ThighL && KneeL && ThighR && KneeR) {
      const lStride = walking ? -swing : 0;
      const rStride = walking ? swing : 0;
      ThighL.rotation.x = damp(
        ThighL.rotation.x,
        isSeated ? -1.32 : steppingOut ? -0.55 : lStride,
        14,
      );
      ThighR.rotation.x = damp(
        ThighR.rotation.x,
        isSeated ? -1.32 : steppingOut ? -0.35 : rStride,
        14,
      );
      KneeL.rotation.x = damp(
        KneeL.rotation.x,
        isSeated
          ? 1.32
          : steppingOut
            ? 0.75
            : walking
              ? Math.max(0, -lStride * 1.15)
              : 0,
        14,
      );
      KneeR.rotation.x = damp(
        KneeR.rotation.x,
        isSeated
          ? 1.32
          : steppingOut
            ? 0.55
            : walking
              ? Math.max(0, -rStride * 1.15)
              : 0,
        14,
      );
    }

    if (caption.current) {
      const showCaption = phase === "TALKING" || phase === "THANKING";
      caption.current.visible = showCaption;
      if (showCaption) {
        caption.current.position.set(px, py + 2.28, pz);
        if (spriteMatRef.current) {
          const nextMap = phase === "THANKING" ? rig.thankTex : rig.askTex;
          if (spriteMatRef.current.map !== nextMap) {
            spriteMatRef.current.map = nextMap;
            spriteMatRef.current.needsUpdate = true;
          }
        }
      }
    }
  });

  return (
    <group ref={root} visible={false} userData={{ mapExclude: true }}>
      <primitive object={rig.person} dispose={null} />
      <group ref={caption} position={[1.24, 2.38, -2.28]} visible={false}>
        <sprite scale={[3.8, 0.6, 1]} renderOrder={20}>
          <spriteMaterial
            ref={spriteMatRef}
            map={rig.askTex}
            depthWrite={false}
          />
        </sprite>
      </group>
    </group>
  );
}
