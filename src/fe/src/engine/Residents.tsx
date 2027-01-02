import { memo, useMemo, useEffect, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  Color,
  CylinderGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SkinnedMesh,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { people, conversation, type Person } from "./people";
import { localPlayerRuntime } from "./multiplayerRuntime";
import { isDynamicObjectVisible } from "./spatial/VisibilityRegistry";
import { resolveNpcModel } from "./npcModelRegistry";

import { staffGesture } from "../contracts/staffGesture";

export type ResidentPose = {
  npcCode?: string;
  carry?: "none" | "cup" | "tray" | "sip" | "brew" | "pos";
  sipAmount?: number;
  shirtColor?: string;
  helmet?: boolean;
  onHandsUpdated?: (left: Vector3, right: Vector3, yaw: number) => void;
};

/** Builds a properly-proportioned delivery helmet attached straight to the Head bone (zero hair clipping!). */
function createBoneHelmet() {
  const g = new Group();
  // Head bone origin sits at neck (y=1.36); hair crown reaches +0.44, eyes ~+0.20
  g.position.set(0, 0.278, -0.005);

  const shellGeo = new SphereGeometry(
    0.268,
    22,
    14,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.52,
  );
  const shellMat = new MeshStandardMaterial({
    color: "#154b8c",
    metalness: 0.42,
    roughness: 0.24,
  });
  const shell = new Mesh(shellGeo, shellMat);
  shell.castShadow = true;
  g.add(shell);

  // Thick black padded brim ring hugging lower rim of dome (clears eyes cleanly)
  const brimGeo = new TorusGeometry(0.264, 0.017, 10, 24);
  const brimMat = new MeshStandardMaterial({
    color: "#1a1f26",
    roughness: 0.72,
  });
  const brim = new Mesh(brimGeo, brimMat);
  brim.rotation.x = Math.PI / 2;
  brim.position.y = -0.018;
  g.add(brim);

  // Curved gold safety stripe hugging only the outer dome (never intersecting face!)
  const stripeGeo = new TorusGeometry(0.269, 0.016, 8, 22, Math.PI * 0.96);
  const stripeMat = new MeshStandardMaterial({
    color: "#f5b82e",
    roughness: 0.32,
  });
  const stripe = new Mesh(stripeGeo, stripeMat);
  stripe.rotation.y = Math.PI / 2;
  stripe.rotation.z = 0.06;
  g.add(stripe);

  // Sleek translucent tinted brow visor facing +Z, leaving eyes 100% visible below
  const visorGeo = new CylinderGeometry(
    0.276,
    0.278,
    0.05,
    18,
    1,
    true,
    -0.56,
    1.12,
  );
  const visorMat = new MeshStandardMaterial({
    color: "#6ec5f5",
    metalness: 0.35,
    roughness: 0.14,
    transparent: true,
    opacity: 0.42,
    side: 2,
  });
  const visor = new Mesh(visorGeo, visorMat);
  visor.position.set(0, -0.016, 0.014);
  g.add(visor);

  const dispose = () => {
    shellGeo.dispose();
    shellMat.dispose();
    brimGeo.dispose();
    brimMat.dispose();
    stripeGeo.dispose();
    stripeMat.dispose();
    visorGeo.dispose();
    visorMat.dispose();
  };
  return { group: g, dispose };
}

export function Resident({
  p,
  rider = false,
  pose,
  modelKey = "resident",
  outdoor = false,
}: {
  p: Person;
  rider?: boolean;
  pose?: ResidentPose;
  modelKey?: string;
  outdoor?: boolean;
}) {
  const model = useLoader(GLTFLoader, resolveNpcModel(modelKey));
  const customShirt = pose?.shirtColor;
  const hasHelmet = Boolean(pose?.helmet);
  const rig = useMemo(() => {
    const scene = clone(model.scene);
    const mesh = scene.getObjectByProperty(
      "isSkinnedMesh",
      true,
    ) as SkinnedMesh;
    mesh.castShadow = true;
    mesh.geometry = mesh.geometry.clone();
    const attr = mesh.geometry.getAttribute("color");
    const shirt = new Color(
      customShirt ??
        [
          "#ef7141",
          "#5c93ca",
          "#49a890",
          "#d4a338",
          "#91579d",
          "#365073",
          "#ca4d6a",
          "#79a655",
        ][p.id % 8],
    );
    for (let i = 0; i < attr.count; i++) {
      if (attr.getX(i) > 0.92 && attr.getY(i) < 0.4)
        attr.setXYZ(i, shirt.r, shirt.g, shirt.b);
      else if (attr.getX(i) > 0.6 && attr.getY(i) < 0.45) {
        const tint = [1, 0.52, 1.25, 0.32][p.id % 4];
        attr.setXYZ(
          i,
          attr.getX(i) * tint,
          attr.getY(i) * tint,
          attr.getZ(i) * tint,
        );
      }
    }
    const bone = (n: string) => scene.getObjectByName(n)!;
    const armL = bone("ArmL");
    const armR = bone("ArmR");
    const leftAnchor = new Object3D();
    leftAnchor.position.set(0, -0.515, 0.028);
    armL.add(leftAnchor);
    const rightAnchor = new Object3D();
    rightAnchor.position.set(0, -0.515, 0.028);
    armR.add(rightAnchor);

    const head = bone("Head");
    const helmetObj = hasHelmet ? createBoneHelmet() : null;
    if (helmetObj) head.add(helmetObj.group);

    scene.scale.setScalar(0.9 + (p.id % 5) * 0.035);
    return {
      scene,
      mesh,
      head,
      disposeHelmet: helmetObj?.dispose,
      leftAnchor,
      rightAnchor,
      leftWorld: new Vector3(),
      rightWorld: new Vector3(),
      legs: [
        [armL, bone("ThighL"), bone("KneeL")],
        [armR, bone("ThighR"), bone("KneeR")],
      ],
    };
  }, [model, p, customShirt, hasHelmet]);
  useEffect(
    () => () => {
      rig.disposeHelmet?.();
      rig.mesh.geometry.dispose();
      rig.mesh.skeleton.dispose();
    },
    [rig],
  );
  const animFrameRef = useRef(0);
  useFrame(({ camera, clock }, dt) => {
    if (outdoor && localPlayerRuntime.indoor) return;
    const {
      scene,
      mesh,
      head,
      legs,
      leftAnchor,
      rightAnchor,
      leftWorld,
      rightWorld,
    } = rig;
    const playerX = localPlayerRuntime.thirdPerson
      ? localPlayerRuntime.avatarX
      : camera.position.x;
    const playerZ = localPlayerRuntime.thirdPerson
      ? localPlayerRuntime.avatarZ
      : camera.position.z;
    const d = Math.hypot(playerX - p.x, playerZ - p.z);
    scene.visible =
      rider || isDynamicObjectVisible(p.x, 0.9, p.z, 1.2, playerX, playerZ);
    if (!scene.visible) return;
    mesh.castShadow = rider || d < 18;
    const talk = conversation.person === p;
    const sitting =
      rider || p.state === "Sitting" || (p.riding && p.busAction === "Seated");
    const t = clock.elapsedTime + p.id;
    if (!rider) {
      scene.position.set(
        p.x,
        p.y +
          (sitting ? -0.37 : 0) +
          (p.moving
            ? 0.042 * Math.abs(Math.sin(p.phase))
            : 0.006 * Math.sin(t * 3)),
        p.z - (sitting && !p.riding ? 0.53 : 0),
      );
      scene.rotation.y = p.yaw;
    }
    if (!rider && d > 32) return;
    // Halve limb animation update rate for distant NPCs (>14m) while keeping close NPCs at full rate
    animFrameRef.current += 1;
    if (!rider && !talk && d > 14 && (animFrameRef.current + p.id) % 2 !== 0) {
      return;
    }
    const animDt = !rider && !talk && d > 14 ? dt * 2 : dt;
    head.rotation.x = Math.sin(t * (talk ? 10 : 3)) * (talk ? 0.12 : 0.035);
    if (pose?.npcCode) {
      const progress = (performance.now() - staffGesture.start) / 1100;
      const angle =
        staffGesture.code === pose.npcCode && progress >= 0 && progress < 1
          ? Math.sin(progress * Math.PI * 4) *
            Math.sin(progress * Math.PI) *
            0.28
          : 0;
      head.rotation.y = staffGesture.action === "SHAKE" ? angle : 0;
      if (staffGesture.action === "NOD") head.rotation.x += angle;
    }
    const swing = p.moving
      ? Math.sin(p.phase) * (p.role === "Runner" ? 0.86 : 0.55)
      : 0;
    const carry = pose?.carry ?? "none";
    const sip = pose?.sipAmount ?? 0;

    legs.forEach(([arm, thigh, knee], i) => {
      const stride = i ? swing : -swing;
      const blend = (a: number, b: number) => MathUtils.damp(a, b, 15, animDt);
      let targetArmX = rider
        ? -1
        : talk && i
          ? -0.96 + 0.32 * Math.sin(t * 6)
          : stride;
      let targetArmZ = 0;

      if (!rider) {
        if (carry === "tray") {
          targetArmX = -1.14 + (p.moving ? Math.sin(p.phase) * 0.035 : 0);
          targetArmZ = i === 0 ? 0.06 : -0.06;
        } else if (carry === "cup") {
          if (i === 1) {
            targetArmX = -1.04 + (p.moving ? Math.sin(p.phase) * 0.03 : 0);
            targetArmZ = -0.1;
          } else {
            targetArmX = stride * 0.7;
          }
        } else if (carry === "sip") {
          if (i === 1) {
            targetArmX = -0.52 - sip * 1.16;
            targetArmZ = -0.24 * sip;
          } else {
            targetArmX = -0.32;
          }
        } else if (carry === "brew") {
          targetArmX =
            -1.08 +
            (i === 1 ? Math.sin(t * 7.5) * 0.14 : Math.cos(t * 5.2) * 0.08);
          targetArmZ = i === 0 ? 0.12 : -0.12;
        } else if (carry === "pos") {
          if (i === 1) {
            targetArmX = -0.98 + Math.sin(t * 8.5) * 0.1;
            targetArmZ = -0.14;
          } else {
            targetArmX = -0.45;
          }
        }
      }

      arm.rotation.x = blend(arm.rotation.x, targetArmX);
      arm.rotation.z = blend(arm.rotation.z, targetArmZ);
      thigh.rotation.x = blend(thigh.rotation.x, sitting ? -1.5 : -stride);
      knee.rotation.x = blend(
        knee.rotation.x,
        sitting ? 1.5 : Math.max(0, stride * 0.87),
      );
    });

    if (pose?.onHandsUpdated) {
      scene.updateMatrixWorld(true);
      leftAnchor.getWorldPosition(leftWorld);
      rightAnchor.getWorldPosition(rightWorld);
      pose.onHandsUpdated(leftWorld, rightWorld, p.yaw);
    }
  });
  return <primitive object={rig.scene} dispose={null} />;
}
export const Residents = memo(function Residents() {
  return people.map((p) => <Resident key={p.id} p={p} />);
});
