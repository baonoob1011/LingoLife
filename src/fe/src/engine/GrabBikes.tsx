import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createGrabRig } from "./grabBikeRig";
import {
  grabBikes,
  getActiveGrabBike,
  isRidingGrabBike,
  stepGrabBikes,
  type GrabBikeUnit,
} from "./grabBike";
import { GRAB_BIKE_BRAND } from "./grabBikeBrand";
import { localPlayerRuntime } from "./multiplayerRuntime";

function GrabBikeMesh({ unit }: { unit: GrabBikeUnit }) {
  const model = useLoader(GLTFLoader, GRAB_BIKE_BRAND.assets.vehicleGlb);
  const rig = useMemo(() => createGrabRig(model.scene), [model]);
  useEffect(() => rig.dispose, [rig]);
  useFrame(({ clock, camera }, dt) => {
    if (localPlayerRuntime.indoor) return;
    rig.update(unit, clock.elapsedTime, dt, camera);
    if (getActiveGrabBike() !== unit || !isRidingGrabBike()) return;
    rig.passenger.visible = false;
    rig.view.getWorldPosition(camera.position);
    camera.rotation.order = "YXZ";
    const targetYaw = unit.yaw - Math.PI / 2;
    const delta = targetYaw - camera.rotation.y;
    camera.rotation.y +=
      Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 8);
    camera.rotation.x = -0.06;
  });

  return <primitive object={rig.scene} dispose={null} />;
}

export function GrabBikes({
  onMove,
}: {
  onMove: (x: number, z: number) => void;
}) {
  const lastCell = useRef("");
  const acc = useRef(0);

  useFrame(({ clock, camera }, rawDt) => {
    if (localPlayerRuntime.indoor) return;
    const dt = Math.min(rawDt, 0.05);
    acc.current += dt;
    const playerX = localPlayerRuntime.thirdPerson
      ? localPlayerRuntime.avatarX
      : camera.position.x;
    const playerZ = localPlayerRuntime.thirdPerson
      ? localPlayerRuntime.avatarZ
      : camera.position.z;
    while (acc.current >= 0.025) {
      stepGrabBikes(0.025, clock.elapsedTime, playerX, playerZ);
      acc.current -= 0.025;
    }

    // When player is riding behind the GrabBike driver, smoothly mount first-person camera on passenger seat!
    const active = getActiveGrabBike();
    if (active && isRidingGrabBike()) {
      const { x: px, z: pz } = camera.position;
      const cell = Math.round(px) + "," + Math.round(pz);
      if (lastCell.current !== cell) {
        lastCell.current = cell;
        onMove(px, pz);
      }
    }
  });

  return (
    <>
      {grabBikes.map((unit) => (
        <GrabBikeMesh key={unit.vehicleId} unit={unit} />
      ))}
    </>
  );
}
