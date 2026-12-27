import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CanvasTexture, Group, MathUtils, Object3D, SkinnedMesh } from "three";
import frames from "./patrolExit.json";
import { driverLine, encounters } from "./driverEncounter";
import { fleet } from "./traffic";

export function FleetDriver({
  index,
  seated,
}: {
  index: number;
  seated?: Object3D;
}) {
  const model = useLoader(GLTFLoader, "/assets/3d/resident.glb");
  const root = useRef<Group>(null);
  const caption = useRef<Group>(null);
  const { person, texture } = useMemo(() => {
    const person = clone(model.scene);
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 160;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff9e8";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#153431";
    context.font = "bold 44px sans-serif";
    context.textAlign = "center";
    const split = driverLine.indexOf("?") + 1;
    context.fillText(driverLine.slice(0, split), 512, 62);
    context.fillText(driverLine.slice(split), 512, 123);
    return { person, texture: new CanvasTexture(canvas) };
  }, [model]);
  useEffect(
    () => () => {
      texture.dispose();
      person.traverse((part) => {
        if (part instanceof SkinnedMesh) part.skeleton.dispose();
      });
    },
    [texture, person],
  );
  useFrame(() => {
    const car = fleet[index];
    const state = encounters[index];
    const visible =
      !!state &&
      [
        "DRIVER_EXITING",
        "TALKING",
        "WAITING_CLEAR",
        "DRIVER_ENTERING",
      ].includes(state.phase);
    root.current!.visible = visible;
    if (seated)
      seated.visible =
        !visible || (state.phase === "DRIVER_EXITING" && state.elapsed < 0.76);
    if (!visible) return;
    const exit =
      state.phase === "DRIVER_EXITING"
        ? state.elapsed
        : state.phase === "DRIVER_ENTERING"
          ? 2 - state.elapsed
          : 2;
    const progress = MathUtils.clamp(exit, 0, 2);
    const at = Math.min(Math.floor(progress * 24), frames.length - 2);
    const blend = MathUtils.clamp(progress * 24 - at, 0, 1);
    const coordinate = (axis: number) =>
      MathUtils.lerp(frames[at][axis], frames[at + 1][axis], blend);
    root.current!.position.set(car.x, 0, car.z);
    root.current!.rotation.y = car.yaw;
    person.position.set(coordinate(0), coordinate(2), -coordinate(1));
    person.rotation.y = coordinate(3);
    person.visible = progress >= 0.76;
    caption.current!.visible = state.phase === "TALKING";
  });
  return (
    <group ref={root} visible={false} userData={{ mapExclude: true }}>
      <primitive object={person} dispose={null} />
      <group ref={caption} position={[1.24, 2.38, -2.28]}>
        <sprite scale={[4, 0.625, 1]}>
          <spriteMaterial map={texture} depthWrite={false} />
        </sprite>
      </group>
    </group>
  );
}
