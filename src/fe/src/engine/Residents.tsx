import { useMemo, useEffect } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { Color, SkinnedMesh, MathUtils } from "three";
import { people, conversation, type Person } from "./people";

export function Resident({ p, rider = false }: { p: Person; rider?: boolean }) {
  const model = useLoader(GLTFLoader, "/assets/3d/resident.glb");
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
    scene.scale.setScalar(0.9 + (p.id % 5) * 0.035);
    return {
      scene,
      mesh,
      head: bone("Head"),
      legs: ["L", "R"].map((s) => [
        bone("Arm" + s),
        bone("Thigh" + s),
        bone("Knee" + s),
      ]),
    };
  }, [model, p]);
  useEffect(
    () => () => {
      rig.mesh.geometry.dispose();
      rig.mesh.skeleton.dispose();
    },
    [rig],
  );
  useFrame(({ camera, clock }, dt) => {
    const { scene, head, legs } = rig;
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
    legs.forEach(([arm, thigh, knee], i) => {
      const stride = i ? swing : -swing;
      const blend = (a: number, b: number) => MathUtils.damp(a, b, 15, dt);
      arm.rotation.x = blend(
        arm.rotation.x,
        rider ? -1 : talk && i ? -0.96 + 0.32 * Math.sin(t * 6) : stride,
      );
      thigh.rotation.x = blend(thigh.rotation.x, sitting ? -1.5 : -stride);
      knee.rotation.x = blend(
        knee.rotation.x,
        sitting ? 1.5 : Math.max(0, stride * 0.87),
      );
    });
  });
  return <primitive object={rig.scene} dispose={null} />;
}
export function Residents() {
  return people.map((p) => <Resident key={p.id} p={p} />);
}
