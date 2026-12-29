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
import frames from "./patrolExit.json";
import {
  driverLine,
  driverThankLine,
  encounters,
  ENTER_DURATION,
  EXIT_DURATION,
  type DriverPhase,
} from "./driverEncounter";
import { fleet } from "./traffic";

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

const ACTIVE_PHASES: readonly DriverPhase[] = [
  "DRIVER_EXITING",
  "TALKING",
  "WAITING_CLEAR",
  "THANKING",
  "DRIVER_ENTERING",
];

function shortestAngle(a: number, b: number) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function FleetDriver({
  index,
  seated,
  shirtColor,
}: {
  index: number;
  seated?: Object3D;
  shirtColor?: string;
}) {
  const model = useLoader(GLTFLoader, "/assets/3d/resident.glb");
  const root = useRef<Group>(null);
  const caption = useRef<Group>(null);
  const lastPhaseRef = useRef<DriverPhase>("DRIVING");
  const stepAccumRef = useRef(0);
  const closePlayedRef = useRef(false);

  const rig = useMemo(() => {
    const person = clone(model.scene);
    const bones: Record<string, Bone> = {};
    const clonedMats: MeshStandardMaterial[] = [];
    person.traverse((part) => {
      if (part instanceof Bone) {
        bones[part.name] = part;
      }
      if (part instanceof Mesh && part.material instanceof MeshStandardMaterial) {
        if (shirtColor && /shirt|torso|top|body/i.test(part.material.name || part.name)) {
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

  useFrame(({ clock }, dt) => {
    const car = fleet[index];
    const state = encounters[index];
    const visible = !!state && ACTIVE_PHASES.includes(state.phase);
    if (!root.current) return;
    root.current.visible = visible;
    if (seated) {
      seated.visible =
        !visible ||
        (state.phase === "DRIVER_EXITING" && state.elapsed < 0.72) ||
        (state.phase === "DRIVER_ENTERING" &&
          state.elapsed > ENTER_DURATION - 0.72);
    }

    const phase = state?.phase ?? "DRIVING";
    if (phase !== lastPhaseRef.current) {
      if (phase === "DRIVER_EXITING") {
        playDriverSound("sfx_door_open.wav", 0.72);
        closePlayedRef.current = false;
        stepAccumRef.current = 0;
      } else if (phase === "TALKING") {
        playDriverSound("driver_excuse_me.mp3", 1.0);
      } else if (phase === "THANKING") {
        playDriverSound("driver_thank_you.mp3", 1.0);
      } else if (phase === "DRIVER_ENTERING") {
        closePlayedRef.current = false;
        stepAccumRef.current = 0;
      }
      lastPhaseRef.current = phase;
    }

    if (!visible || !state) return;

    // Trigger door close thud right as the door shuts near the end of DRIVER_ENTERING
    if (
      phase === "DRIVER_ENTERING" &&
      !closePlayedRef.current &&
      state.elapsed >= ENTER_DURATION - 0.45
    ) {
      closePlayedRef.current = true;
      playDriverSound("sfx_door_close.wav", 0.8);
    }

    const norm =
      phase === "DRIVER_EXITING"
        ? MathUtils.clamp(state.elapsed / EXIT_DURATION, 0, 1)
        : phase === "DRIVER_ENTERING"
          ? MathUtils.clamp(1 - state.elapsed / ENTER_DURATION, 0, 1)
          : 1;

    const pathTime = norm * 2;
    const at = Math.min(Math.floor(pathTime * 24), frames.length - 2);
    const blend = MathUtils.clamp(pathTime * 24 - at, 0, 1);
    const coord = (axis: number) =>
      MathUtils.lerp(frames[at][axis], frames[at + 1][axis], blend);

    root.current.position.set(car.x, 0, car.z);
    root.current.rotation.y = car.yaw;

    const px = coord(0);
    const py = coord(2);
    const pz = -coord(1);
    let yaw = coord(3);

    // Face the player smoothly while talking, waiting, or thanking
    if (phase === "TALKING" || phase === "WAITING_CLEAR" || phase === "THANKING") {
      const worldX =
        car.x + px * Math.cos(car.yaw) + pz * Math.sin(car.yaw);
      const worldZ =
        car.z - px * Math.sin(car.yaw) + pz * Math.cos(car.yaw);
      const toPlayerWorld = Math.atan2(
        state.playerX - worldX,
        state.playerZ - worldZ,
      );
      const localTarget = toPlayerWorld - car.yaw;
      yaw = yaw + shortestAngle(yaw, localTarget) * 0.85;
    } else if (phase === "DRIVER_ENTERING" && norm > 0.35 && norm < 0.96) {
      // Turn back toward the open car door while walking back
      yaw += Math.PI;
    }

    const walking =
      (phase === "DRIVER_EXITING" && norm > 0.34 && norm < 0.96) ||
      (phase === "DRIVER_ENTERING" && norm > 0.34 && norm < 0.96);
    const crouchOut =
      (phase === "DRIVER_EXITING" && norm <= 0.42) ||
      (phase === "DRIVER_ENTERING" && norm <= 0.42);

    const t = clock.elapsedTime + index * 1.7;
    const walkCycle = t * 8.2;
    const bob = walking
      ? 0.045 * Math.abs(Math.sin(walkCycle))
      : 0.008 * Math.sin(t * 2.6);

    if (walking) {
      stepAccumRef.current += dt;
      if (stepAccumRef.current >= 0.44) {
        stepAccumRef.current = 0;
        playDriverSound("sfx_footsteps.wav", 0.38);
      }
    }

    rig.person.position.set(px, py + bob + (crouchOut ? -0.14 : 0), pz);
    rig.person.rotation.y = yaw;
    rig.person.visible = norm >= 0.28;

    // Animate skeleton bones smoothly (walk cycle, door reach, talking gesture, thanking wave, head nods)
    const { Body, Head, ArmL, ArmR, ThighL, KneeL, ThighR, KneeR } = rig.bones;
    const damp = (cur: number, target: number, lambda = 12) =>
      MathUtils.damp(cur, target, lambda, dt);

    const swing = walking ? Math.sin(walkCycle) * 0.62 : 0;

    if (Body) {
      const targetBodyX = crouchOut
        ? 0.26
        : walking
          ? 0.06
          : phase === "TALKING"
            ? 0.04 * Math.sin(t * 3.5)
            : 0;
      Body.rotation.x = damp(Body.rotation.x, targetBodyX, 10);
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
            ? 0.22 * Math.sin(Math.min(1, state.elapsed / 0.8) * Math.PI)
            : phase === "WAITING_CLEAR"
              ? 0.03 * Math.sin(t * 2.4)
              : 0;
      const targetHeadY =
        phase === "TALKING" ? 0.12 * Math.sin(t * 2.8) : 0;
      Head.rotation.x = damp(Head.rotation.x, targetHeadX, 14);
      Head.rotation.y = damp(Head.rotation.y, targetHeadY, 10);
    }

    if (ArmL) {
      const targetArmLX = crouchOut
        ? -0.85
        : walking
          ? -swing * 0.78
          : phase === "TALKING"
            ? -0.45 + 0.16 * Math.sin(t * 5.2)
            : 0.04 * Math.sin(t * 2.2);
      ArmL.rotation.x = damp(ArmL.rotation.x, targetArmLX, 12);
      ArmL.rotation.z = damp(ArmL.rotation.z, crouchOut ? 0.35 : 0.05, 10);
    }

    if (ArmR) {
      const targetArmRX = crouchOut
        ? -0.45
        : walking
          ? swing * 0.78
          : phase === "TALKING"
            ? -1.02 + 0.28 * Math.sin(t * 6.0)
            : phase === "THANKING"
              ? -1.35 + 0.22 * Math.sin(t * 10.0)
              : -0.04 * Math.sin(t * 2.2);
      const targetArmRZ =
        phase === "TALKING"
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
      ThighL.rotation.x = damp(ThighL.rotation.x, crouchOut ? -0.55 : lStride, 14);
      ThighR.rotation.x = damp(ThighR.rotation.x, crouchOut ? -0.35 : rStride, 14);
      KneeL.rotation.x = damp(
        KneeL.rotation.x,
        crouchOut ? 0.75 : walking ? Math.max(0, -lStride * 1.15) : 0,
        14,
      );
      KneeR.rotation.x = damp(
        KneeR.rotation.x,
        crouchOut ? 0.55 : walking ? Math.max(0, -rStride * 1.15) : 0,
        14,
      );
    }

    // Subtitle bubble synced with TALKING ("Excuse me...") & THANKING ("Thank you!")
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
        <sprite scale={[3.8, 0.6, 1]}>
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
