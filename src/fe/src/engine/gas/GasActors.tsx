import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, Vector3, type Group } from "three";
import { people, type Person } from "../people";
import { Resident, type ResidentPose } from "../Residents";
import { usePortal } from "../Portals";
import { npcToPerson } from "../npcPerson";
import { useDeliveryStore } from "../carriedState";
import { SAM_WAYPOINTS } from "./layout";
import {
  gasAnimRef,
  playCylinderClank,
  playMotorbikeRev,
  playReceiptBeep,
  useGasSim,
} from "./state";
import { GasCylinderMesh, HandTruckMesh } from "./GasProps";

function moveToward(
  actor: { x: number; z: number; yaw: number; phase: number; moving: boolean },
  tx: number,
  tz: number,
  speed: number,
  dt: number,
) {
  const dx = tx - actor.x;
  const dz = tz - actor.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.08) {
    actor.x = tx;
    actor.z = tz;
    actor.moving = false;
    return true;
  }
  const step = Math.min(dist, speed * dt);
  actor.x += (dx / dist) * step;
  actor.z += (dz / dist) * step;
  actor.moving = true;
  actor.phase += dt * (speed < 1.0 ? 5.2 : 7.0);
  const desiredYaw = Math.atan2(dx, dz);
  const diff = Math.atan2(
    Math.sin(desiredYaw - actor.yaw),
    Math.cos(desiredYaw - actor.yaw),
  );
  actor.yaw = MathUtils.damp(actor.yaw, actor.yaw + diff, 10, dt);
  return false;
}

function facePoint(
  actor: { x: number; z: number; yaw: number },
  tx: number,
  tz: number,
  dt: number,
) {
  const desiredYaw = Math.atan2(tx - actor.x, tz - actor.z);
  const diff = Math.atan2(
    Math.sin(desiredYaw - actor.yaw),
    Math.cos(desiredYaw - actor.yaw),
  );
  actor.yaw = MathUtils.damp(actor.yaw, actor.yaw + diff, 9, dt);
}

/**
 * Renders the 2 coordinated Gas Shop NPCs:
 * 1) Alex Miller — Counter Clerk & Dispatcher (behind counter)
 * 2) Bá Dơ — Delivery Rider & Warehouse Tech (6-stage motorbike loading state machine)
 */
export function GasActors() {
  const talking = usePortal((s) => s.talking);
  const greeting = usePortal((s) => s.greeting);
  const riderPhase = useGasSim((s) => s.riderPhase);
  const riderCarrying = useGasSim((s) => s.riderCarrying);
  const riderCylinderSize = useGasSim((s) => s.riderCylinderSize);
  const samMountedOnBike = riderPhase === "DEPART_DELIVERY";
  const npcs = usePortal((s) => s.visit?.npcs ?? []);
  const alexNpc = npcs.find(
    (npc) => npc.npcCode === "GAS_STATION_ALEX_MILLER_01",
  );
  const samNpc = npcs.find((npc) => npc.npcCode === "GAS_STATION_BA_DO_01");

  const alex = useMemo<Person>(
    () => (alexNpc ? npcToPerson(alexNpc, 1) : { ...people[1], id: -1 }),
    [alexNpc],
  );

  const sam = useMemo<Person>(
    () => (samNpc ? npcToPerson(samNpc, 2) : { ...people[2], id: -1 }),
    [samNpc],
  );

  const carriedRef = useRef<Group>(null);
  const handMid = useRef(new Vector3());
  const stageTimer = useRef(0);
  const carryStep = useRef<0 | 1>(0);
  const returnStep = useRef<0 | 1>(0);
  const bikeRolled = useRef(false);

  const alexPose = useRef<ResidentPose>({
    carry: "pos",
    shirtColor: "#1b4475",
  });

  const samPose = useRef<ResidentPose>({
    carry: "none",
    shirtColor: "#c85b1c",
    onHandsUpdated: (left, right, yaw) => {
      const g = carriedRef.current;
      if (!g) return;
      handMid.current.addVectors(left, right).multiplyScalar(0.5);
      const is45 = useGasSim.getState().riderCylinderSize === "45kg";
      if (is45) {
        g.position.set(
          handMid.current.x + Math.sin(yaw) * 0.24,
          0.02,
          handMid.current.z + Math.cos(yaw) * 0.24,
        );
        g.rotation.set(0, yaw, 0);
      } else {
        g.position.set(
          handMid.current.x + Math.sin(yaw) * 0.14,
          Math.max(0.42, handMid.current.y - 0.34),
          handMid.current.z + Math.cos(yaw) * 0.14,
        );
        g.rotation.set(0, yaw, 0);
      }
    },
  });

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    // Alex smoothly faces the player / counter
    alexPose.current.carry = talking || greeting ? "none" : "pos";
    facePoint(alex, camera.position.x, camera.position.z, dt);

    const sim = useGasSim.getState();
    const phase = sim.riderPhase;

    if (phase === "IDLE") {
      samPose.current.carry = "none";
      stageTimer.current = 0;
      carryStep.current = 0;
      bikeRolled.current = false;
      // Route via aislePass first when returning from the motorbike bay to avoid grazing the digital scale
      const target =
        returnStep.current === 0 && sam.z > -4.6
          ? SAM_WAYPOINTS.aislePass
          : SAM_WAYPOINTS.idle;
      const reached = moveToward(sam, target[0], target[1], 1.25, dt);
      if (reached) {
        if (target === SAM_WAYPOINTS.aislePass) {
          returnStep.current = 1;
        } else {
          returnStep.current = 0;
          facePoint(sam, 0, -5.5, dt);
        }
      }
      return;
    }

    if (phase === "WALK_TO_STORAGE") {
      samPose.current.carry = "none";
      bikeRolled.current = false;
      returnStep.current = 0;
      const arrived = moveToward(
        sam,
        SAM_WAYPOINTS.storagePick[0],
        SAM_WAYPOINTS.storagePick[1],
        1.45,
        dt,
      );
      if (arrived) {
        stageTimer.current = 0;
        sim.setRiderPhase("PICK_UP_CYLINDER");
        sim.emitCaption(
          "Bá Dơ · Delivery Rider",
          `Lifting the sealed ${sim.riderCylinderSize} gas cylinder from FULL storage…`,
          `Bá Dơ đang nhấc bình gas ${sim.riderCylinderSize} nguyên tem từ khu kho bình đầy…`,
        );
        sim.setNotice(
          `💪 Bá Dơ is lifting the ${sim.riderCylinderSize} cylinder from storage…`,
        );
      }
      return;
    }

    if (phase === "PICK_UP_CYLINDER") {
      facePoint(sam, 3.6, -8.4, dt);
      samPose.current.carry = "tray";
      stageTimer.current += dt;
      if (stageTimer.current >= 0.9) {
        playCylinderClank();
        stageTimer.current = 0;
        sim.setRiderState({
          riderCarrying: true,
          riderPhase: "WEIGH_AT_SCALE",
        });
        sim.emitCaption(
          "Bá Dơ · Delivery Rider",
          "Bringing it over to the digital scale to verify the seal and weight.",
          "Mang qua cân điện tử để kiểm tra tem niêm phong và trọng lượng.",
        );
        sim.setNotice(
          "⚖️ Bá Dơ is checking seal & weight on the digital scale…",
        );
      }
      return;
    }

    if (phase === "WEIGH_AT_SCALE") {
      samPose.current.carry = "tray";
      const atScale = moveToward(
        sam,
        SAM_WAYPOINTS.scaleCheck[0],
        SAM_WAYPOINTS.scaleCheck[1],
        0.95,
        dt,
      );
      if (atScale) {
        facePoint(sam, 2.38, -5.8, dt);
        if (stageTimer.current === 0) {
          const kg = sim.riderCylinderSize === "45kg" ? 82.0 : 26.5;
          sim.setRiderState({ scaleDisplayKg: kg });
          playReceiptBeep();
          sim.emitCaption(
            "Bá Dơ · Delivery Rider",
            `Weight checked: ${kg.toFixed(1)} kg — safety seal intact! Taking it to the motorbike.`,
            `Đã cân kiểm tra: ${kg.toFixed(1)} kg — tem niêm phong nguyên vẹn! Giờ rinh ra xe máy.`,
          );
          sim.setNotice(
            `🏍️ Carrying ${sim.riderCylinderSize} cylinder out to the delivery motorbike…`,
          );
        }
        stageTimer.current += dt;
        if (stageTimer.current >= 1.25) {
          stageTimer.current = 0;
          carryStep.current = 0;
          sim.setRiderPhase("CARRY_TO_MOTORBIKE");
        }
      }
      return;
    }

    if (phase === "CARRY_TO_MOTORBIKE") {
      samPose.current.carry = "tray";
      const target =
        carryStep.current === 0
          ? SAM_WAYPOINTS.aislePass
          : SAM_WAYPOINTS.bikeLoad;
      const reached = moveToward(sam, target[0], target[1], 0.92, dt);
      if (reached) {
        if (carryStep.current === 0) {
          carryStep.current = 1;
        } else {
          stageTimer.current = 0;
          sim.setRiderPhase("LOAD_AND_SECURE");
          sim.emitCaption(
            "Bá Dơ · Delivery Rider",
            "Loading the cylinder onto the rear cargo rack and strapping it down tightly!",
            "Đang đặt bình lên giá chở hàng sau yên xe máy và buộc dây chằng thật chặt!",
          );
          sim.setNotice(
            "🪢 Strapping the gas cylinder onto the motorbike rack…",
          );
        }
      }
      return;
    }

    if (phase === "LOAD_AND_SECURE") {
      facePoint(
        sam,
        SAM_WAYPOINTS.bayCenter[0],
        SAM_WAYPOINTS.bayCenter[1],
        dt,
      );
      stageTimer.current += dt;
      if (stageTimer.current >= 0.65 && !sim.bikeHasCylinder) {
        playCylinderClank();
        sim.setRiderState({
          riderCarrying: false,
          bikeHasCylinder: true,
        });
        samPose.current.carry = "brew";
      }
      if (stageTimer.current >= 1.55 && !sim.bikeStrapped) {
        const dest =
          useDeliveryStore.getState().active?.targetLocation ?? "your address";
        sim.setRiderState({ bikeStrapped: true });
        useDeliveryStore.getState().setDeliveryStatus("LOADED_ON_BIKE");
        playMotorbikeRev();
        sim.emitCaption(
          "Bá Dơ · Delivery Rider",
          `All secured on the motorbike! Heading to ${dest} — step outside to see it ready on Main Street!`,
          `Đã chằng chắc chắn lên xe máy! Chuẩn bị giao tới ${dest} — bạn bước ra cửa sẽ thấy ngay xe máy chở bình gas!`,
        );
        sim.setNotice(
          `✅ Cylinder secured on motorbike for ${dest}! Exit [E] to see it outside on Main Street.`,
        );
        stageTimer.current = 0;
        sim.setRiderPhase("DEPART_DELIVERY");
      }
      return;
    }

    if (phase === "DEPART_DELIVERY") {
      samPose.current.carry = "none";
      stageTimer.current += dt;
      if (!bikeRolled.current) {
        gasAnimRef.bikeDepartOffset = Math.min(
          0.45,
          gasAnimRef.bikeDepartOffset + dt * 0.45,
        );
        if (gasAnimRef.bikeDepartOffset >= 0.45) bikeRolled.current = true;
      }
      if (stageTimer.current >= 2.2) {
        returnStep.current = 0;
        sim.setRiderPhase("IDLE");
      }
    }
  });

  return (
    <>
      {alexNpc && (
        <Resident
          p={alex}
          modelKey={alexNpc.modelKey}
          pose={alexPose.current}
        />
      )}
      {samNpc && !samMountedOnBike && (
        <Resident p={sam} modelKey={samNpc.modelKey} pose={samPose.current} />
      )}
      <group ref={carriedRef} visible={riderCarrying && !samMountedOnBike}>
        {riderCylinderSize === "45kg" ? (
          <HandTruckMesh withCylinder />
        ) : (
          <GasCylinderMesh size="12kg" variant="blue" sealed castShadow />
        )}
      </group>
    </>
  );
}
