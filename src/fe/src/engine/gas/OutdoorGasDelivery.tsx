import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, MathUtils, SRGBColorSpace, type Group } from "three";
import { useDeliveryStore } from "../carriedState";
import { people, type Person } from "../people";
import { Resident } from "../Residents";
import { localPlayerRuntime } from "../multiplayerRuntime";
import { GAS_OUTDOOR_FRONT } from "./layout";
import { DeliveryMotorbikeMesh, GasCylinderMesh } from "./GasProps";

/**
 * Outdoor Station Gas Bá Dơ storefront bay + persistent Delivery Motorbike
 * WITH helmeted Delivery Rider Bá Dơ mounting and riding out on Main Street (FR-SYS-12 / AC-CGS-04).
 */
export function OutdoorGasDelivery({
  playerX,
  playerZ,
}: {
  playerX: number;
  playerZ: number;
}) {
  const delivery = useDeliveryStore((s) => s.active);
  const bikeGroup = useRef<Group>(null);
  const travelDist = useRef(0);

  const near =
    Math.hypot(playerX - GAS_OUTDOOR_FRONT.x, playerZ - GAS_OUTDOOR_FRONT.z) <
    58;

  const samRider = useMemo<Person>(
    () => ({
      ...people[2],
      id: 142,
      x: 0,
      z: 0,
      yaw: 0,
      moving: false,
      riding: true,
      state: "Sitting",
    }),
    [],
  );

  const samStanding = useMemo<Person>(
    () => ({
      ...people[2],
      id: 142,
      x: GAS_OUTDOOR_FRONT.bikeX - 0.15,
      z: GAS_OUTDOOR_FRONT.bikeZ - 0.68,
      yaw: Math.PI,
      moving: false,
      riding: false,
      state: "Idle",
    }),
    [],
  );

  const badgeTex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 160;
    const ctx = canvas.getContext("2d")!;
    const grad = ctx.createLinearGradient(0, 0, 1024, 160);
    grad.addColorStop(0, "#0d294a");
    grad.addColorStop(0.5, "#143d6e");
    grad.addColorStop(1, "#0d294a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 160);
    ctx.fillStyle = "#f5b82e";
    ctx.fillRect(0, 0, 1024, 14);
    ctx.fillRect(0, 146, 1024, 14);

    // Stylized gas flame icon badge on left
    ctx.beginPath();
    ctx.arc(82, 80, 42, 0, Math.PI * 2);
    ctx.fillStyle = "#f5b82e";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(82, 46);
    ctx.bezierCurveTo(106, 72, 106, 104, 82, 112);
    ctx.bezierCurveTo(58, 104, 58, 72, 82, 46);
    ctx.fillStyle = "#124c94";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(82, 70);
    ctx.bezierCurveTo(94, 84, 92, 100, 82, 105);
    ctx.bezierCurveTo(72, 100, 70, 84, 82, 70);
    ctx.fillStyle = "#ffdf6b";
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '900 56px "Segoe UI", Arial, sans-serif';
    ctx.fillText("STATION GAS BÁ DƠ", 564, 60, 796);
    ctx.fillStyle = "#ffe58f";
    ctx.font = '700 28px "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      delivery
        ? `LOADED: ${delivery.cylinderSize.toUpperCase()} → ${delivery.targetLocation.toUpperCase()}`
        : "COOKING GAS SHOWROOM · 24H MOTORBIKE DELIVERY",
      564,
      115,
      796,
    );
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, [delivery]);

  useEffect(
    () => () => {
      badgeTex.dispose();
    },
    [badgeTex],
  );

  useFrame((_, rawDt) => {
    if (localPlayerRuntime.indoor) return;
    const dt = Math.min(rawDt, 0.05);
    const g = bikeGroup.current;
    if (!g) return;
    if (delivery?.status === "ON_THE_WAY") {
      // Pull cleanly onto the real eastbound road lane (z = 1.75), then turn north (-Z) at x = 72.4 well before the east barricade
      travelDist.current = Math.min(36, travelDist.current + dt * 4.6);
      const d = travelDist.current;
      if (d <= 4.5) {
        const laneT = Math.min(1, d / 3.4);
        g.position.x = GAS_OUTDOOR_FRONT.bikeX + d;
        g.position.z = MathUtils.lerp(GAS_OUTDOOR_FRONT.bikeZ, 1.75, laneT);
        g.rotation.y =
          laneT < 1 ? MathUtils.lerp(0, 0.42, Math.sin(laneT * Math.PI)) : 0;
      } else if (d <= 8.2) {
        const turnT = (d - 4.5) / 3.7;
        const angle = turnT * (Math.PI / 2);
        const turnR = 3.65;
        g.position.x = GAS_OUTDOOR_FRONT.bikeX + 4.5 + Math.sin(angle) * turnR;
        g.position.z = 1.75 - (1 - Math.cos(angle)) * turnR;
        g.rotation.y = angle;
      } else {
        g.position.x = GAS_OUTDOOR_FRONT.bikeX + 8.15;
        g.position.z = -1.9 - (d - 8.2);
        g.rotation.y = Math.PI / 2;
      }
      g.visible = d < 35.5;
    } else {
      travelDist.current = 0;
      g.visible = true;
      g.position.set(GAS_OUTDOOR_FRONT.bikeX, 0.02, GAS_OUTDOOR_FRONT.bikeZ);
      g.rotation.set(0, GAS_OUTDOOR_FRONT.bikeYaw, 0);
    }
  });

  if (!near) return null;

  const loaded =
    delivery !== null &&
    (delivery.status === "LOADED_ON_BIKE" ||
      delivery.status === "ON_THE_WAY" ||
      delivery.status === "LOADING");
  const isRiding = delivery?.status === "ON_THE_WAY";
  const showRiderMounted = loaded && isRiding;
  const showRiderWaiting = loaded && !isRiding;

  const signZ = GAS_OUTDOOR_FRONT.entranceZ + GAS_OUTDOOR_FRONT.side * 0.615;

  return (
    <group>
      {/* Branded storefront fascia sign replacing generic Gas Station text */}
      <mesh
        position={[GAS_OUTDOOR_FRONT.x, 3.47, signZ]}
        rotation={[0, Math.PI, 0]}
      >
        <planeGeometry args={[5.96, 0.78]} />
        <meshBasicMaterial map={badgeTex} />
      </mesh>

      {/* Sidewalk steel display rack with sealed 12kg cooking gas cylinders clear of facade wall */}
      <group position={[GAS_OUTDOOR_FRONT.x - 2.35, 0.02, 5.14]}>
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <boxGeometry args={[0.92, 0.06, 0.44]} />
          <meshStandardMaterial
            color="#2c343d"
            metalness={0.7}
            roughness={0.45}
          />
        </mesh>
        <GasCylinderMesh
          size="12kg"
          variant="blue"
          sealed
          position={[-0.22, 0.06, 0]}
          castShadow
        />
        <GasCylinderMesh
          size="12kg"
          variant="red"
          sealed
          position={[0.22, 0.06, 0]}
          castShadow
        />
      </group>

      {/* Bá Dơ standing beside the loaded motorbike ready to mount & ride out */}
      {showRiderWaiting && (
        <Resident
          p={samStanding}
          pose={{ shirtColor: "#c85b1c", helmet: true }}
        />
      )}

      {/* Persistent Outdoor Delivery Motorbike — Bá Dơ hops right on the saddle & rides away! */}
      <group
        ref={bikeGroup}
        position={[GAS_OUTDOOR_FRONT.bikeX, 0.02, GAS_OUTDOOR_FRONT.bikeZ]}
        rotation={[0, GAS_OUTDOOR_FRONT.bikeYaw, 0]}
      >
        <DeliveryMotorbikeMesh
          hasCylinder={loaded}
          cylinderSize={delivery?.cylinderSize ?? "12kg"}
          strapped={loaded}
          highlightBeacon={loaded}
          isRiding={isRiding}
        >
          {showRiderMounted && (
            <group position={[0.02, -0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
              <Resident
                p={samRider}
                rider
                pose={{ shirtColor: "#c85b1c", helmet: true }}
              />
            </group>
          )}
        </DeliveryMotorbikeMesh>
      </group>
    </group>
  );
}
