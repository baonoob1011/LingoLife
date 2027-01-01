import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, Vector3, type Group } from "three";
import {
  emitLiveCaption,
  NPC_CUSTOMERS,
  showCafeNotice,
  simActors,
  useCafeSim,
  type CustomerPhase,
  type ServerPhase,
  type TableOrderFood,
} from "./cafeSimulation";
import type {
  CafeCatalogData,
  CafeCatalogDialogueScript,
  CafeDialogueScriptStage,
} from "../contracts/cafeCatalog";
import { CAFE_SEATS, type CafeSeat } from "./cafeObjects";
import { conversation, people, type Person } from "./people";
import { Resident, type ResidentPose } from "./Residents";
import type { NpcDto } from "../contracts/npc";
import { npcToPerson } from "./npcPerson";
import { ModelClone } from "./RealCafeAssets";
import { doorChime } from "./sound";
import { usePortal } from "./Portals";

const DOOR_POS: [number, number] = [0.35, -0.78];
const ORDER_POS: [number, number] = [1.55, -6.55];
const PICKUP_WAIT_POS: [number, number] = [-0.22, -6.68];
const PICKUP_GRAB_POS: [number, number] = [-0.08, -6.92];
const AISLE_MID: [number, number] = [1.85, -3.65];
const SEAT_APPROACH: [number, number] = [3.52, -3.45];
const SEAT_CHAIR: [number, number] = [3.52, -2.27]; // renders at z = -2.80 when sitting
const TABLE_CUP_POS: [number, number, number] = [3.52, 0.802, -2.18];
const CUSTOMER_PICKUP_CUP: [number, number, number] = [-0.14, 1.045, -7.64];
const PLAYER_PICKUP_CUP: [number, number, number] = [0.22, 1.045, -7.64];

type CafeCustomerOrder = {
  customer: string;
  drinkColor: string;
  isIced: boolean;
  orderRequest: CafeCatalogDialogueScript | null;
  orderConfirmation: CafeCatalogDialogueScript | null;
  pickupCallout: CafeCatalogDialogueScript | null;
  customerThanks: CafeCatalogDialogueScript | null;
};

function dialogueScript(
  catalog: CafeCatalogData | null,
  stage: CafeDialogueScriptStage,
  values: Record<string, string> = {},
): CafeCatalogDialogueScript | null {
  const script = catalog?.dialogueScripts.find(
    (entry) => entry.stage === stage,
  );
  if (!script) return null;
  const placeholders = script.content.match(/\{\w+\}/g) ?? [];
  if (
    placeholders.some((placeholder) => {
      const key = placeholder.slice(1, -1);
      return !values[key]?.trim();
    })
  ) {
    return null;
  }
  return {
    ...script,
    content: script.content.replace(
      /\{(\w+)\}/g,
      (_match, key: string) => values[key] ?? "",
    ),
  };
}

function emitCafeDialogue(
  speaker: string,
  script: CafeCatalogDialogueScript | null,
  gender: "male" | "female",
  sourcePos: [number, number],
) {
  if (!script?.content.trim()) return;
  const isVietnamese = script.language.toLowerCase().startsWith("vi");
  emitLiveCaption(
    speaker,
    isVietnamese ? "" : script.content,
    isVietnamese ? script.content : "",
    gender,
    sourcePos,
  );
}

function createNpcOrders(catalog: CafeCatalogData | null): CafeCustomerOrder[] {
  const menuItems =
    catalog?.items.filter(
      (item) => item.available && item.categoryCode !== "BAKERY",
    ) ?? [];
  return NPC_CUSTOMERS.map((customer, index) => {
    const item = menuItems[index % Math.max(menuItems.length, 1)];
    const name = item?.name;
    const hasMenuItem = Boolean(name);
    const drinkColor =
      item?.categoryCode === "TEA"
        ? "#c6a346"
        : item?.categoryCode === "COLD_DRINKS"
          ? "#bc8f65"
          : "#5b3522";
    return {
      customer,
      drinkColor,
      isIced: item?.categoryCode === "COLD_DRINKS",
      orderRequest: dialogueScript(catalog, "DIALOGUE_SCRIPT_ORDER_REQUEST", {
        item: name ?? "",
      }),
      orderConfirmation: hasMenuItem
        ? dialogueScript(catalog, "DIALOGUE_SCRIPT_ORDER_CONFIRMATION")
        : null,
      pickupCallout: dialogueScript(catalog, "DIALOGUE_SCRIPT_PICKUP_CALLOUT", {
        item: name ?? "",
        customer,
      }),
      customerThanks: hasMenuItem
        ? dialogueScript(catalog, "DIALOGUE_SCRIPT_CUSTOMER_THANKS")
        : null,
    };
  });
}

const MAYA_STAND: [number, number] = [2.25, -6.35];
const MAYA_BAR_PASS: [number, number] = [0.85, -6.88];
const MAYA_PATROL: [number, number][] = [
  [2.25, -6.35],
  [1.95, -4.55],
  [-1.75, -4.55],
  [-1.65, -6.25],
];

function seatApproachRoute(seat: CafeSeat): [number, number][] {
  if (seat.id === "lounge-sofa") {
    return [[0.0, -6.2], [-1.6, -3.85], seat.servePos];
  }
  if (seat.id === "window-table-left") {
    return [[0.0, -5.8], [-1.55, -2.05], seat.servePos];
  }
  return [[2.55, -6.45], seat.servePos];
}

function routeToBarFrom(x: number, z: number): [number, number][] {
  if (x < -2.1) {
    return [[Math.min(-1.55, x + 1.9), z], [-1.1, -6.2], MAYA_BAR_PASS];
  }
  if (x > 2.2) {
    return [[2.5, -6.4], MAYA_BAR_PASS];
  }
  return [MAYA_BAR_PASS];
}

function moveToward(
  actor: { x: number; z: number; yaw: number },
  tx: number,
  tz: number,
  speed: number,
  dt: number,
) {
  const dx = tx - actor.x;
  const dz = tz - actor.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.06) {
    actor.x = tx;
    actor.z = tz;
    return true;
  }
  const step = Math.min(dist, speed * dt);
  actor.x += (dx / dist) * step;
  actor.z += (dz / dist) * step;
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

function TakeawayCupMesh({
  hasStraw = false,
  fillRatio = 1,
  drinkColor = "#6e4226",
  isIced = false,
}: {
  hasStraw?: boolean;
  fillRatio?: number;
  drinkColor?: string;
  isIced?: boolean;
}) {
  return (
    <group>
      {isIced ? (
        <>
          {/* Liquid fill rendered first, opaque inside clear tumbler */}
          {fillRatio > 0 && (
            <mesh position={[0, 0.012 + (0.28 + fillRatio * 0.62) * 0.072, 0]}>
              <cylinderGeometry
                args={[
                  0.036 + fillRatio * 0.007,
                  0.033,
                  (0.28 + fillRatio * 0.62) * 0.144,
                  14,
                ]}
              />
              <meshStandardMaterial color={drinkColor} roughness={0.28} />
            </mesh>
          )}
          {/* Subtle ice-foam top ring */}
          {fillRatio > 0 && (
            <mesh position={[0, 0.014 + (0.28 + fillRatio * 0.62) * 0.144, 0]}>
              <cylinderGeometry args={[0.041, 0.041, 0.012, 14]} />
              <meshStandardMaterial color="#f5f1e6" roughness={0.35} />
            </mesh>
          )}
          {/* Clear iced-coffee tumbler (depthWrite=false for crisp transparency) */}
          <mesh position={[0, 0.085, 0]} renderOrder={2}>
            <cylinderGeometry args={[0.047, 0.036, 0.17, 16]} />
            <meshStandardMaterial
              color="#f2f7fa"
              transparent
              opacity={0.32}
              depthWrite={false}
              roughness={0.12}
            />
          </mesh>
          <mesh position={[0, 0.082, 0.047]} renderOrder={3}>
            <circleGeometry args={[0.017, 16]} />
            <meshStandardMaterial color="#006241" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.172, 0]} renderOrder={2}>
            <cylinderGeometry args={[0.048, 0.049, 0.016, 16]} />
            <meshStandardMaterial
              color="#eef5f8"
              transparent
              opacity={0.5}
              depthWrite={false}
              roughness={0.15}
            />
          </mesh>
          <mesh position={[0.012, 0.215, 0]} rotation={[0, 0, -0.14]}>
            <cylinderGeometry args={[0.005, 0.005, 0.13, 8]} />
            <meshStandardMaterial color="#00704a" roughness={0.3} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, 0.085, 0]}>
            <cylinderGeometry args={[0.046, 0.035, 0.17, 16]} />
            <meshStandardMaterial color="#fbf6ee" roughness={0.35} />
          </mesh>
          {/* Kraft protective sleeve with a neutral green medallion */}
          <mesh position={[0, 0.082, 0]}>
            <cylinderGeometry args={[0.044, 0.039, 0.068, 16]} />
            <meshStandardMaterial color="#b27848" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.082, 0.043]}>
            <circleGeometry args={[0.018, 16]} />
            <meshStandardMaterial color="#006241" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.082, -0.043]} rotation={[0, Math.PI, 0]}>
            <circleGeometry args={[0.018, 16]} />
            <meshStandardMaterial color="#006241" roughness={0.4} />
          </mesh>
          {fillRatio > 0 && (
            <mesh position={[0, 0.02 + fillRatio * 0.13, 0]}>
              <cylinderGeometry args={[0.041, 0.041, 0.012, 14]} />
              <meshStandardMaterial color={drinkColor} roughness={0.3} />
            </mesh>
          )}
          <mesh position={[0, 0.174, 0]}>
            <cylinderGeometry args={[0.048, 0.049, 0.018, 16]} />
            <meshStandardMaterial color="#232827" roughness={0.45} />
          </mesh>
          {hasStraw && (
            <mesh position={[0.012, 0.21, 0]} rotation={[0, 0, -0.16]}>
              <cylinderGeometry args={[0.005, 0.005, 0.12, 8]} />
              <meshStandardMaterial color="#2d7a5e" roughness={0.35} />
            </mesh>
          )}
        </>
      )}
    </group>
  );
}

function ServedFoodMesh({
  kind,
  croissant,
  cake,
  bitesRatio = 1,
}: {
  kind: TableOrderFood;
  croissant: Group;
  cake: Group;
  bitesRatio?: number;
}) {
  if (kind === "none" || bitesRatio <= 0) return null;
  const foodScale = 0.55 + bitesRatio * 0.45;
  return (
    <group>
      {/* Porcelain dessert plate */}
      <mesh position={[0, 0.009, 0]} receiveShadow>
        <cylinderGeometry args={[0.115, 0.095, 0.018, 18]} />
        <meshStandardMaterial color="#faf6ee" roughness={0.22} />
      </mesh>
      <group position={[0, 0.018, 0]} scale={[foodScale, foodScale, foodScale]}>
        {kind === "croissant" && (
          <ModelClone source={croissant} position={[0, 0, 0]} scale={0.92} />
        )}
        {kind === "cake" && (
          <ModelClone source={cake} position={[0, 0, 0]} scale={0.55} />
        )}
        {kind === "muffin" && (
          <group>
            <mesh position={[0, 0.032, 0]}>
              <cylinderGeometry args={[0.044, 0.034, 0.064, 14]} />
              <meshStandardMaterial color="#d8c3a5" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.068, 0]}>
              <sphereGeometry args={[0.048, 14, 10]} />
              <meshStandardMaterial color="#b3743b" roughness={0.78} />
            </mesh>
            {[-0.02, 0.018, 0.004].map((bx, i) => (
              <mesh key={i} position={[bx, 0.095, (i - 1) * 0.018]}>
                <sphereGeometry args={[0.01, 8, 8]} />
                <meshStandardMaterial color="#3c3a6e" roughness={0.5} />
              </mesh>
            ))}
          </group>
        )}
        {kind === "sandwich" && (
          <group rotation={[0, 0.35, 0]}>
            <mesh position={[0, 0.016, 0]}>
              <boxGeometry args={[0.13, 0.022, 0.095]} />
              <meshStandardMaterial color="#d4a367" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.032, 0]}>
              <boxGeometry args={[0.125, 0.014, 0.09]} />
              <meshStandardMaterial color="#588f46" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.044, 0]}>
              <boxGeometry args={[0.12, 0.012, 0.088]} />
              <meshStandardMaterial color="#d9876c" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.06, 0]}>
              <boxGeometry args={[0.13, 0.022, 0.095]} />
              <meshStandardMaterial color="#cf9c5d" roughness={0.82} />
            </mesh>
          </group>
        )}
        {kind === "cookie" && (
          <group>
            <mesh position={[0, 0.012, 0]}>
              <cylinderGeometry args={[0.056, 0.058, 0.02, 16]} />
              <meshStandardMaterial color="#c48a4e" roughness={0.8} />
            </mesh>
            {[
              [-0.02, 0.01],
              [0.02, -0.015],
              [0.0, 0.024],
              [-0.018, -0.02],
            ].map(([cx, cz], i) => (
              <mesh key={i} position={[cx, 0.023, cz]}>
                <sphereGeometry args={[0.009, 8, 8]} />
                <meshStandardMaterial color="#4a2c1c" roughness={0.45} />
              </mesh>
            ))}
          </group>
        )}
      </group>
    </group>
  );
}

function ServingTrayMesh({
  drinkColor,
  isIced,
  hasDrink,
  foodKind,
  croissant,
  cake,
}: {
  drinkColor: string;
  isIced: boolean;
  hasDrink: boolean;
  foodKind: TableOrderFood;
  croissant: Group;
  cake: Group;
}) {
  return (
    <group>
      {/* Warm walnut wooden café serving tray */}
      <mesh position={[0, 0.01, 0]} receiveShadow>
        <boxGeometry args={[0.42, 0.02, 0.28]} />
        <meshStandardMaterial color="#6b4428" roughness={0.55} />
      </mesh>
      {/* Raised brass-accent side rims */}
      {[-0.2, 0.2].map((rx) => (
        <mesh key={rx} position={[rx, 0.026, 0]}>
          <boxGeometry args={[0.02, 0.022, 0.28]} />
          <meshStandardMaterial color="#52331c" roughness={0.55} />
        </mesh>
      ))}
      {[-0.13, 0.13].map((rz) => (
        <mesh key={rz} position={[0, 0.024, rz]}>
          <boxGeometry args={[0.42, 0.018, 0.018]} />
          <meshStandardMaterial color="#52331c" roughness={0.55} />
        </mesh>
      ))}
      {hasDrink && (
        <group position={[foodKind !== "none" ? -0.1 : 0, 0.02, 0]}>
          <TakeawayCupMesh
            drinkColor={drinkColor}
            isIced={isIced}
            hasStraw={isIced}
            fillRatio={1}
          />
        </group>
      )}
      {foodKind !== "none" && (
        <group position={[hasDrink ? 0.09 : 0, 0.02, 0]}>
          <ServedFoodMesh
            kind={foodKind}
            croissant={croissant}
            cake={cake}
            bitesRatio={1}
          />
        </group>
      )}
    </group>
  );
}

function HeldPlayerCup() {
  const { camera } = useThree();
  const phase = useCafeSim((s) => s.playerOrderPhase);
  const drinkColor = useCafeSim((s) => s.playerDrinkColor);
  const isIced = useCafeSim((s) => s.playerDrinkIced);
  const hasStraw = useCafeSim((s) => s.playerHasStraw);
  const sipsLeft = useCafeSim((s) => s.playerSipsLeft);
  const sipPulse = useCafeSim((s) => s.sipPulse);
  const cupRef = useRef<Group>(null);
  const localPos = useMemo(() => new Vector3(), []);

  useFrame(({ clock }) => {
    const group = cupRef.current;
    if (!group) return;
    const elapsedSip = (Date.now() - sipPulse) / 1000;
    const sipLift =
      elapsedSip >= 0 && elapsedSip < 0.75
        ? Math.sin((elapsedSip / 0.75) * Math.PI)
        : 0;
    const bob = Math.sin(clock.elapsedTime * 3.2) * 0.006;

    localPos.set(
      0.24 - sipLift * 0.14,
      -0.25 + bob + sipLift * 0.13,
      -0.46 + sipLift * 0.11,
    );
    localPos.applyQuaternion(camera.quaternion).add(camera.position);
    group.position.copy(localPos);
    group.quaternion.copy(camera.quaternion);
    group.rotateX(sipLift * 0.45);
  });

  if (phase !== "HOLDING" && phase !== "EMPTY_CUP") return null;

  return (
    <group ref={cupRef}>
      <TakeawayCupMesh
        drinkColor={drinkColor}
        isIced={isIced}
        hasStraw={hasStraw}
        fillRatio={phase === "EMPTY_CUP" ? 0 : sipsLeft / 3}
      />
    </group>
  );
}

export function CafeActors({
  croissant,
  cake,
  npcs,
  catalog,
}: {
  croissant: Group;
  cake: Group;
  npcs: NpcDto[];
  catalog: CafeCatalogData | null;
}) {
  const customerPhase = useCafeSim((s) => s.customerPhase);
  const customerOrderIdx = useCafeSim((s) => s.customerOrderIdx);
  const npcOrders = useMemo(() => createNpcOrders(catalog), [catalog]);
  const customerCupOnPickup = useCafeSim((s) => s.customerCupOnPickup);
  const customerCupHeld = useCafeSim((s) => s.customerCupHeld);
  const customerCupOnTable = useCafeSim((s) => s.customerCupOnTable);
  const playerOrderPhase = useCafeSim((s) => s.playerOrderPhase);
  const playerDrinkColor = useCafeSim((s) => s.playerDrinkColor);
  const playerDrinkIced = useCafeSim((s) => s.playerDrinkIced);
  const serverCarryingTray = useCafeSim((s) => s.serverCarryingTray);
  const tableSeatId = useCafeSim((s) => s.tableSeatId);
  const tableOrder = useCafeSim((s) => s.tableOrder);
  const tableServed = useCafeSim((s) => s.tableServed);
  const tableDrinkSips = useCafeSim((s) => s.tableDrinkSips);
  const tableFoodBites = useCafeSim((s) => s.tableFoodBites);

  const heldCupRef = useRef<Group>(null);
  const tableCupRef = useRef<Group>(null);
  const glowRef = useRef<Group>(null);
  const trayRef = useRef<Group>(null);
  const playerTableDrinkRef = useRef<Group>(null);
  const playerTableFoodRef = useRef<Group>(null);

  const customerNpc = npcs.find((npc) => npc.npcCode === "CAFE_CUSTOMER_01");
  const customer = useMemo<Person>(
    () =>
      customerNpc
        ? { ...npcToPerson(customerNpc, 2), role: "Customer", phase: 0 }
        : {
            ...people[2],
            id: -1,
            role: "Customer",
            x: DOOR_POS[0],
            z: DOOR_POS[1],
            yaw: Math.PI,
            moving: false,
            riding: false,
            state: "Idle",
            phase: 0,
          },
    [customerNpc],
  );

  // Floor Server NPC: Maya (Juniper green staff uniform)
  const mayaNpc = npcs.find((npc) => npc.npcCode === "CAFE_SERVER_MAYA_01");
  const maya = useMemo<Person>(
    () =>
      mayaNpc
        ? { ...npcToPerson(mayaNpc, 3), role: "Server", phase: 0 }
        : {
            ...people[3],
            id: -1,
            role: "Server",
            x: MAYA_STAND[0],
            z: MAYA_STAND[1],
            yaw: 0,
            moving: false,
            riding: false,
            state: "Idle",
            phase: 0,
          },
    [mayaNpc],
  );

  const customerPose = useRef<ResidentPose>({
    carry: "none",
    sipAmount: 0,
    onHandsUpdated: (_left, right, yaw) => {
      const sim = useCafeSim.getState();
      if (heldCupRef.current && sim.customerCupHeld) {
        // Locked directly inside customer's right fist gripping the sleeve
        heldCupRef.current.position.set(right.x, right.y - 0.082, right.z);
        heldCupRef.current.rotation.set(0, yaw, 0);
      }
      if (tableCupRef.current && sim.customerCupOnTable) {
        const sip = customerPose.current.sipAmount ?? 0;
        const lift = sip * sip * (3 - 2 * sip);
        if (lift < 0.02) {
          tableCupRef.current.position.set(
            TABLE_CUP_POS[0],
            TABLE_CUP_POS[1],
            TABLE_CUP_POS[2],
          );
          tableCupRef.current.rotation.set(0, 0, 0);
        } else {
          tableCupRef.current.position.set(
            MathUtils.lerp(TABLE_CUP_POS[0], right.x, lift),
            MathUtils.lerp(TABLE_CUP_POS[1], right.y - 0.082, lift),
            MathUtils.lerp(TABLE_CUP_POS[2], right.z, lift),
          );
          tableCupRef.current.rotation.set(-lift * 0.28, 0, 0);
        }
      }
    },
  });

  const mayaPose = useRef<ResidentPose>({
    carry: "none",
    shirtColor: "#175943",
    onHandsUpdated: (left, right, yaw) => {
      if (trayRef.current && useCafeSim.getState().serverCarryingTray) {
        const mx = (left.x + right.x) * 0.5 + Math.sin(yaw) * 0.075;
        const my = (left.y + right.y) * 0.5 + 0.012;
        const mz = (left.z + right.z) * 0.5 + Math.cos(yaw) * 0.075;
        trayRef.current.position.set(mx, my, mz);
        trayRef.current.rotation.set(0, yaw, 0);
      }
    },
  });

  const fsm = useRef<{
    phase: CustomerPhase;
    timer: number;
    wp: number;
    stepCaptionSent: boolean;
    orderIdx: number;
  }>({
    phase: "OUTSIDE_WAIT",
    timer: 2.2,
    wp: 0,
    stepCaptionSent: false,
    orderIdx: 0,
  });

  const mayaFsm = useRef<{
    phase: ServerPhase;
    timer: number;
    wp: number;
    patrolIdx: number;
    route: [number, number][];
    greetedSeatId: string | null;
    targetSeat: CafeSeat | null;
  }>({
    phase: "IDLE_PATROL",
    timer: 3.0,
    wp: 0,
    patrolIdx: 0,
    route: [],
    greetedSeatId: null,
    targetSeat: null,
  });

  useEffect(() => {
    simActors.customerVisible = false;
    return () => {
      simActors.customerVisible = false;
      simActors.baristaBusy = false;
      simActors.baristaTargetX = 0;
      simActors.baristaTargetYaw = 0;
      if (conversation.person === maya) conversation.person = null;
    };
  }, [maya]);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const state = fsm.current;
    const mState = mayaFsm.current;
    const sim = useCafeSim.getState();
    const portal = usePortal.getState();
    const order = npcOrders[state.orderIdx % npcOrders.length];

    // Pulse glow ring on player's ready counter cup
    if (glowRef.current) {
      const s = 1 + Math.sin(clock.elapsedTime * 4) * 0.12;
      glowRef.current.scale.set(s, 1, s);
    }

    // Animate player's served table drink when sipping ([F])
    const servedSeat = CAFE_SEATS.find((s) => s.id === sim.tableSeatId);
    if (playerTableDrinkRef.current && servedSeat) {
      const elapsed = (Date.now() - sim.tableSipPulse) / 1000;
      const sipLift =
        elapsed >= 0 && elapsed < 0.85
          ? Math.sin((elapsed / 0.85) * Math.PI)
          : 0;
      playerTableDrinkRef.current.position.set(
        MathUtils.lerp(
          servedSeat.drinkPos[0],
          servedSeat.seatPos[0],
          sipLift * 0.68,
        ),
        servedSeat.drinkPos[1] + sipLift * 0.54,
        MathUtils.lerp(
          servedSeat.drinkPos[2],
          servedSeat.seatPos[2],
          sipLift * 0.68,
        ),
      );
      playerTableDrinkRef.current.rotation.x = sipLift * 0.35;
    }

    if (playerTableFoodRef.current && servedSeat) {
      const elapsed = (Date.now() - sim.tableEatPulse) / 1000;
      const bounce =
        elapsed >= 0 && elapsed < 0.45
          ? Math.sin((elapsed / 0.45) * Math.PI) * 0.04
          : 0;
      playerTableFoodRef.current.position.set(
        servedSeat.foodPos[0],
        servedSeat.foodPos[1] + bounce,
        servedSeat.foodPos[2],
      );
    }

    // Check if Maya's external store phase switched to WALK_TO_BAR (player submitted table order!)
    if (sim.serverPhase === "WALK_TO_BAR" && mState.phase !== "WALK_TO_BAR") {
      mState.phase = "WALK_TO_BAR";
      mState.route = routeToBarFrom(maya.x, maya.z);
      mState.wp = 0;
      mState.timer = 0;
      mState.targetSeat =
        CAFE_SEATS.find((s) => s.id === sim.tableSeatId) ?? portal.seated;
    }

    // If player sits down while Maya is patrolling/idle, Maya comes right over to take their order!
    if (portal.seated) {
      if (
        mState.phase === "IDLE_PATROL" &&
        mState.greetedSeatId !== portal.seated.id
      ) {
        mState.phase = "APPROACHING_PLAYER";
        mState.targetSeat = portal.seated;
        mState.route = seatApproachRoute(portal.seated);
        mState.wp = 0;
        useCafeSim.setState({ serverPhase: "APPROACHING_PLAYER" });
      }
    } else {
      mState.greetedSeatId = null;
      if (
        mState.phase === "APPROACHING_PLAYER" ||
        mState.phase === "WAITING_AT_TABLE"
      ) {
        mState.phase = "IDLE_PATROL";
        mState.route = [MAYA_STAND];
        mState.wp = 0;
        mState.timer = 1.5;
        if (conversation.person === maya) conversation.person = null;
        useCafeSim.setState({ serverPhase: "IDLE_PATROL" });
      }
    }

    // Coordinate Leo (Barista) priority: Counter player order OR Maya's table order!
    const mayaNeedsBarista =
      mState.phase === "WALK_TO_BAR" || mState.phase === "PICKING_UP_ORDER";

    if (sim.playerOrderPhase === "BREWING" || mayaNeedsBarista) {
      const handingOff =
        mState.phase === "PICKING_UP_ORDER" && mState.timer < 1.1;
      simActors.baristaBusy = true;
      simActors.baristaTargetX = handingOff ? 0.75 : -1.35;
      simActors.baristaTargetZ = -8.88;
      simActors.baristaTargetYaw = 0;
      simActors.baristaTalking = handingOff;
      simActors.baristaAction = handingOff ? "idle" : "brew";
    } else if (sim.baristaTask === "SERVING") {
      simActors.baristaBusy = true;
      simActors.baristaTargetX = 0.15;
      simActors.baristaTargetZ = -8.92;
      simActors.baristaTargetYaw = 0;
      simActors.baristaTalking = true;
      simActors.baristaAction = "idle";
    }

    // ================= MAYA (FLOOR SERVER) STATE MACHINE =================
    mayaPose.current.carry = sim.serverCarryingTray ? "tray" : "none";
    const talkToMaya = portal.talking && portal.talkTarget === "server";
    if (talkToMaya) {
      conversation.person = maya;
      maya.moving = false;
      if (portal.seated) {
        facePoint(maya, portal.seated.seatPos[0], portal.seated.seatPos[2], dt);
      }
    } else {
      if (conversation.person === maya && mState.phase !== "WAITING_AT_TABLE") {
        conversation.person = null;
      }
      switch (mState.phase) {
        case "IDLE_PATROL": {
          if (mState.route.length > 0) {
            const target = mState.route[mState.wp];
            maya.moving = true;
            maya.phase += dt * 6.4;
            if (moveToward(maya, target[0], target[1], 1.2, dt)) {
              if (mState.wp < mState.route.length - 1) {
                mState.wp += 1;
              } else {
                mState.route = [];
                mState.wp = 0;
                maya.moving = false;
                mState.timer = 4.8;
              }
            }
          } else {
            maya.moving = false;
            facePoint(maya, 0, -4.5, dt);
            mState.timer -= dt;
            if (mState.timer <= 0) {
              mState.patrolIdx = (mState.patrolIdx + 1) % MAYA_PATROL.length;
              mState.route = [MAYA_PATROL[mState.patrolIdx]];
              mState.wp = 0;
            }
          }
          break;
        }

        case "APPROACHING_PLAYER": {
          const target = mState.route[mState.wp];
          if (!target) {
            mState.phase = "WAITING_AT_TABLE";
            break;
          }
          maya.moving = true;
          maya.phase += dt * 7.2;
          if (moveToward(maya, target[0], target[1], 1.55, dt)) {
            if (mState.wp < mState.route.length - 1) {
              mState.wp += 1;
            } else {
              maya.moving = false;
              mState.phase = "WAITING_AT_TABLE";
              mState.timer = 2.6;
              if (mState.targetSeat) {
                mState.greetedSeatId = mState.targetSeat.id;
                emitCafeDialogue(
                  "Maya (Server)",
                  dialogueScript(catalog, "DIALOGUE_SCRIPT_SERVER_GREETING"),
                  "female",
                  [maya.x, maya.z],
                );
              }
              useCafeSim.setState({ serverPhase: "WAITING_AT_TABLE" });
            }
          }
          break;
        }

        case "WAITING_AT_TABLE": {
          maya.moving = false;
          const seat = mState.targetSeat ?? portal.seated;
          if (seat) {
            facePoint(maya, seat.seatPos[0], seat.seatPos[2], dt);
          }
          if (mState.timer > 0) {
            mState.timer -= dt;
            conversation.person = maya;
          } else if (conversation.person === maya) {
            conversation.person = null;
          }
          break;
        }

        case "WALK_TO_BAR": {
          const target = mState.route[mState.wp];
          if (!target) {
            mState.phase = "PICKING_UP_ORDER";
            mState.timer = 3.0;
            useCafeSim.setState({ serverPhase: "PICKING_UP_ORDER" });
            break;
          }
          maya.moving = true;
          maya.phase += dt * 7.4;
          if (moveToward(maya, target[0], target[1], 1.6, dt)) {
            if (mState.wp < mState.route.length - 1) {
              mState.wp += 1;
            } else {
              maya.moving = false;
              mState.phase = "PICKING_UP_ORDER";
              mState.timer = 3.0;
              useCafeSim.setState({ serverPhase: "PICKING_UP_ORDER" });
            }
          }
          break;
        }

        case "PICKING_UP_ORDER": {
          maya.moving = false;
          facePoint(maya, 0, -9.0, dt);
          mState.timer -= dt;
          if (mState.timer <= 0) {
            const seat =
              mState.targetSeat ??
              CAFE_SEATS.find((s) => s.id === sim.tableSeatId) ??
              CAFE_SEATS[0];
            mState.targetSeat = seat;
            mState.route = seatApproachRoute(seat);
            mState.wp = 0;
            mState.phase = "DELIVERING_TO_TABLE";
            useCafeSim.setState({
              serverPhase: "DELIVERING_TO_TABLE",
              serverCarryingTray: true,
              baristaTask: "IDLE",
            });
            showCafeNotice(
              "🍽️ Maya picked up your tray and is bringing it over!",
              4000,
            );
          }
          break;
        }

        case "DELIVERING_TO_TABLE": {
          const target = mState.route[mState.wp];
          if (!target) {
            mState.phase = "SERVED_STEP_BACK";
            break;
          }
          maya.moving = true;
          maya.phase += dt * 6.5;
          if (moveToward(maya, target[0], target[1], 1.35, dt)) {
            if (mState.wp < mState.route.length - 1) {
              mState.wp += 1;
            } else {
              maya.moving = false;
              const ord = useCafeSim.getState().tableOrder;
              const itemDesc =
                ord?.drinkName && ord?.foodName
                  ? `${ord.drinkName} and ${ord.foodName}`
                  : ord?.drinkName || ord?.foodName || "order";
              useCafeSim.setState({
                serverCarryingTray: false,
                serverPhase: "SERVED_STEP_BACK",
                tableServed: true,
                tableDrinkSips: ord?.drinkName ? 3 : 0,
                tableFoodBites: ord && ord.foodKind !== "none" ? 3 : 0,
              });
              emitCafeDialogue(
                "Maya (Server)",
                dialogueScript(catalog, "DIALOGUE_SCRIPT_SERVER_DELIVERY", {
                  item: itemDesc,
                }),
                "female",
                [maya.x, maya.z],
              );
              showCafeNotice(
                `✨ Served at your table! Press F to sip${ord && ord.foodKind !== "none" ? " · G to eat" : ""} · E to order more.`,
                6500,
              );
              mState.phase = "SERVED_STEP_BACK";
              mState.timer = 2.4;
              mState.route = routeToBarFrom(maya.x, maya.z).slice(0, -1);
              mState.route.push(MAYA_STAND);
              mState.wp = 0;
            }
          }
          break;
        }

        case "SERVED_STEP_BACK": {
          if (mState.timer > 0) {
            maya.moving = false;
            const seat = mState.targetSeat;
            if (seat) facePoint(maya, seat.seatPos[0], seat.seatPos[2], dt);
            mState.timer -= dt;
            break;
          }
          const target = mState.route[mState.wp];
          if (!target) {
            mState.phase = "IDLE_PATROL";
            mState.timer = 4.0;
            useCafeSim.setState({ serverPhase: "IDLE_PATROL" });
            break;
          }
          maya.moving = true;
          maya.phase += dt * 6.6;
          if (moveToward(maya, target[0], target[1], 1.35, dt)) {
            if (mState.wp < mState.route.length - 1) {
              mState.wp += 1;
            } else {
              maya.moving = false;
              mState.phase = "IDLE_PATROL";
              mState.route = [];
              mState.timer = 4.5;
              useCafeSim.setState({ serverPhase: "IDLE_PATROL" });
            }
          }
          break;
        }
      }
    }

    // ================= AUTONOMOUS WALK-IN CUSTOMER STATE MACHINE =================
    const playerBusyWithLeo =
      (portal.talking && portal.talkTarget === "barista") ||
      portal.greeting ||
      sim.playerOrderPhase === "BREWING" ||
      sim.baristaTask === "SERVING" ||
      mayaNeedsBarista;

    const transition = (next: CustomerPhase, waitSec = 0) => {
      state.phase = next;
      state.timer = waitSec;
      state.wp = 0;
      state.stepCaptionSent = false;
      useCafeSim.setState({ customerPhase: next });
    };

    // Update customer hand pose cleanly
    if (sim.customerCupHeld) {
      customerPose.current.carry = "cup";
      customerPose.current.sipAmount = 0;
    } else if (state.phase === "DRINKING") {
      const cycle = (clock.elapsedTime % 3.6) / 3.6;
      const sip =
        cycle > 0.34 && cycle < 0.72
          ? Math.sin(((cycle - 0.34) / 0.38) * Math.PI)
          : 0;
      customerPose.current.carry = "sip";
      customerPose.current.sipAmount = sip;
    } else {
      customerPose.current.carry = "none";
      customerPose.current.sipAmount = 0;
    }

    switch (state.phase) {
      case "OUTSIDE_WAIT": {
        simActors.customerVisible = false;
        customer.moving = false;
        customer.state = "Idle";
        if (!playerBusyWithLeo) {
          simActors.baristaBusy = false;
          simActors.baristaTargetX = 0;
          simActors.baristaTargetYaw = 0;
          simActors.baristaTalking = false;
          simActors.baristaAction = "idle";
        }
        state.timer -= dt;
        if (state.timer <= 0) {
          customer.x = DOOR_POS[0];
          customer.z = DOOR_POS[1];
          customer.yaw = Math.PI;
          simActors.customerVisible = true;
          doorChime();
          transition("WALK_TO_ORDER");
        }
        break;
      }

      case "WALK_TO_ORDER": {
        simActors.customerVisible = true;
        customer.moving = true;
        customer.phase += dt * 7.2;
        if (moveToward(customer, ORDER_POS[0], ORDER_POS[1], 1.45, dt)) {
          customer.moving = false;
          customer.yaw = Math.PI;
          transition("ORDERING", 4.6);
        }
        break;
      }

      case "ORDERING": {
        customer.moving = false;
        customer.yaw = MathUtils.damp(customer.yaw, Math.PI, 8, dt);
        if (!playerBusyWithLeo) {
          simActors.baristaBusy = true;
          simActors.baristaTargetX = 1.62;
          simActors.baristaTargetZ = -8.88;
          simActors.baristaTargetYaw = 0;
          simActors.baristaTalking = state.timer < 2.3;
          simActors.baristaAction = "pos";
        }
        if (!state.stepCaptionSent && state.timer < 4.3) {
          state.stepCaptionSent = true;
          emitCafeDialogue(
            `${order.customer} (Customer)`,
            order.orderRequest,
            "female",
            [ORDER_POS[0], ORDER_POS[1]],
          );
        }
        if (state.timer < 2.2 && state.wp === 0) {
          state.wp = 1;
          emitCafeDialogue(
            "Leo (Barista)",
            order.orderConfirmation,
            "male",
            [1.38, -8.5],
          );
        }
        state.timer -= dt;
        if (state.timer <= 0) {
          transition("WALK_TO_WAIT_PICKUP");
        }
        break;
      }

      case "WALK_TO_WAIT_PICKUP": {
        customer.moving = true;
        customer.phase += dt * 7.0;
        if (!playerBusyWithLeo) {
          simActors.baristaBusy = true;
          simActors.baristaTargetX = -1.35;
          simActors.baristaTargetZ = -8.88;
          simActors.baristaTargetYaw = 0;
          simActors.baristaTalking = false;
          simActors.baristaAction = "brew";
        }
        if (
          moveToward(customer, PICKUP_WAIT_POS[0], PICKUP_WAIT_POS[1], 1.35, dt)
        ) {
          customer.moving = false;
          customer.yaw = Math.PI;
          transition("WAITING_BREW", 4.4);
        }
        break;
      }

      case "WAITING_BREW": {
        customer.moving = false;
        customer.yaw = MathUtils.damp(customer.yaw, Math.PI, 8, dt);
        if (!playerBusyWithLeo) {
          simActors.baristaBusy = true;
          simActors.baristaTargetX = -1.35;
          simActors.baristaTargetZ = -8.88;
          simActors.baristaTargetYaw = 0;
          simActors.baristaTalking = false;
          simActors.baristaAction = "brew";
        }
        state.timer -= dt;
        if (state.timer <= 0) {
          useCafeSim.setState({ customerCupOnPickup: true });
          emitCafeDialogue(
            "Leo (Barista)",
            order.pickupCallout,
            "male",
            [0, -7.8],
          );
          transition("PICKING_UP", 2.4);
        }
        break;
      }

      case "PICKING_UP": {
        if (!playerBusyWithLeo) {
          simActors.baristaBusy = true;
          simActors.baristaTargetX = -0.1;
          simActors.baristaTargetZ = -8.92;
          simActors.baristaTargetYaw = 0;
          simActors.baristaTalking = state.timer > 1.0;
          simActors.baristaAction = "idle";
        }
        if (state.wp === 0) {
          customer.moving = true;
          customer.phase += dt * 6.5;
          if (
            moveToward(
              customer,
              PICKUP_GRAB_POS[0],
              PICKUP_GRAB_POS[1],
              1.1,
              dt,
            )
          ) {
            customer.moving = false;
            customer.yaw = Math.PI;
            state.wp = 1;
            emitCafeDialogue(
              `${order.customer} (Customer)`,
              order.customerThanks,
              "female",
              [0, -7.0],
            );
          }
        } else {
          state.timer -= dt;
          if (state.timer <= 0) {
            useCafeSim.setState({
              customerCupOnPickup: false,
              customerCupHeld: true,
            });
            if (!playerBusyWithLeo) {
              simActors.baristaBusy = false;
              simActors.baristaTargetX = 0;
              simActors.baristaTargetYaw = 0;
              simActors.baristaTalking = false;
            }
            transition("WALK_TO_SEAT");
          }
        }
        break;
      }

      case "WALK_TO_SEAT": {
        customer.moving = true;
        customer.phase += dt * 6.8;
        const route: [number, number][] = [AISLE_MID, SEAT_APPROACH];
        const target = route[state.wp];
        if (moveToward(customer, target[0], target[1], 1.35, dt)) {
          if (state.wp < route.length - 1) {
            state.wp += 1;
          } else {
            customer.moving = false;
            customer.x = SEAT_CHAIR[0];
            customer.z = SEAT_CHAIR[1];
            customer.yaw = 0;
            customer.state = "Sitting";
            useCafeSim.setState({
              customerCupHeld: false,
              customerCupOnTable: true,
            });
            transition("DRINKING", 14.0);
          }
        }
        break;
      }

      case "DRINKING": {
        customer.moving = false;
        customer.state = "Sitting";
        customer.yaw = 0;
        state.timer -= dt;
        if (state.timer <= 0) {
          customer.state = "Idle";
          customer.x = SEAT_APPROACH[0];
          customer.z = SEAT_APPROACH[1];
          useCafeSim.setState({ customerCupOnTable: false });
          transition("WALK_TO_EXIT");
        }
        break;
      }

      case "WALK_TO_EXIT": {
        customer.moving = true;
        customer.phase += dt * 7.0;
        const exitRoute: [number, number][] = [AISLE_MID, DOOR_POS];
        const target = exitRoute[state.wp];
        if (moveToward(customer, target[0], target[1], 1.45, dt)) {
          if (state.wp < exitRoute.length - 1) {
            state.wp += 1;
          } else {
            doorChime();
            state.orderIdx = (state.orderIdx + 1) % npcOrders.length;
            useCafeSim.setState({ customerOrderIdx: state.orderIdx });
            transition("OUTSIDE_WAIT", 6.0);
          }
        }
        break;
      }
    }
  });

  const activeSeat = CAFE_SEATS.find((s) => s.id === tableSeatId);
  const activeCustomerOrder = npcOrders[customerOrderIdx % npcOrders.length];

  return (
    <group>
      {/* Floor Server: Maya (Juniper green uniform, table service) */}
      {mayaNpc && (
        <Resident
          p={maya}
          modelKey={mayaNpc.modelKey}
          pose={mayaPose.current}
        />
      )}

      {/* Maya's loaded Wooden Serving Tray held cleanly in BOTH hands */}
      {serverCarryingTray && tableOrder && (
        <group ref={trayRef}>
          <ServingTrayMesh
            drinkColor={tableOrder.drinkColor}
            isIced={tableOrder.isIced}
            hasDrink={Boolean(tableOrder.drinkName)}
            foodKind={tableOrder.foodKind}
            croissant={croissant}
            cake={cake}
          />
        </group>
      )}

      {/* Autonomous live customer Emma / Chloe / Hannah */}
      {customerNpc && (
        <group visible={customerPhase !== "OUTSIDE_WAIT"}>
          <Resident
            p={customer}
            modelKey={customerNpc.modelKey}
            pose={customerPose.current}
          />
        </group>
      )}

      {/* Customer's EXACT ordered drink on PICK UP counter when Leo calls out */}
      {customerCupOnPickup && (
        <group position={CUSTOMER_PICKUP_CUP}>
          <TakeawayCupMesh
            drinkColor={activeCustomerOrder.drinkColor}
            isIced={activeCustomerOrder.isIced}
            hasStraw={activeCustomerOrder.isIced}
            fillRatio={1}
          />
        </group>
      )}

      {/* Customer's EXACT same drink gripped directly in right hand while walking to table */}
      {customerCupHeld && (
        <group ref={heldCupRef}>
          <TakeawayCupMesh
            drinkColor={activeCustomerOrder.drinkColor}
            isIced={activeCustomerOrder.isIced}
            hasStraw={activeCustomerOrder.isIced}
            fillRatio={1}
          />
        </group>
      )}

      {/* Customer's EXACT same drink placed on front-right window table & lifted when sipping */}
      {customerCupOnTable && (
        <group ref={tableCupRef} position={TABLE_CUP_POS}>
          <TakeawayCupMesh
            drinkColor={activeCustomerOrder.drinkColor}
            isIced={activeCustomerOrder.isIced}
            hasStraw={activeCustomerOrder.isIced}
            fillRatio={0.85}
          />
        </group>
      )}

      {/* Player's served Table-Service Drink & Pastry sitting flush on their table */}
      {tableServed && tableOrder && activeSeat && (
        <>
          {tableDrinkSips > 0 && tableOrder.drinkName && (
            <group ref={playerTableDrinkRef} position={activeSeat.drinkPos}>
              <TakeawayCupMesh
                drinkColor={tableOrder.drinkColor}
                isIced={tableOrder.isIced}
                hasStraw={tableOrder.isIced}
                fillRatio={tableDrinkSips / 3}
              />
            </group>
          )}
          {tableFoodBites > 0 && tableOrder.foodKind !== "none" && (
            <group ref={playerTableFoodRef} position={activeSeat.foodPos}>
              <ServedFoodMesh
                kind={tableOrder.foodKind}
                croissant={croissant}
                cake={cake}
                bitesRatio={tableFoodBites / 3}
              />
            </group>
          )}
        </>
      )}

      {/* Player's REAL ordered counter drink sitting on PICK UP counter with warm glow ring */}
      {playerOrderPhase === "READY_AT_PICKUP" && (
        <group position={PLAYER_PICKUP_CUP}>
          <TakeawayCupMesh
            drinkColor={playerDrinkColor}
            isIced={playerDrinkIced}
            hasStraw={playerDrinkIced}
            fillRatio={1}
          />
          <group ref={glowRef} position={[0, 0.004, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.068, 0.095, 24]} />
              <meshBasicMaterial color="#ffd478" transparent opacity={0.85} />
            </mesh>
          </group>
        </group>
      )}

      {/* First-person cup held in Player's hand */}
      <HeldPlayerCup />
    </group>
  );
}
