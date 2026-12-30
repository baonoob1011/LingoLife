import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  LoopRepeat,
  MathUtils,
  Object3D,
  SkinnedMesh,
} from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { applyAvatarAppearance } from "./avatarAppearance";
import type { PlayerCharacterDto } from "../features/auth/types";

export const SHARED_RESIDENT_MODEL_URL = "/assets/3d/resident.glb";

const CUSTOM_AVATAR_SCALE = 0.86;
const OUTLINE_MESH_PATTERN = /outline/i;

export function resolveAvatarModelUrl(modelUrl?: string | null): string {
  const trimmed = modelUrl?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : SHARED_RESIDENT_MODEL_URL;
}

export function isCustomAvatarModelUrl(modelUrl?: string | null): boolean {
  return resolveAvatarModelUrl(modelUrl) !== SHARED_RESIDENT_MODEL_URL;
}

export interface AvatarLocomotionInput {
  moving: boolean;
  running: boolean;
  jumping: boolean;
  walkPhase: number;
  walkBlend: number;
  idleSeed: number;
}

export interface PreparedAvatarRig {
  scene: Object3D;

  skinnedMeshes: SkinnedMesh[];

  shadowCasters: SkinnedMesh[];

  isCustomModel: boolean;

  nameplateHeight: number;

  hasClipLocomotion: boolean;

  setCastShadow: (enabled: boolean) => void;

  playStudioPreview: (dt: number) => void;

  updateLocomotion: (
    input: AvatarLocomotionInput,
    dt: number,
    elapsedTime: number,
  ) => void;

  dispose: () => void;
}

function findClipByPattern(
  clips: readonly AnimationClip[],
  pattern: RegExp,
): AnimationClip | undefined {
  return clips.find((clip) => pattern.test(clip.name));
}

/**
 * Normalizes a glTF AnimationClip so its first keyframe starts cleanly at t = 0
 * (Blender exports frame 1 at 1/24s = 0.04167s, which causes a brief seam hold).
 */
function normalizeClipStartTime(source: AnimationClip): AnimationClip {
  const clip = source.clone();
  let minTime = Infinity;
  for (const track of clip.tracks) {
    if (track.times.length > 0 && track.times[0] < minTime) {
      minTime = track.times[0];
    }
  }
  if (Number.isFinite(minTime) && minTime > 1e-4) {
    for (const track of clip.tracks) {
      for (let i = 0; i < track.times.length; i++) {
        track.times[i] = Math.max(0, track.times[i] - minTime);
      }
    }
    clip.resetDuration();
  }
  return clip;
}

function dampAngle(
  current: number,
  target: number,
  lambda: number,
  dt: number,
): number {
  return MathUtils.damp(current, target, lambda, Math.max(dt, 0.001));
}

export function prepareAvatarRig(
  gltf: Pick<GLTF, "scene" | "animations">,
  modelUrl: string | null | undefined,
  avatarCode: string,
  character?: PlayerCharacterDto | null,
): PreparedAvatarRig {
  const resolvedUrl = resolveAvatarModelUrl(modelUrl);
  const isCustomModel = isCustomAvatarModelUrl(resolvedUrl);
  const scene = clone(gltf.scene);

  const skinnedMeshes: SkinnedMesh[] = [];
  scene.traverse((obj) => {
    if ((obj as SkinnedMesh).isSkinnedMesh) {
      skinnedMeshes.push(obj as SkinnedMesh);
    }
  });

  const shadowCasters: SkinnedMesh[] = [];
  const ownedGeometries: Array<{ dispose: () => void }> = [];

  for (const mesh of skinnedMeshes) {
    mesh.frustumCulled = false;
    const isOutline = OUTLINE_MESH_PATTERN.test(mesh.name);
    mesh.castShadow = !isOutline;
    if (!isOutline) {
      shadowCasters.push(mesh);
    }
  }

  let disposeAppearance: (() => void) | null = null;
  if (isCustomModel) {
    scene.scale.setScalar(CUSTOM_AVATAR_SCALE);
  } else {
    const primary = skinnedMeshes[0];
    if (primary) {
      primary.geometry = primary.geometry.clone();
      ownedGeometries.push(primary.geometry);
      const applied = applyAvatarAppearance(
        scene,
        primary,
        avatarCode,
        character,
      );
      disposeAppearance = applied.dispose;
    }
  }

  const bone = (name: string): Object3D | undefined =>
    scene.getObjectByName(name) ?? undefined;
  const body = bone("Body");
  const head = bone("Head");
  const armL = bone("ArmL");
  const armR = bone("ArmR");
  const thighL = bone("ThighL");
  const kneeL = bone("KneeL");
  const thighR = bone("ThighR");
  const kneeR = bone("KneeR");
  const restBodyY = body ? body.position.y : 0.6;
  const restBodyX = body ? body.position.x : 0;

  const legs: Array<
    [Object3D | undefined, Object3D | undefined, Object3D | undefined]
  > = [
    [armL, thighL, kneeL],
    [armR, thighR, kneeR],
  ];

  // Studio preview mixer (plays authored wave/idle clip on CharacterPreview3D turntable)
  const animations = gltf.animations ?? [];
  const waveClip = isCustomModel
    ? findClipByPattern(animations, /wave|idle/i)
    : undefined;
  let studioMixer: AnimationMixer | null = null;
  let studioWaveAction: AnimationAction | null = null;
  let studioStarted = false;

  if (waveClip) {
    studioMixer = new AnimationMixer(scene);
    studioWaveAction = studioMixer.clipAction(normalizeClipStartTime(waveClip));
    studioWaveAction.setLoop(LoopRepeat, Infinity);
  }

  // Smooth gameplay locomotion state (zero A-pose stiffness, full jump + landing cushion)
  let wasJumping = false;
  let landTimer = 0;

  return {
    scene,
    skinnedMeshes,
    shadowCasters,
    isCustomModel,
    nameplateHeight: isCustomModel ? 1.92 : 2.05,
    hasClipLocomotion: isCustomModel,

    setCastShadow(enabled: boolean) {
      for (const caster of shadowCasters) {
        caster.castShadow = enabled;
      }
    },

    playStudioPreview(dt: number) {
      if (studioMixer && studioWaveAction) {
        if (!studioStarted) {
          studioWaveAction.reset().play();
          studioStarted = true;
        }
        studioMixer.update(Math.min(dt, 1 / 24));
      }
    },

    updateLocomotion(
      input: AvatarLocomotionInput,
      dt: number,
      elapsedTime: number,
    ) {
      const clampedDt = Math.min(Math.max(dt, 0.001), 1 / 24);

      if (isCustomModel) {
        if (wasJumping && !input.jumping) {
          landTimer = 0.15;
        }
        wasJumping = input.jumping;
        if (landTimer > 0) {
          landTimer = Math.max(0, landTimer - clampedDt);
        }

        const landFactor =
          landTimer > 0 ? Math.sin((landTimer / 0.15) * Math.PI) : 0;
        const moving = input.moving && !input.jumping;
        const running = moving && input.running;
        const blend = input.jumping ? 0 : input.walkBlend;
        const breath = Math.sin(elapsedTime * 2.2 + input.idleSeed);
        const phase = input.walkPhase;
        const s1 = Math.sin(phase);
        const c1 = Math.cos(phase);
        const doubleBounce = Math.abs(s1);

        // Relaxed arms down beside torso (countering 30 deg rigging A-pose!)
        const idleArmInward = 0.36;
        let armLZ = idleArmInward - breath * 0.02;
        let armRZ = -idleArmInward + breath * 0.02;
        let armLX = breath * 0.03;
        let armRX = -breath * 0.03;
        let armLY = 0;
        let armRY = 0;

        let thighLX = 0;
        let thighRX = 0;
        let kneeLX = 0.03;
        let kneeRX = 0.03;

        let bodyX = 0.02 + breath * 0.012;
        let bodyYRot = Math.sin(elapsedTime * 1.1 + input.idleSeed) * 0.03;
        let bodyZRot = 0;
        let bodyPosY = restBodyY + breath * 0.006;
        let bodyPosX = restBodyX;

        let headX = -0.02 - breath * 0.015;
        let headYRot = Math.sin(elapsedTime * 0.85 + input.idleSeed) * 0.05;
        let headZRot = Math.sin(elapsedTime * 1.1 + input.idleSeed) * 0.025;

        if (input.jumping) {
          // Expressive airborne anime jump pose (arms lifted playfully, asymmetric tucked knees)
          armLX = -0.92;
          armRX = -0.82;
          armLZ = 0.08;
          armRZ = -0.08;
          armLY = 0.12;
          armRY = -0.12;

          thighLX = -0.58;
          kneeLX = 1.05;
          thighRX = -0.16;
          kneeRX = 0.82;

          bodyX = 0.1;
          bodyYRot = 0.06;
          bodyZRot = -0.03;
          bodyPosY = restBodyY + 0.035;

          headX = -0.1;
          headYRot = -0.04;
          headZRot = 0.03;
        } else if (blend > 0.005) {
          // Expressive anime walk / sprint gait
          const strideAmp = running ? 0.82 : 0.54;
          const armAmp = running ? 0.98 : 0.62;
          const kneeMax = running ? 1.12 : 0.72;
          const kneeBase = running ? 0.12 : 0.06;
          const lean = running ? 0.18 : 0.075;
          const twist = running ? 0.14 : 0.085;
          const roll = running ? 0.045 : 0.028;
          const bounceAmp = running ? 0.042 : 0.02;
          const armIn = running ? 0.29 : 0.34;

          const walkThighL = -s1 * strideAmp;
          const walkThighR = s1 * strideAmp;
          // Knee bends cleanly during swing phase (when leg lifts forward)
          const walkKneeL =
            kneeBase +
            (kneeMax - kneeBase) * Math.max(0, Math.sin(phase + 0.55));
          const walkKneeR =
            kneeBase +
            (kneeMax - kneeBase) * Math.max(0, -Math.sin(phase + 0.55));

          const walkArmL = s1 * armAmp;
          const walkArmR = -s1 * armAmp;

          armLX = MathUtils.lerp(armLX, walkArmL, blend);
          armRX = MathUtils.lerp(armRX, walkArmR, blend);
          armLZ = MathUtils.lerp(armLZ, armIn, blend);
          armRZ = MathUtils.lerp(armRZ, -armIn, blend);
          armLY = MathUtils.lerp(0, Math.max(0, -walkArmL) * 0.22, blend);
          armRY = MathUtils.lerp(0, -Math.max(0, -walkArmR) * 0.22, blend);

          thighLX = MathUtils.lerp(thighLX, walkThighL, blend);
          thighRX = MathUtils.lerp(thighRX, walkThighR, blend);
          kneeLX = MathUtils.lerp(kneeLX, walkKneeL, blend);
          kneeRX = MathUtils.lerp(kneeRX, walkKneeR, blend);

          bodyX = MathUtils.lerp(
            bodyX,
            lean + (1 - doubleBounce) * 0.02,
            blend,
          );
          bodyYRot = MathUtils.lerp(bodyYRot, s1 * twist, blend);
          bodyZRot = MathUtils.lerp(bodyZRot, -c1 * roll, blend);
          bodyPosY = MathUtils.lerp(
            bodyPosY,
            restBodyY + doubleBounce * bounceAmp,
            blend,
          );
          bodyPosX = restBodyX + s1 * (running ? 0.012 : 0.008) * blend;

          headX = MathUtils.lerp(headX, -lean * 0.55, blend);
          headYRot = MathUtils.lerp(headYRot, -s1 * twist * 0.72, blend);
          headZRot = MathUtils.lerp(headZRot, c1 * roll * 0.75, blend);
        }

        // Soft landing cushion squash when feet touch down after a jump
        if (landFactor > 0.001) {
          bodyPosY -= 0.045 * landFactor;
          bodyX += 0.09 * landFactor;
          thighLX -= 0.22 * landFactor;
          thighRX -= 0.22 * landFactor;
          kneeLX += 0.44 * landFactor;
          kneeRX += 0.44 * landFactor;
          armLZ -= 0.1 * landFactor;
          armRZ += 0.1 * landFactor;
        }

        const speed = input.jumping ? 18 : 15;
        if (body) {
          body.position.x = dampAngle(
            body.position.x,
            bodyPosX,
            speed,
            clampedDt,
          );
          body.position.y = dampAngle(
            body.position.y,
            bodyPosY,
            speed,
            clampedDt,
          );
          body.rotation.x = dampAngle(body.rotation.x, bodyX, speed, clampedDt);
          body.rotation.y = dampAngle(
            body.rotation.y,
            bodyYRot,
            speed,
            clampedDt,
          );
          body.rotation.z = dampAngle(
            body.rotation.z,
            bodyZRot,
            speed,
            clampedDt,
          );
        }
        if (head) {
          head.rotation.x = dampAngle(head.rotation.x, headX, speed, clampedDt);
          head.rotation.y = dampAngle(
            head.rotation.y,
            headYRot,
            speed,
            clampedDt,
          );
          head.rotation.z = dampAngle(
            head.rotation.z,
            headZRot,
            speed,
            clampedDt,
          );
        }
        if (armL) {
          armL.rotation.x = dampAngle(armL.rotation.x, armLX, speed, clampedDt);
          armL.rotation.y = dampAngle(armL.rotation.y, armLY, speed, clampedDt);
          armL.rotation.z = dampAngle(armL.rotation.z, armLZ, speed, clampedDt);
        }
        if (armR) {
          armR.rotation.x = dampAngle(armR.rotation.x, armRX, speed, clampedDt);
          armR.rotation.y = dampAngle(armR.rotation.y, armRY, speed, clampedDt);
          armR.rotation.z = dampAngle(armR.rotation.z, armRZ, speed, clampedDt);
        }
        if (thighL) {
          thighL.rotation.x = dampAngle(
            thighL.rotation.x,
            thighLX,
            speed,
            clampedDt,
          );
        }
        if (thighR) {
          thighR.rotation.x = dampAngle(
            thighR.rotation.x,
            thighRX,
            speed,
            clampedDt,
          );
        }
        if (kneeL) {
          kneeL.rotation.x = dampAngle(
            kneeL.rotation.x,
            kneeLX,
            speed,
            clampedDt,
          );
        }
        if (kneeR) {
          kneeR.rotation.x = dampAngle(
            kneeR.rotation.x,
            kneeRX,
            speed,
            clampedDt,
          );
        }
        return;
      }

      // Legacy resident.glb procedural stride
      if (head) {
        head.rotation.x = Math.sin(elapsedTime * 3 + input.idleSeed) * 0.035;
      }
      const swing = input.jumping
        ? 0.35
        : Math.sin(input.walkPhase) *
          (input.running ? 0.85 : 0.55) *
          input.walkBlend;

      legs.forEach(([arm, thigh, knee], i) => {
        const stride = i ? swing : -swing;
        const damp = (cur: number, target: number) =>
          MathUtils.damp(cur, target, 14, Math.max(dt, 0.016));
        if (arm) {
          arm.rotation.x = damp(arm.rotation.x, input.jumping ? -0.45 : stride);
        }
        if (thigh) {
          thigh.rotation.x = damp(
            thigh.rotation.x,
            input.jumping ? -0.35 : -stride,
          );
        }
        if (knee) {
          const targetKnee = input.jumping
            ? 0.55
            : input.moving
              ? Math.max(0, stride) * 0.7
              : 0;
          knee.rotation.x = damp(knee.rotation.x, targetKnee);
        }
      });
    },

    dispose() {
      if (studioMixer) {
        studioMixer.stopAllAction();
        studioMixer.uncacheRoot(scene);
      }
      disposeAppearance?.();
      ownedGeometries.forEach((g) => g.dispose());
      for (const mesh of skinnedMeshes) {
        mesh.skeleton?.dispose();
      }
    },
  };
}
