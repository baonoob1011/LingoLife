import { FleetDriver } from "./FleetDriver";
import { computeDoorOpenFactor, encounters } from "./driverEncounter";
import { grid } from "./city";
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
import { busStopRuntime } from "./busTransit";
import { VF3_BRAND, getVf3ColorVariant, isVf3PassengerCar } from "./vf3Brand";
import { grabBikes } from "./grabBike";
import { GrabBikes } from "./GrabBikes";
import { localPlayerRuntime } from "./multiplayerRuntime";
import { dayCycleRuntime } from "./dayCycle";
import { isDynamicObjectVisible } from "./spatial/VisibilityRegistry";
function Vehicle({ index }: { index: number }) {
  const car = fleet[index];
  const isTaxi = car.kind === "taxi";
  const isBus = car.kind === "bus";
  const isVf3 = isVf3PassengerCar(car.kind);
  const model = useLoader(
    GLTFLoader,
    isTaxi
      ? TAXI_BRAND.vehicleAsset
      : isBus
        ? BUS_BRAND.vehicleAsset
        : VF3_BRAND.vehicleAsset,
  );
  const rig = useMemo(() => {
    const scene = model.scene.clone(true);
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
          if (mat.map) mat.map.anisotropy = 4;
          if (mat.emissiveMap) mat.emissiveMap.anisotropy = 4;
        }
        if (isBus) {
          const busGlass = (mat: MeshStandardMaterial) => {
            if (!mat.name.startsWith("Glass")) return mat;
            let clear = materials.get(mat);
            if (!clear) {
              clear = mat.clone();
              clear.transparent = true;
              clear.opacity = 0.34;
              clear.depthWrite = false;
              materials.set(mat, clear);
            }
            return clear;
          };
          if (Array.isArray(o.material)) {
            o.material = o.material.map((mat) =>
              mat instanceof MeshStandardMaterial ? busGlass(mat) : mat,
            );
          } else if (o.material instanceof MeshStandardMaterial) {
            o.material = busGlass(o.material);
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
      }
    });
    const get = (key: string) => scene.getObjectByName(key)!;
    const taxiSign = get("Taxi_Sign");
    if (taxiSign) taxiSign.visible = isTaxi;
    for (const noShadowName of [
      "Cabin",
      "Steering_Wheel",
      "Headlights",
      "Brake_Lights",
      "Indicator_R",
      "Driver_Maya",
      "Door_FL",
      "Door_FR",
      "Door_RL",
      "Door_RR",
    ]) {
      const part = get(noShadowName);
      if (part) {
        part.traverse((child) => {
          if (child instanceof Mesh) child.castShadow = false;
        });
      }
    }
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
      driverDoor: get("Door_FL") ?? get("Door_RR"),
      steer: get("Steering_Wheel"),
      details: ["Steering_Wheel", "Cabin"].map(get).filter(Boolean),
      lod0Parts: [
        "Vehicle_Body",
        "Door_FL",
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
  }, [model, isTaxi, isBus, isVf3, car.kind]);
  useEffect(() => () => rig.materials.forEach((m) => m.dispose()), [rig]);
  useFrame(({ clock, camera }) => {
    if (localPlayerRuntime.indoor) return;
    const { scene, door, driverDoor, lamps, wheels, steer } = rig;
    scene.position.set(car.x, isBus || isTaxi ? 0 : -0.02, car.z);
    const distance = camera.position.distanceTo(scene.position);
    const maxDist = isVf3 ? VF3_BRAND.lodDistances.cullMax : 41;
    const playerX = localPlayerRuntime.thirdPerson
      ? localPlayerRuntime.avatarX
      : camera.position.x;
    const playerZ = localPlayerRuntime.thirdPerson
      ? localPlayerRuntime.avatarZ
      : camera.position.z;
    scene.visible =
      (index === 0 && cab.inside) ||
      (distance < maxDist &&
        isDynamicObjectVisible(
          car.x,
          1.0,
          car.z,
          isBus ? 4.2 : 2.6,
          playerX,
          playerZ,
        ));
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
    const turn = isTaxi && car.speed <= 0.3 ? 0 : car.turn;
    const wheelRadius = isBus ? 0.4 : isVf3 ? VF3_BRAND.wheelRadius : 0.34;
    const wheelTravel = car.travel - 2 * car.reverseTravel;
    wheels.forEach((wheel, i) =>
      wheel.rotation.set(
        0,
        i < 2 ? turn : 0,
        -wheelTravel / wheelRadius,
        "YXZ",
      ),
    );
    steer.rotation.x = turn * 2;
    const encounter = encounters[index];
    const doorOpenFactor = computeDoorOpenFactor(
      encounter?.phase,
      encounter?.elapsed ?? 0,
      car.kind,
    );
    const outwardSign = (doorObj: typeof driverDoor) =>
      doorObj && doorObj.position.z >= 0 ? 1 : -1;
    const maxEncounterAngle = 1.05 * doorOpenFactor;
    if (driverDoor && driverDoor !== door) {
      driverDoor.rotation.y = outwardSign(driverDoor) * maxEncounterAngle;
    }
    if (door) {
      const busDoorOpen =
        isBus && car.speed <= 0.15
          ? Math.max(0, Math.min(1, busStopRuntime.doorOpenProgress))
          : 0;
      door.rotation.y =
        doorOpenFactor > 0 && driverDoor === door
          ? outwardSign(door) * maxEncounterAngle
          : index === 0
            ? cab.door * 1.14
            : isBus
              ? busDoorOpen * 1.14
              : 0;
    }
    lamps[0].emissiveIntensity = car.brake ? 3 : 0.12;
    lamps[1].emissiveIntensity =
      (Math.abs(car.turn) > 0.05 ||
        (!index && cab.remaining < 7 && cab.target !== null)) &&
      Math.sin(clock.elapsedTime * 9) > 0
        ? 4
        : 0;
    lamps[2].emissiveIntensity = dayCycleRuntime.lightsOn ? 3.2 : 0.45;
  });
  return (
    <>
      <primitive object={rig.scene} dispose={null} />
      <FleetDriver
        index={index}
        seated={rig.scene.getObjectByName("Driver_Maya") ?? undefined}
        shirtColor={isTaxi ? "#009e99" : isBus ? "#1f4e79" : undefined}
        vehicleKind={car.kind}
      />
    </>
  );
}
const start = new Vector3();
const _passengerSeat = new Vector3();
const _passengerCurb = new Vector3();
const _passengerUp = new Vector3(0, 1, 0);
const _passengerTaxiPos = new Vector3();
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
  const seat = _passengerSeat
    .set(-0.66, 1.34, 0.29)
    .applyAxisAngle(_passengerUp, taxi.yaw)
    .add(_passengerTaxiPos.set(taxi.x, 0, taxi.z));
  const curb = _passengerCurb.set(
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
    if (localPlayerRuntime.indoor) return;
    const dt = Math.min(0.12, delta);
    const inside = cab.inside;
    if (!inside) {
      cab.x = localPlayerRuntime.thirdPerson
        ? localPlayerRuntime.avatarX
        : camera.position.x;
      cab.z = localPlayerRuntime.thirdPerson
        ? localPlayerRuntime.avatarZ
        : camera.position.z;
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
      {fleet.map((c, i) => (
        <Vehicle key={c.kind + ":" + i} index={i} />
      ))}
      <GrabBikes onMove={onMove} />
      <Signals />
    </>
  );
}
