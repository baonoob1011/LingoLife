import { memo, useMemo, useEffect } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { Color, MathUtils, Object3D, SkinnedMesh, Vector3 } from "three";
import { people, conversation, type Person } from "./people";

export type ResidentPose = {
  carry?: "none" | "cup" | "tray" | "sip" | "brew" | "pos";
  sipAmount?: number;
  shirtColor?: string;
  onHandsUpdated?: (left: Vector3, right: Vector3, yaw: number) => void;
};

export function Resident({
  p,
  rider = false,
  pose,
}: {
  p: Person;
  rider?: boolean;
  pose?: ResidentPose;
}) {
  const model = useLoader(GLTFLoader, "/assets/3d/resident.glb");
  const customShirt = pose?.shirtColor;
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

    scene.scale.setScalar(0.9 + (p.id % 5) * 0.035);
    return {
      scene,
      mesh,
      head: bone("Head"),
      leftAnchor,
      rightAnchor,
      leftWorld: new Vector3(),
      rightWorld: new Vector3(),
      legs: [
        [armL, bone("ThighL"), bone("KneeL")],
        [armR, bone("ThighR"), bone("KneeR")],
      ],
    };
  }, [model, p, customShirt]);
  useEffect(
    () => () => {
      rig.mesh.geometry.dispose();
      rig.mesh.skeleton.dispose();
    },
    [rig],
  );
  useFrame(({ camera, clock }, dt) => {
    const {
      scene,
      head,
      legs,
      leftAnchor,
      rightAnchor,
      leftWorld,
      rightWorld,
    } = rig;
    const d = Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
    scene.visible = rider || (!p.riding && d < 55);
    if (!scene.visible) return;
    const talk = conversation.person === p;
    const sitting = rider || p.state === "Sitting";
    const t = clock.elapsedTime + p.id;
    if (!rider) {
      scene.position.set(
        p.x,
        (sitting ? -0.37 : 0) +
          (p.moving
            ? 0.042 * Math.abs(Math.sin(p.phase))
            : 0.006 * Math.sin(t * 3)),
        p.z - (sitting ? 0.53 : 0),
      );
      scene.rotation.y = p.yaw;
    }
    if (!rider && d > 32) return;
    head.rotation.x = Math.sin(t * (talk ? 10 : 3)) * (talk ? 0.12 : 0.035);
    const swing = p.moving
      ? Math.sin(p.phase) * (p.role === "Runner" ? 0.86 : 0.55)
      : 0;
    const carry = pose?.carry ?? "none";
    const sip = pose?.sipAmount ?? 0;

    legs.forEach(([arm, thigh, knee], i) => {
      const stride = i ? swing : -swing;
      const blend = (a: number, b: number) => MathUtils.damp(a, b, 15, dt);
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
