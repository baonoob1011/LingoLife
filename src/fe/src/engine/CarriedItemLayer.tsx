import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Euler, Vector3, type Group } from "three";
import { useInventoryStore } from "./carriedState";
import {
  GasHoseProp,
  MiniGasCanisterMesh,
  RegulatorProp,
} from "./gas/GasProps";

const handOffset = new Vector3();
const forward = new Vector3();
const right = new Vector3();
const up = new Vector3();
const handEuler = new Euler();

/**
 * Global Cross-Scene First-Person Carried Item Layer (FR-SYS-11).
 * Mounted at Canvas root so items carried out of a shop remain visible outdoors.
 */
export function CarriedItemLayer() {
  const carried = useInventoryStore((s) => s.carried);
  const groupRef = useRef<Group>(null);

  useFrame(({ camera, clock }) => {
    const g = groupRef.current;
    if (!g || !carried) return;
    camera.getWorldDirection(forward);
    right.crossVectors(forward, camera.up).normalize();
    up.crossVectors(right, forward).normalize();

    const bob = Math.sin(clock.elapsedTime * 2.4) * 0.008;
    handOffset
      .copy(camera.position)
      .addScaledVector(forward, 0.44)
      .addScaledVector(right, 0.24)
      .addScaledVector(up, -0.22 + bob);

    g.position.copy(handOffset);
    handEuler.setFromQuaternion(camera.quaternion, "YXZ");
    g.rotation.set(handEuler.x * 0.4, handEuler.y + 0.32, 0.08);
  });

  if (!carried) return null;

  return (
    <group ref={groupRef}>
      {carried.propType === "gas-mini" && (
        <MiniGasCanisterMesh position={[0, -0.06, 0]} scale={0.95} />
      )}
      {carried.propType === "gas-regulator" && (
        <RegulatorProp
          position={[0, 0, 0]}
          rotation={[0.45, 0.4, 0]}
          scale={1.35}
        />
      )}
      {carried.propType === "gas-hose" && (
        <GasHoseProp
          position={[0, -0.02, 0]}
          rotation={[0.7, 0.2, 0]}
          scale={0.9}
        />
      )}
    </group>
  );
}
