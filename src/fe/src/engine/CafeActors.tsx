import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  CanvasTexture,
  SRGBColorSpace,
  Vector3,
  type Group,
  type MeshStandardMaterial,
} from "three";
import { simActors, useCafeSim } from "./cafeSimulation";
import type { CafeCatalogData } from "../contracts/cafeCatalog";
import type { NpcDto } from "../contracts/npc";

const PLAYER_PICKUP_CUP: [number, number, number] = [0.22, 1.045, -7.64];

function createPagerFaceTexture(
  pagerNumber: number,
  queuePosition: number,
  ringing: boolean,
): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = ringing ? "#2c1111" : "#10241f";
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = ringing ? "#ff5c4d" : "#f1c77d";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 112, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = ringing ? "#ffdf7e" : "#ffe8b6";
    ctx.font = "bold 76px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`#${pagerNumber}`, 128, 112);

    ctx.fillStyle = ringing ? "#ff7d6b" : "#9ad3be";
    ctx.font = "bold 24px system-ui, sans-serif";
    ctx.fillText(
      ringing ? "PICK UP!" : `QUEUE #${Math.max(1, queuePosition)}`,
      128,
      174,
    );
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function TakeawayCupMesh({
  hasStraw = false,
  fillRatio = 1,
  drinkColor = "#6e4226",
  isIced = false,
  lidOpen = false,
}: {
  hasStraw?: boolean;
  fillRatio?: number;
  drinkColor?: string;
  isIced?: boolean;
  lidOpen?: boolean;
}) {
  return (
    <group>
      {isIced ? (
        <>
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
          {fillRatio > 0 && (
            <mesh position={[0, 0.014 + (0.28 + fillRatio * 0.62) * 0.144, 0]}>
              <cylinderGeometry args={[0.041, 0.041, 0.012, 14]} />
              <meshStandardMaterial color="#f5f1e6" roughness={0.35} />
            </mesh>
          )}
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
          {!lidOpen && (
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
          )}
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
            <mesh position={[0, 0.03 + fillRatio * 0.125, 0]}>
              <cylinderGeometry args={[0.042, 0.042, 0.012, 16]} />
              <meshStandardMaterial color={drinkColor} roughness={0.28} />
            </mesh>
          )}
          {!lidOpen ? (
            <mesh position={[0, 0.174, 0]}>
              <cylinderGeometry args={[0.048, 0.049, 0.018, 16]} />
              <meshStandardMaterial color="#232827" roughness={0.45} />
            </mesh>
          ) : (
            <>
              {/* Open rolled paper rim */}
              <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.045, 0.0035, 8, 20]} />
                <meshStandardMaterial color="#f5efe4" roughness={0.4} />
              </mesh>
              {/* Dark cup interior wall when lid is off */}
              <mesh position={[0, 0.168, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.041, 0.045, 20]} />
                <meshStandardMaterial color="#3b2619" roughness={0.8} />
              </mesh>
            </>
          )}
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

/** First-person 3D handheld café coaster pager that vibrates & flashes when order is ready. */
function HeldPlayerPager() {
  const { camera } = useThree();
  const phase = useCafeSim((s) => s.playerOrderPhase);
  const pagerNumber = useCafeSim((s) => s.pagerNumber);
  const queuePosition = useCafeSim((s) => s.queuePosition);
  const ringing = useCafeSim((s) => s.pagerRinging);
  const pagerRef = useRef<Group>(null);
  const ledMatRef = useRef<MeshStandardMaterial>(null);
  const localPos = useMemo(() => new Vector3(), []);

  const visible =
    (phase === "BREWING" || phase === "READY_AT_PICKUP") &&
    pagerNumber !== null;

  const faceTexture = useMemo(() => {
    if (!visible || pagerNumber === null) return null;
    return createPagerFaceTexture(pagerNumber, queuePosition, ringing);
  }, [pagerNumber, queuePosition, ringing, visible]);

  useEffect(
    () => () => {
      faceTexture?.dispose();
    },
    [faceTexture],
  );

  useFrame(({ clock }) => {
    const group = pagerRef.current;
    if (!group || !visible) return;
    const t = clock.elapsedTime;
    const bob = Math.sin(t * 3.0) * 0.005;
    // Physical buzz vibration when ringing
    const buzzX = ringing ? Math.sin(t * 58) * 0.006 : 0;
    const buzzY = ringing ? Math.cos(t * 46) * 0.004 : 0;

    localPos.set(0.24 + buzzX, -0.22 + bob + buzzY, -0.44);
    localPos.applyQuaternion(camera.quaternion).add(camera.position);
    group.position.copy(localPos);
    group.quaternion.copy(camera.quaternion);
    group.rotateX(0.68);
    group.rotateZ(ringing ? Math.sin(t * 42) * 0.08 : -0.12);

    if (ledMatRef.current) {
      if (ringing) {
        const flash = Math.sin(t * 16) > 0 ? 1.8 : 0.25;
        ledMatRef.current.color.set("#ff4d3d");
        ledMatRef.current.emissive.set("#ff4d3d");
        ledMatRef.current.emissiveIntensity = flash;
      } else {
        ledMatRef.current.color.set("#f1c77d");
        ledMatRef.current.emissive.set("#f1c77d");
        ledMatRef.current.emissiveIntensity = 0.45 + Math.sin(t * 3) * 0.2;
      }
    }
  });

  if (!visible || !faceTexture) return null;

  return (
    <group ref={pagerRef}>
      {/* Matte coaster body */}
      <mesh>
        <cylinderGeometry args={[0.058, 0.06, 0.018, 24]} />
        <meshStandardMaterial
          color="#182220"
          roughness={0.45}
          metalness={0.2}
        />
      </mesh>
      {/* Glowing LED perimeter ring */}
      <mesh position={[0, 0.0095, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.048, 0.057, 28]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color="#f1c77d"
          emissive="#f1c77d"
          emissiveIntensity={0.6}
          roughness={0.25}
        />
      </mesh>
      {/* Pager number & status display */}
      <mesh position={[0, 0.0098, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.047, 24]} />
        <meshBasicMaterial map={faceTexture} />
      </mesh>
    </group>
  );
}

function HeldPlayerCup() {
  const { camera } = useThree();
  const phase = useCafeSim((s) => s.playerOrderPhase);
  const drinkColor = useCafeSim((s) => s.playerDrinkColor);
  const isIced = useCafeSim((s) => s.playerDrinkIced);
  const hasStraw = useCafeSim((s) => s.playerHasStraw);
  const lidOpen = useCafeSim((s) => s.playerLidOpen);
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
        lidOpen={lidOpen}
        fillRatio={phase === "EMPTY_CUP" ? 0 : sipsLeft / 3}
      />
    </group>
  );
}

export function CafeActors(_props: {
  croissant?: Group;
  cake?: Group;
  npcs?: NpcDto[];
  catalog?: CafeCatalogData | null;
}) {
  void _props;
  const playerOrderPhase = useCafeSim((s) => s.playerOrderPhase);
  const playerDrinkColor = useCafeSim((s) => s.playerDrinkColor);
  const playerDrinkIced = useCafeSim((s) => s.playerDrinkIced);
  const glowRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    const sim = useCafeSim.getState();

    if (glowRef.current) {
      const pulse = 0.85 + Math.sin(clock.elapsedTime * 4.5) * 0.18;
      glowRef.current.scale.set(pulse, 1, pulse);
    }

    // Coordinate Leo (Barista) behind counter for FIFO brewing queue
    if (sim.playerOrderPhase === "BREWING" || sim.brewQueue.length > 0) {
      simActors.baristaBusy = true;
      simActors.baristaTargetX = -1.78;
      simActors.baristaTargetYaw = 0;
      simActors.baristaTalking = false;
      simActors.baristaAction = "brew";
    } else if (sim.baristaTask === "SERVING") {
      simActors.baristaBusy = true;
      simActors.baristaTargetX = 0.2;
      simActors.baristaTargetYaw = 0;
      simActors.baristaTalking = true;
      simActors.baristaAction = "idle";
    } else {
      simActors.customerVisible = false;
      simActors.baristaBusy = false;
      simActors.baristaTargetX = 0;
      simActors.baristaTargetYaw = 0;
      simActors.baristaTalking = false;
      simActors.baristaAction = "idle";
    }
  });

  return (
    <group>
      {/* Player's ordered drink sitting on PICK UP counter with warm glow ring */}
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

      {/* First-person handheld café pager/buzzer held while waiting or ringing */}
      <HeldPlayerPager />

      {/* First-person cup held in Player's hand after picking up */}
      <HeldPlayerCup />
    </group>
  );
}
