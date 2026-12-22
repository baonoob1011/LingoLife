import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group } from "three";
import { Resident } from "./Residents";
import { people } from "./people";
import { fleet } from "./traffic";
export function Cycle({ index }: { index: number }) {
  const bike = useRef<Group>(null),
    front = useRef<Group>(null),
    rear = useRef<Group>(null);
  const car = fleet[index],
    heavy = car.kind === "motorcycle";
  useFrame(({ camera }) => {
    const g = bike.current!;
    g.position.set(car.x, 0, car.z);
    g.rotation.y = car.yaw;
    g.visible = g.position.distanceTo(camera.position) < 40;
    front.current!.rotation.set(0, car.turn, -car.travel / 0.32, "YXZ");
    rear.current!.rotation.z = -car.travel / 0.32;
  });
  return (
    <group ref={bike}>
      {[front, rear].map((ref, i) => (
        <group key={i} ref={ref} position={[i ? -0.63 : 0.63, 0.32, 0]}>
          <mesh>
            <torusGeometry args={[0.29, heavy ? 0.075 : 0.033, 8, 24]} />
            <meshStandardMaterial color="#202632" />
          </mesh>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} rotation-z={(k * Math.PI) / 4}>
              <boxGeometry args={[0.56, 0.018, 0.025]} />
              <meshStandardMaterial color="silver" />
            </mesh>
          ))}
        </group>
      ))}
      {[
        [0, 0.52, 0, 1.28],
        [0.5, 0.63, 0.39, 0.74],
        [-0.38, 0.55, -0.86, 0.69],
        [-0.19, 0.69, 0.34, 0.48],
      ].map(([x, y, a, w], i) => (
        <mesh key={i} position={[x, y, 0]} rotation-z={a}>
          <boxGeometry args={[0.065, w, 0.065]} />
          <meshStandardMaterial color="#168780" />
        </mesh>
      ))}
      <mesh
        position={[0, 0.58, 0]}
        scale={[0.63, heavy ? 0.27 : 0.08, heavy ? 0.24 : 0.13]}
      >
        <sphereGeometry args={[1, 12, 8]} />
        <meshStandardMaterial color={heavy ? "#c63624" : "#203345"} />
      </mesh>
      <mesh position={[0.39, 1, 0]}>
        <boxGeometry args={[0.04, 0.04, 0.56]} />
        <meshStandardMaterial color="#252627" />
      </mesh>
      <group position={[-0.21, 0.07, 0]} rotation-y={Math.PI / 2} scale={0.88}>
        <Resident p={people[index]} rider />
      </group>
    </group>
  );
}
