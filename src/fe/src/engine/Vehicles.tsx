import { vehicleModel } from "./vehicleModel";
import { grid } from "./city";
import { Cycle } from "./Cycle";
import { useEffect, useMemo, useRef } from "react";
import { useLoader, useFrame } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Mesh, MeshStandardMaterial, Vector3, Camera, MathUtils } from "three";
import { Signals } from "./TrafficLights";
import { fleet, taxi, step } from "./traffic";
import { cab } from "./ride";
import { motor, sound } from "./sound";
import { TAXI_BRAND } from "./taxiBrand";
import { BUS_BRAND } from "./busBrand";
import { VF3_BRAND, getVf3ColorVariant, isVf3PassengerCar } from "./vf3Brand";
import { grabBikes } from "./grabBike";
import { GrabBikes } from "./GrabBikes";
function Vehicle({ index }: { index: number }) {
  const car = fleet[index];
  const isTaxi = car.kind === "taxi";
  const isBus = car.kind === "bus";
  const isVf3 = isVf3PassengerCar(car.kind);
  const isCustom = isTaxi || isBus || isVf3;
  const model = useLoader(
    GLTFLoader,
    isTaxi
      ? TAXI_BRAND.vehicleAsset
      : isBus
        ? BUS_BRAND.vehicleAsset
        : isVf3
          ? VF3_BRAND.vehicleAsset
          : "/assets/3d/vehicles/taxi.glb",
  );
  const rig = useMemo(() => {
    const scene = isCustom
      ? model.scene.clone(true)
      : vehicleModel(model.scene).clone(true);
    const materials = new Map<MeshStandardMaterial, MeshStandardMaterial>();
    scene.traverse((o) => {
      if (o instanceof Mesh) {
        o.castShadow = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const mat of mats) {
          if (!(mat instanceof MeshStandardMaterial)) continue;
          if (mat.name.startsWith("Glass")) {
            mat.depthWrite = false;
            o.castShadow = false;
          }
          if (isCustom) {
            if (mat.map) mat.map.anisotropy = 8;
            if (mat.emissiveMap) mat.emissiveMap.anisotropy = 8;
          }
        }
        if (isVf3) {
          const variant = getVf3ColorVariant(car.kind);
          const swapMat = (m: MeshStandardMaterial) => {
            if (
              m.name.startsWith("VF3_BodyPaint") ||
              m.name.startsWith("VF3_RoofPaint")
            ) {
              if (!materials.has(m)) {
                const clone = m.clone();
                clone.color.set(
                  m.name.startsWith("VF3_RoofPaint")
                    ? variant.roof
                    : variant.body,
                );
                materials.set(m, clone);
              }
              return materials.get(m)!;
            }
            return m;
          };
          if (Array.isArray(o.material)) {
            o.material = o.material.map((m) =>
              m instanceof MeshStandardMaterial ? swapMat(m) : m,
            );
          } else if (o.material instanceof MeshStandardMaterial) {
            o.material = swapMat(o.material);
          }
        }
        if (!isCustom && o.material instanceof MeshStandardMaterial) {
          const m = o.material;
          if (m.name.startsWith("TaxiPaint")) {
            if (!materials.has(m)) {
              const paint = m.clone();
              paint.color.set(
                [
                  "gold",
                  "#c44b40",
                  "#f2ebe1",
                  "#268b84",
                  "#ffaf24",
                  "#457493",
                  "#ae7f98",
                  "#e6b5a2",
                  "#952b32",
                  "#468a70",
                  "#8fb6c4",
                  "#df9650",
                ][index],
              );
              materials.set(m, paint);
            }
            o.material = materials.get(m)!;
          }
        }
      }
    });
    const get = (key: string) => scene.getObjectByName(key)!;
    const taxiSign = get("Taxi_Sign");
    if (taxiSign) taxiSign.visible = isTaxi;
    const wheels = ["FL", "FR", "RL", "RR"].map((n) => get("Wheel_" + n));
    const lamps = ["Brake_Lights", "Indicator_R", "Headlights"].map((key) => {
      const obj = get(key);
      let firstMat: MeshStandardMaterial | null = null;
      obj.traverse((child) => {
        if (
          child instanceof Mesh &&
          child.material instanceof MeshStandardMaterial
        ) {
          const m = child.material.clone();
          child.material = m;
          materials.set(m, m);
          m.emissive.copy(m.color);
          if (!firstMat) firstMat = m;
        }
      });
      return firstMat!;
    });
    return {
      scene,
      wheels,
      lamps,
      door: get("Door_RR"),
      steer: get("Steering_Wheel"),
      details: ["Steering_Wheel", "Cabin"].map(get).filter(Boolean),
      lod0Parts: [
        "Vehicle_Body",
        "Wheel_FL",
        "Wheel_FR",
        "Wheel_RL",
        "Wheel_RR",
        "Headlights",
        "Brake_Lights",
        "Indicator_R",
      ]
        .map(get)
        .filter(Boolean),
      lod2Mesh: get("VF3_LOD2"),
      materials,
    };
  }, [model, index, isTaxi, isVf3, isCustom, car.kind]);
  useEffect(() => () => rig.materials.forEach((m) => m.dispose()), [rig]);
  useFrame(({ clock, camera }) => {
    const { scene, door, lamps, wheels, steer } = rig;
    scene.position.set(car.x, isBus ? 0 : -0.02, car.z);
    const distance = camera.position.distanceTo(scene.position);
    const maxDist = isVf3 ? VF3_BRAND.lodDistances.cullMax : 41;
    scene.visible = distance < maxDist;
    if (!scene.visible) return;
    if (isVf3 && rig.lod2Mesh) {
      const useLod2 = distance >= VF3_BRAND.lodDistances.lod1Max;
      rig.lod2Mesh.visible = useLod2;
      for (const part of rig.lod0Parts) part.visible = !useLod2;
      for (const piece of rig.details)
        piece.visible = !useLod2 && distance < VF3_BRAND.lodDistances.lod0Max;
    } else {
      for (const piece of rig.details)
        piece.visible = distance < (isBus ? 18 : 12);
    }
    scene.rotation.y = car.yaw;
    const turn = index
      ? car.turn
      : Math.abs(Math.sin(car.yaw)) > 0.03
        ? 0.49
        : index === 0 &&
            cab.remaining < 6 &&
            cab.target !== null &&
            car.speed > 0.3
          ? -0.13
          : 0;
    const wheelRadius = isBus ? 0.4 : isVf3 ? VF3_BRAND.wheelRadius : 0.34;
    wheels.forEach((wheel, i) =>
      wheel.rotation.set(0, i < 2 ? turn : 0, -car.travel / wheelRadius, "YXZ"),
    );
    steer.rotation.x = turn * 2;
    door.rotation.y =
      index === 0
        ? cab.door * 1.14
        : index === 4 && car.dwell > 0
          ? Math.min(1, car.dwell * 3, (4 - car.dwell) * 3)
          : 0;
    lamps[0].emissiveIntensity = car.brake ? 3 : 0.12;
    lamps[1].emissiveIntensity =
      (Math.abs(car.turn) > 0.05 ||
        (!index && cab.remaining < 7 && cab.target !== null)) &&
      Math.sin(clock.elapsedTime * 9) > 0
        ? 4
        : 0;
    lamps[2].emissiveIntensity = 0.55;
  });
  return (
    <primitive object={rig.scene} dispose={null}>
      {(index === 6 || index === 7) && (
        <group>
          <mesh position={[0, 1.88, 0]}>
            <boxGeometry args={[0.34, 0.18, 1.15]} />
            <meshBasicMaterial color={index === 6 ? "#1364ff" : "#ff2838"} />
          </mesh>
          {index === 7 && (
            <mesh position={[-0.84, 1.44, 0]}>
              <boxGeometry args={[2.31, 1.68, 1.83]} />
              <meshStandardMaterial color="#fff8ee" />
            </mesh>
          )}
        </group>
      )}
      {index === 2 && (
        <mesh position={[-1.02, 1.46, 0]}>
          <boxGeometry args={[1.96, 1.24, 1.81]} />
          <meshStandardMaterial color="#ece5ca" />
        </mesh>
      )}
      {index === 5 && (
        <group>
          <mesh position={[-0.99, 1.59, 0]}>
            <boxGeometry args={[2.15, 1.72, 1.87]} />
            <meshStandardMaterial color="#b7c8c9" />
          </mesh>
          {[-1.9, -1.3, -0.7, -0.1].map((x) => (
            <mesh key={x} position={[x, 1.59, 0]}>
              <boxGeometry args={[0.058, 1.73, 1.9]} />
              <meshStandardMaterial color="#718994" />
            </mesh>
          ))}
        </group>
      )}
      {index === 3 && (
        <mesh position={[-0.15, 1.77, 0]}>
          <boxGeometry args={[2.26, 0.22, 1.55]} />
          <meshStandardMaterial color="#253a43" />
        </mesh>
      )}
    </primitive>
  );
}
const start = new Vector3();
let yaw = 0;
const ease = (x: number) => MathUtils.smoothstep(x, 0, 1);
function passenger(camera: Camera, dt: number) {
  const board = cab.phase === "BOARDING",
    exit = cab.phase === "EXITING";
  if (cab.anim === 0 && board) {
    start.copy(camera.position);
    yaw = camera.rotation.y;
    sound();
  }
  cab.anim += dt;
  const t = cab.anim;
  if (board || exit) cab.door = ease(t / 0.6) - ease((t - 1.9) / 0.6);
  const seat = new Vector3(-0.66, 1.34, 0.29)
    .applyAxisAngle(new Vector3(0, 1, 0), taxi.yaw)
    .add(new Vector3(taxi.x, 0, taxi.z));
  const curb = new Vector3(
    taxi.x - 0.6 * Math.cos(taxi.yaw),
    1.62,
    taxi.z + 1.85 * Math.cos(taxi.yaw),
  );
  const a = board
    ? ease((t - 0.6) / 1.3)
    : exit
      ? 1 - ease((t - 0.6) / 1.3)
      : 1;
  const streetYaw = Math.cos(taxi.yaw) < 0 ? 0 : Math.PI;
  const seatYaw = taxi.yaw - Math.PI / 2 + cab.look;
  const from = board ? yaw : streetYaw;
  camera.position.copy(board ? start : curb).lerp(seat, a);
  camera.position.y +=
    0.045 * Math.sin(a * Math.PI * 4) - 0.16 * Math.sin(a * Math.PI);
  camera.rotation.set(
    cab.pitch * a,
    from + Math.atan2(Math.sin(seatYaw - from), Math.cos(seatYaw - from)) * a,
    0,
    "YXZ",
  );
  cab.x = camera.position.x;
  cab.z = camera.position.z;
}
export function Traffic({
  event,
  onMove,
}: {
  event: (s: string) => void;
  onMove: (x: number, z: number) => void;
}) {
  const last = useRef("");
  const accumulator = useRef(0);
  useEffect(() => {
    function drag(e: PointerEvent) {
      if (!cab.inside || !e.buttons || !(e.target instanceof HTMLCanvasElement))
        return;
      cab.look = MathUtils.clamp(cab.look - e.movementX * 0.006, -2, 2);
      cab.pitch = MathUtils.clamp(cab.pitch - e.movementY * 0.005, -0.8, 0.65);
    }
    window.addEventListener("pointermove", drag);
    return () => window.removeEventListener("pointermove", drag);
  }, []);
  useFrame(({ camera, clock }, delta) => {
    const dt = Math.min(0.12, delta);
    const inside = cab.inside;
    if (!inside) {
      cab.x = camera.position.x;
      cab.z = camera.position.z;
      if (cab.phase === "PICKING_UP" && cab.anim < 1.35) {
        const facing =
          cab.z - Math.round(cab.z / grid.depth) * grid.depth < 0 ? Math.PI : 0;
        const deltaYaw = facing - camera.rotation.y;
        camera.rotation.y +=
          Math.atan2(Math.sin(deltaYaw), Math.cos(deltaYaw)) *
          (1 - Math.exp(-5 * dt));
        cab.anim += dt;
      }
    }
    accumulator.current += dt;
    for (; accumulator.current >= 0.025; accumulator.current -= 0.025)
      step(
        0.025,
        clock.elapsedTime,
        cab.x,
        cab.z,
        inside,
        cab.target,
        grabBikes,
      );
    motor(taxi.speed, inside || Math.hypot(cab.x - taxi.x, cab.z - taxi.z) < 6);
    if (inside) {
      passenger(camera, dt);
      const cell = Math.round(cab.x) + "," + Math.round(cab.z);
      if (last.current !== cell) {
        last.current = cell;
        onMove(cab.x, cab.z);
      }
    }
    if (
      cab.phase === "PICKING_UP" ||
      cab.phase === "DRIVING" ||
      cab.phase === "BLOCKED"
    ) {
      if (taxi.speed < 0.01) cab.stalled += dt;
      else if (cab.phase === "BLOCKED")
        cab.move(inside ? "DRIVING" : "PICKING_UP");
      else cab.stalled = 0;
      if (cab.remaining < 0.01) {
        if (cab.phase === "PICKING_UP") {
          cab.move("WAITING_FOR_PASSENGER");
          sound(true);
          event("GREET");
        } else if (cab.phase === "DRIVING") {
          cab.move("ARRIVED");
          event("ARRIVE");
        }
      } else if (cab.phase !== "BLOCKED" && cab.stalled > 4)
        cab.move("BLOCKED");
    }
    if (cab.anim >= 2.5 && cab.phase === "BOARDING") {
      cab.move("WAITING_FOR_DESTINATION");
      sound();
      event("BOARD");
    }
    if (cab.anim >= 2.5 && cab.phase === "EXITING") {
      cab.move("AVAILABLE");
      sound();
      event("EXIT");
    }
  });
  return (
    <>
      {fleet.map((c, i) =>
        i === 8 || i === 9 ? (
          <Cycle key={c.kind} index={i} />
        ) : (
          <Vehicle key={i} index={i} />
        ),
      )}
      <GrabBikes onMove={onMove} />
      <Signals />
    </>
  );
}
