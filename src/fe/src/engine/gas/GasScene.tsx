import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  type Group,
} from "three";
import { useDeliveryStore } from "../carriedState";
import { people, type Person } from "../people";
import { Resident } from "../Residents";
import { GasActors } from "./GasActors";
import {
  DeliveryHelmetMesh,
  DeliveryMotorbikeMesh,
  DigitalScaleMesh,
  DoubleBurnerStoveProp,
  FireExtinguisherProp,
  GasCylinderMesh,
  GasHoseProp,
  HandTruckMesh,
  MiniGasCanisterMesh,
  PortableStoveProp,
  RegulatorProp,
  ShowroomPlantProp,
} from "./GasProps";
import { gasAnimRef, useGasSim } from "./state";

function makeSignTexture({
  bg,
  border,
  title,
  subtitle,
  titleColor = "#ffffff",
  subColor = "#ffe58f",
  w = 768,
  h = 192,
  flameBadge = false,
}: {
  bg: string;
  border: string;
  title: string;
  subtitle?: string;
  titleColor?: string;
  subColor?: string;
  w?: number;
  h?: number;
  flameBadge?: boolean;
}) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  const centerX = flameBadge ? Math.round((148 + (w - 28)) / 2) : w / 2;
  const maxTextW = flameBadge ? w - 188 : w - 56;

  if (flameBadge) {
    const bx = 78;
    const by = h / 2;
    const r = Math.min(44, h * 0.31);
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fillStyle = "#f5b82e";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx, by - r * 0.72);
    ctx.bezierCurveTo(
      bx + r * 0.55,
      by - r * 0.15,
      bx + r * 0.55,
      by + r * 0.55,
      bx,
      by + r * 0.72,
    );
    ctx.bezierCurveTo(
      bx - r * 0.55,
      by + r * 0.55,
      bx - r * 0.55,
      by - r * 0.15,
      bx,
      by - r * 0.72,
    );
    ctx.fillStyle = "#124c94";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx, by - r * 0.18);
    ctx.bezierCurveTo(
      bx + r * 0.28,
      by + r * 0.15,
      bx + r * 0.24,
      by + r * 0.48,
      bx,
      by + r * 0.56,
    );
    ctx.bezierCurveTo(
      bx - r * 0.24,
      by + r * 0.48,
      bx - r * 0.28,
      by + r * 0.15,
      bx,
      by - r * 0.18,
    );
    ctx.fillStyle = "#ffe58f";
    ctx.fill();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = titleColor;
  if (subtitle) {
    ctx.font = `900 ${Math.round(h * 0.3)}px "Segoe UI", Arial, sans-serif`;
    ctx.fillText(title, centerX, h * 0.38, maxTextW);
    ctx.fillStyle = subColor;
    ctx.font = `700 ${Math.round(h * 0.165)}px "Segoe UI", Arial, sans-serif`;
    ctx.fillText(subtitle, centerX, h * 0.73, maxTextW);
  } else {
    ctx.font = `900 ${Math.round(h * 0.36)}px "Segoe UI", Arial, sans-serif`;
    ctx.fillText(title, centerX, h * 0.52, maxTextW);
  }
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const SignBoard = memo(function SignBoard({
  position,
  rotation = [0, 0, 0],
  size,
  bg,
  border,
  title,
  subtitle,
  titleColor,
  subColor,
  flameBadge = false,
  frameDepth = 0.05,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  size: [number, number];
  bg: string;
  border: string;
  title: string;
  subtitle?: string;
  titleColor?: string;
  subColor?: string;
  flameBadge?: boolean;
  frameDepth?: number;
}) {
  const tex = useMemo(
    () =>
      makeSignTexture({
        bg,
        border,
        title,
        subtitle,
        titleColor,
        subColor,
        w: flameBadge ? 1024 : 768,
        flameBadge,
      }),
    [bg, border, title, subtitle, titleColor, subColor, flameBadge],
  );
  useEffect(() => () => tex.dispose(), [tex]);

  return (
    <group position={position} rotation={rotation}>
      {/* Raised aluminum lightbox cabinet */}
      <mesh position={[0, 0, -frameDepth / 2]}>
        <boxGeometry args={[size[0] + 0.06, size[1] + 0.06, frameDepth]} />
        <meshStandardMaterial
          color="#1f2833"
          metalness={0.65}
          roughness={0.35}
        />
      </mesh>
      <mesh position={[0, 0, 0.018]}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={tex} />
      </mesh>
    </group>
  );
});

/** Bright flagship porcelain-terrazzo showroom floor tile texture. */
function useShowroomTileTexture() {
  const tex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#e6e9ec";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3600; i++) {
      const x = (i * 89) % 512;
      const y = (i * 193 + Math.floor(i / 5)) % 512;
      ctx.fillStyle =
        i % 3 === 0
          ? "rgba(110,122,135,0.1)"
          : i % 3 === 1
            ? "rgba(255,255,255,0.22)"
            : "rgba(185,175,160,0.09)";
      ctx.fillRect(x, y, 2, 2);
    }
    // Crisp architectural 2x2 porcelain tile grout
    ctx.strokeStyle = "rgba(130,142,155,0.38)";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 508);
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();

    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(6, 6);
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Diagonal yellow-black industrial hazard tape texture. */
function useHazardStripeTexture() {
  const tex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#f2b71d";
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = "#1b2128";
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x - 8, 64);
      ctx.lineTo(x - 32, 64);
      ctx.closePath();
      ctx.fill();
    }
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(5, 1);
    t.anisotropy = 4;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Soft painted outdoor street view visible through the open delivery bay & front window. */
function useStreetViewTexture(isNight: boolean) {
  const textures = useMemo(
    () =>
      [false, true].map((night) => {
        const canvas = document.createElement("canvas");
        canvas.width = 512;
        canvas.height = 384;
        const ctx = canvas.getContext("2d")!;
        // Sky gradient
        const sky = ctx.createLinearGradient(0, 0, 0, 220);
        if (night) {
          sky.addColorStop(0, "#0f1c2e");
          sky.addColorStop(1, "#1e3450");
        } else {
          sky.addColorStop(0, "#7eb8f0");
          sky.addColorStop(1, "#d8ecff");
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, 512, 230);
        // Distant skyline silhouettes
        ctx.fillStyle = night ? "#1a2a3f" : "#9cb8d4";
        [
          [20, 95, 70, 135],
          [105, 65, 65, 165],
          [190, 110, 80, 120],
          [295, 75, 75, 155],
          [390, 100, 95, 130],
        ].forEach(([bx, by, bw, bh]) => ctx.fillRect(bx, by, bw, bh));
        // Trees along Main Street
        ctx.fillStyle = night ? "#193a2b" : "#3b8c52";
        for (let x = 40; x <= 480; x += 95) {
          ctx.beginPath();
          ctx.arc(x, 212, 34, 0, Math.PI * 2);
          ctx.fill();
        }
        // Sidewalk & asphalt road
        ctx.fillStyle = night ? "#3b424b" : "#d8d1c2";
        ctx.fillRect(0, 230, 512, 55);
        ctx.fillStyle = night ? "#222830" : "#515a66";
        ctx.fillRect(0, 285, 512, 99);
        // Yellow road center double stripe
        ctx.fillStyle = "#e6b830";
        ctx.fillRect(0, 336, 512, 5);
        ctx.fillRect(0, 345, 512, 5);

        const t = new CanvasTexture(canvas);
        t.colorSpace = SRGBColorSpace;
        t.anisotropy = 4;
        return t;
      }),
    [],
  );
  useEffect(
    () => () => textures.forEach((texture) => texture.dispose()),
    [textures],
  );
  return textures[isNight ? 1 : 0];
}

/** Entrance welcome mat + motorbike bay floor stencil decals. */
function ShowroomFloorDecals() {
  const matTex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#162d47";
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = "#f5b82e";
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 484, 228);
    ctx.fillStyle = "#ffe58f";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '900 42px "Segoe UI", Arial, sans-serif';
    ctx.fillText("STATION GAS BÁ DƠ", 256, 102, 440);
    ctx.fillStyle = "#dce8f5";
    ctx.font = '700 24px "Segoe UI", Arial, sans-serif';
    ctx.fillText("WELCOME · SAFETY FIRST · 24H", 256, 168, 440);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);

  const bayTex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#2b3744";
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = "#f2b71d";
    ctx.lineWidth = 14;
    ctx.strokeRect(20, 20, 472, 472);
    // Painted dispatch arrow pointing toward street (+Z)
    ctx.fillStyle = "rgba(245, 184, 46, 0.35)";
    ctx.beginPath();
    ctx.moveTo(256, 440);
    ctx.lineTo(340, 320);
    ctx.lineTo(292, 320);
    ctx.lineTo(292, 180);
    ctx.lineTo(220, 180);
    ctx.lineTo(220, 320);
    ctx.lineTo(172, 320);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffe58f";
    ctx.textAlign = "center";
    ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
    ctx.fillText("DELIVERY MOTORBIKE BAY", 256, 95, 430);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);

  useEffect(
    () => () => {
      matTex.dispose();
      bayTex.dispose();
    },
    [matTex, bayTex],
  );

  return (
    <>
      {/* Welcome floor mat at front entrance */}
      <mesh position={[0, 0.016, -1.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.95, 0.95]} />
        <meshStandardMaterial map={matTex} roughness={0.92} />
      </mesh>
      {/* Subtle showroom aisle guidance strip leading to Alex's counter */}
      <mesh position={[0, 0.01, -4.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.55, 4.3]} />
        <meshStandardMaterial color="#d4dde6" roughness={0.62} />
      </mesh>
      {/* Dedicated dark epoxy storage floor pad (Z-STORE) */}
      <mesh position={[4.25, 0.01, -8.9]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.35, 5.9]} />
        <meshStandardMaterial color="#2f3c4a" roughness={0.55} />
      </mesh>
      {/* Dedicated epoxy Motorbike Bay floor with yellow parking box & arrow (Z-BIKE) */}
      <mesh position={[3.95, 0.01, -1.85]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, 3.15]} />
        <meshStandardMaterial map={bayTex} roughness={0.52} />
      </mesh>
    </>
  );
}

/** Live Delivery Schedule TV Monitor behind Alex showing city orders + active user delivery. */
function DeliveryScheduleBoard() {
  const active = useDeliveryStore((s) => s.active);
  const tex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 384;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#0e1d2f";
    ctx.fillRect(0, 0, 768, 384);
    ctx.strokeStyle = "#f5b82e";
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 752, 368);
    ctx.fillStyle = "#f5b82e";
    ctx.fillRect(14, 14, 740, 62);
    ctx.fillStyle = "#102033";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '900 32px "Segoe UI", Arial, sans-serif';
    ctx.fillText("DELIVERY SCHEDULE · LIVE DISPATCH TV", 384, 46, 710);

    const rows = [
      {
        order: active ? active.orderId : "GAS-100",
        dest: active ? active.targetLocation : "Sunny Diner",
        item: active
          ? `${active.quantity}x ${active.cylinderSize} (${active.tankMode})`
          : "2x 45kg Commercial",
        status: active
          ? active.status === "LOADED_ON_BIKE"
            ? "LOADED ON BIKE"
            : active.status === "ON_THE_WAY"
              ? "ON THE WAY"
              : "LOADING NOW…"
          : "DELIVERED",
        highlight: Boolean(active),
      },
      {
        order: "GAS-098",
        dest: "Maple Hearth Bakery",
        item: "1x 45kg Exchange",
        status: "DELIVERED",
        highlight: false,
      },
      {
        order: "GAS-097",
        dest: "Maple House",
        item: "1x 12kg Exchange",
        status: "DELIVERED",
        highlight: false,
      },
    ];

    ctx.textAlign = "left";
    rows.forEach((r, idx) => {
      const y = 112 + idx * 84;
      ctx.fillStyle = r.highlight ? "#1c4066" : "#15293e";
      ctx.fillRect(28, y - 24, 712, 68);
      ctx.fillStyle = r.highlight ? "#ffe58f" : "#dce5ef";
      ctx.font = '800 24px "Consolas", monospace';
      ctx.fillText(r.order, 44, y + 8);
      ctx.fillStyle = "#ffffff";
      ctx.font = '700 24px "Segoe UI", Arial, sans-serif';
      ctx.fillText(r.dest, 170, y + 8, 210);
      ctx.fillStyle = "#b7c9db";
      ctx.font = '600 22px "Segoe UI", Arial, sans-serif';
      ctx.fillText(r.item, 392, y + 8, 175);
      ctx.fillStyle = r.highlight ? "#54f59f" : "#80b89c";
      ctx.font = '900 20px "Segoe UI", Arial, sans-serif';
      ctx.fillText(r.status, 575, y + 8, 155);
    });

    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [active]);
  useEffect(() => () => tex.dispose(), [tex]);

  return (
    <group position={[0, 2.22, -11.8]}>
      <mesh position={[0, 0, -0.04]}>
        <boxGeometry args={[2.94, 1.52, 0.08]} />
        <meshStandardMaterial color="#181f27" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[2.8, 1.4]} />
        <meshBasicMaterial map={tex} />
      </mesh>
    </group>
  );
}

/** Backlit Price & Deposit Board + Framed Gas Leak Safety Guide. */
function PriceAndSafetyBoards() {
  const priceTex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#122942";
    ctx.fillRect(0, 0, 640, 512);
    ctx.strokeStyle = "#f5b82e";
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 624, 496);
    ctx.fillStyle = "#f5b82e";
    ctx.fillRect(14, 14, 612, 66);
    ctx.fillStyle = "#102033";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '900 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText("EXCHANGE OR NEW DEPOSIT", 320, 48, 590);

    const lines = [
      ["Portable Gas Canister", "$3.50"],
      ["12kg Cylinder (Exchange)", "$18.00"],
      ["12kg New (+$27 Deposit)", "$45.00"],
      ["45kg Commercial (Exch.)", "$62.00"],
      ["Safety Gas Regulator", "$12.00"],
      ["Reinforced Gas Hose", "$8.00"],
      ["Standard Delivery (1-2h)", "$2.00"],
      ["Express Delivery (30m)", "$5.00"],
    ];
    lines.forEach(([name, price], i) => {
      const y = 118 + i * 43;
      if (i % 2 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.05)";
        ctx.fillRect(24, y - 18, 592, 36);
      }
      ctx.fillStyle = "#eaf2fa";
      ctx.textAlign = "left";
      ctx.font = '700 23px "Segoe UI", Arial, sans-serif';
      ctx.fillText(name, 38, y, 420);
      ctx.fillStyle = "#ffe58f";
      ctx.textAlign = "right";
      ctx.font = '900 24px "Consolas", monospace';
      ctx.fillText(price, 602, y);
    });
    ctx.fillStyle = "#76f2a8";
    ctx.textAlign = "center";
    ctx.font = '800 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText("FREE STANDARD DELIVERY ON 2+ LARGE CYLINDERS", 320, 474, 590);

    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);

  const safetyTex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 384;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff9ed";
    ctx.fillRect(0, 0, 640, 384);
    ctx.strokeStyle = "#c92a22";
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, 624, 368);
    ctx.fillStyle = "#c92a22";
    ctx.fillRect(14, 14, 612, 72);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '900 32px "Segoe UI", Arial, sans-serif';
    ctx.fillText("GAS LEAK SAFETY GUIDE", 320, 50, 580);

    ctx.textAlign = "left";
    ctx.fillStyle = "#1d2630";
    const steps = [
      "1. TURN OFF the cylinder valve immediately",
      "2. OPEN all windows & doors for fresh air",
      "3. DO NOT switch on lights or flames",
      "4. CALL Station Gas Bá Dơ 24h technician",
    ];
    steps.forEach((s, i) => {
      ctx.font = '800 24px "Segoe UI", Arial, sans-serif';
      ctx.fillText(s, 40, 140 + i * 58, 560);
    });
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);

  useEffect(
    () => () => {
      priceTex.dispose();
      safetyTex.dispose();
    },
    [priceTex, safetyTex],
  );

  return (
    <>
      <group position={[-3.65, 2.24, -11.82]}>
        <mesh position={[0, 0, -0.04]}>
          <boxGeometry args={[2.22, 1.76, 0.07]} />
          <meshStandardMaterial
            color="#182028"
            metalness={0.55}
            roughness={0.35}
          />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[2.1, 1.65]} />
          <meshBasicMaterial map={priceTex} />
        </mesh>
      </group>
      {/* Mounted cleanly above the 2.16m showroom accessory rack top with zero clipping */}
      <group position={[-5.88, 2.98, -4.5]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0, -0.03]}>
          <boxGeometry args={[2.42, 1.46, 0.06]} />
          <meshStandardMaterial
            color="#252c35"
            metalness={0.5}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[2.3, 1.35]} />
          <meshBasicMaterial map={safetyTex} />
        </mesh>
      </group>
    </>
  );
}

/**
 * Full Flagship PBR Interior for Station Gas Bá Dơ (12m x 12m showroom + safety storage + motorbike bay).
 */
export function GasScene({ time = "Morning" }: { time?: string }) {
  const floorTex = useShowroomTileTexture();
  const hazardTex = useHazardStripeTexture();
  const isNight = time === "Night";
  const streetTex = useStreetViewTexture(isNight);

  const scaleKg = useGasSim((s) => s.scaleDisplayKg);
  const riderPhase = useGasSim((s) => s.riderPhase);
  const bikeHasCylinder = useGasSim((s) => s.bikeHasCylinder);
  const bikeStrapped = useGasSim((s) => s.bikeStrapped);
  const bikeCylinderSize = useGasSim((s) => s.bikeCylinderSize);
  const delivery = useDeliveryStore((s) => s.active);
  const bikeGroupRef = useRef<Group>(null);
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
  const riderOnIndoorBike = riderPhase === "DEPART_DELIVERY";

  useEffect(() => {
    useGasSim.getState().syncInteriorWithDelivery();
  }, []);

  useFrame(() => {
    if (bikeGroupRef.current) {
      bikeGroupRef.current.position.z = -2.25 + gasAnimRef.bikeDepartOffset;
    }
  });

  const showCylinderOnBike =
    bikeHasCylinder ||
    delivery?.status === "LOADED_ON_BIKE" ||
    delivery?.status === "ON_THE_WAY";
  const showStraps =
    bikeStrapped ||
    delivery?.status === "LOADED_ON_BIKE" ||
    delivery?.status === "ON_THE_WAY";
  const effectiveSize = delivery?.cylinderSize ?? bikeCylinderSize;

  return (
    <group>
      {/* Crisp multi-point flagship showroom & studio lighting */}
      <color attach="background" args={[isNight ? "#16212f" : "#dce8f4"]} />
      <hemisphereLight
        args={[
          isNight ? "#a2bddf" : "#ffffff",
          "#8a949e",
          isNight ? 0.8 : 1.25,
        ]}
      />
      <directionalLight
        castShadow
        position={[3.5, 7.2, -1.5]}
        intensity={isNight ? 0.85 : 1.2}
        color="#fffaf0"
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-normalBias={0.03}
      />
      {/* Warm reception counter accent + showroom shelf fill + storage bay bright light */}
      <pointLight
        position={[0, 3.4, -7.2]}
        intensity={11}
        distance={14}
        color="#fff3dc"
      />
      <pointLight
        position={[-3.6, 3.3, -4.5]}
        intensity={9}
        distance={12}
        color="#fff8ea"
      />
      <pointLight
        position={[3.8, 3.4, -7.8]}
        intensity={11}
        distance={12}
        color="#eef7ff"
      />
      <pointLight
        position={[3.6, 3.4, -2.2]}
        intensity={10}
        distance={11}
        color="#f2f8ff"
      />

      {/* Flagship Porcelain Tile Floor + Epoxy Work Zone Overlays + Welcome Mat */}
      <mesh position={[0, 0, -6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial
          map={floorTex}
          roughness={0.44}
          metalness={0.08}
        />
      </mesh>
      <ShowroomFloorDecals />

      {/* Yellow-black safety stripes bordering Cylinder Storage Cage & Motorbike Bay */}
      <mesh position={[4.27, 0.016, -5.92]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.32, 0.14]} />
        <meshBasicMaterial map={hazardTex} />
      </mesh>
      <mesh
        position={[2.54, 0.016, -8.88]}
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
      >
        <planeGeometry args={[5.78, 0.14]} />
        <meshBasicMaterial map={hazardTex} />
      </mesh>
      <mesh position={[3.95, 0.016, -3.48]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, 0.14]} />
        <meshBasicMaterial map={hazardTex} />
      </mesh>

      {/* Architectural Industrial Ceiling: Dark Steel I-Beams + Aluminum Exhaust Duct + 6 Suspended LED Bars */}
      <mesh position={[0, 4.1, -6]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial color="#d4dce4" roughness={0.85} />
      </mesh>
      {[-2.2, -5.2, -8.2, -11.0].map((bz) => (
        <mesh key={bz} position={[0, 3.98, bz]}>
          <boxGeometry args={[12, 0.22, 0.18]} />
          <meshStandardMaterial
            color="#2b3540"
            metalness={0.62}
            roughness={0.42}
          />
        </mesh>
      ))}
      {/* Overhead aluminum gas-safety ventilation duct above storage zone */}
      <group position={[4.2, 3.74, -6.2]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.16, 0.16, 10.6, 16]} />
          <meshStandardMaterial
            color="#bcc6d0"
            metalness={0.78}
            roughness={0.28}
          />
        </mesh>
        {[-4, -1.5, 1, 3.5].map((dz) => (
          <mesh key={dz} position={[0, 0.16, dz]}>
            <boxGeometry args={[0.04, 0.36, 0.05]} />
            <meshStandardMaterial
              color="#38424d"
              metalness={0.7}
              roughness={0.4}
            />
          </mesh>
        ))}
      </group>
      {/* 6 Suspended Linear LED Pendant Fixtures */}
      {[
        [-3.0, -3.5],
        [0.0, -3.5],
        [3.2, -3.5],
        [-3.0, -7.2],
        [0.0, -7.2],
        [3.2, -7.8],
      ].map(([lx, lz], idx) => (
        <group key={idx} position={[lx, 3.68, lz]}>
          {[-0.6, 0.6].map((wx) => (
            <mesh key={wx} position={[wx, 0.22, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.44, 6]} />
              <meshStandardMaterial
                color="#55606c"
                metalness={0.7}
                roughness={0.3}
              />
            </mesh>
          ))}
          <mesh>
            <boxGeometry args={[1.65, 0.065, 0.18]} />
            <meshStandardMaterial
              color="#252e38"
              metalness={0.58}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[0, -0.038, 0]}>
            <boxGeometry args={[1.54, 0.02, 0.13]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive="#f7fbff"
              emissiveIntensity={1.85}
            />
          </mesh>
        </group>
      ))}

      {/* Perimeter Walls: Warm Off-White Showroom Plaster + Deep Navy Wainscot + Brushed Aluminum Rail + Baseboard */}
      {[
        {
          pos: [0, 2.05, -12] as [number, number, number],
          rot: [0, 0, 0] as [number, number, number],
          w: 12,
        },
        {
          pos: [-6, 2.05, -6] as [number, number, number],
          rot: [0, Math.PI / 2, 0] as [number, number, number],
          w: 12,
        },
        {
          pos: [6, 2.05, -6] as [number, number, number],
          rot: [0, -Math.PI / 2, 0] as [number, number, number],
          w: 12,
        },
      ].map((wall, i) => (
        <group key={i} position={wall.pos} rotation={wall.rot}>
          <mesh receiveShadow>
            <planeGeometry args={[wall.w, 4.1]} />
            <meshStandardMaterial color="#eef1f5" roughness={0.82} />
          </mesh>
          <mesh position={[0, -1.48, 0.02]}>
            <planeGeometry args={[wall.w, 1.14]} />
            <meshStandardMaterial color="#163252" roughness={0.62} />
          </mesh>
          {/* Gold accent pinstripe & brushed aluminum wainscot rail */}
          <mesh position={[0, -0.9, 0.025]}>
            <boxGeometry args={[wall.w, 0.055, 0.04]} />
            <meshStandardMaterial
              color="#d4dde6"
              metalness={0.62}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0, -0.945, 0.026]}>
            <boxGeometry args={[wall.w, 0.025, 0.035]} />
            <meshStandardMaterial color="#f5b82e" roughness={0.38} />
          </mesh>
          {/* Dark skirting baseboard */}
          <mesh position={[0, -2.0, 0.025]}>
            <boxGeometry args={[wall.w, 0.1, 0.035]} />
            <meshStandardMaterial color="#1d242c" roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Architectural Slatted Warm-Oak Feature Wall Behind Counter */}
      <group position={[0, 1.95, -11.93]}>
        <mesh>
          <boxGeometry args={[4.4, 3.9, 0.04]} />
          <meshStandardMaterial color="#15263a" roughness={0.7} />
        </mesh>
        {Array.from({ length: 19 }, (_, i) => -2.07 + i * 0.23).map((sx, i) => (
          <mesh key={i} position={[sx, 0, 0.03]}>
            <boxGeometry args={[0.08, 3.85, 0.045]} />
            <meshStandardMaterial color="#9e7147" roughness={0.58} />
          </mesh>
        ))}
      </group>

      {/* Front Facade Wall: Left Showroom Glass Window + Center Aluminum Glass Doors + Right Corrugated Rolling Bay */}
      <group position={[0, 0, 0]}>
        {/* Left showroom storefront framing & glass looking out to street */}
        <mesh position={[-3.7, 0.45, -0.04]}>
          <boxGeometry args={[4.6, 0.9, 0.16]} />
          <meshStandardMaterial color="#163252" roughness={0.65} />
        </mesh>
        <mesh position={[-3.7, 3.45, -0.04]}>
          <boxGeometry args={[4.6, 1.3, 0.16]} />
          <meshStandardMaterial color="#e5eaf0" roughness={0.82} />
        </mesh>
        {/* Layered outdoor street view outside left window */}
        <mesh position={[-3.7, 1.85, 0.05]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[4.2, 2.0]} />
          <meshBasicMaterial map={streetTex} />
        </mesh>
        {/* Black aluminum window mullions */}
        {[-5.8, -3.7, -1.6].map((mx) => (
          <mesh key={mx} position={[mx, 1.85, -0.04]}>
            <boxGeometry args={[0.09, 2.05, 0.16]} />
            <meshStandardMaterial
              color="#202832"
              metalness={0.65}
              roughness={0.32}
            />
          </mesh>
        ))}
        {/* Center glass doorway transom & aluminum door frames with stainless push bars */}
        <mesh position={[0, 3.3, -0.04]}>
          <boxGeometry args={[2.8, 1.6, 0.16]} />
          <meshStandardMaterial color="#163252" roughness={0.65} />
        </mesh>
        {[-1.35, 1.35].map((dx) => (
          <mesh key={dx} position={[dx, 1.25, -0.04]}>
            <boxGeometry args={[0.12, 2.5, 0.18]} />
            <meshStandardMaterial
              color="#202832"
              metalness={0.65}
              roughness={0.32}
            />
          </mesh>
        ))}
        <mesh position={[0, 1.25, 0.04]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[2.56, 2.48]} />
          <meshBasicMaterial map={streetTex} transparent opacity={0.42} />
        </mesh>
        {/* Right Delivery Bay — Corrugated Rolling Steel Shutter Slats overhead */}
        <group position={[3.7, 3.42, -0.04]}>
          <mesh>
            <boxGeometry args={[4.6, 1.36, 0.2]} />
            <meshStandardMaterial
              color="#4b5764"
              metalness={0.65}
              roughness={0.38}
            />
          </mesh>
          {[-0.52, -0.32, -0.12, 0.08, 0.28, 0.48].map((sy, idx) => (
            <mesh key={idx} position={[0, sy, -0.11]}>
              <boxGeometry args={[4.52, 0.06, 0.03]} />
              <meshStandardMaterial
                color="#707e8d"
                metalness={0.7}
                roughness={0.32}
              />
            </mesh>
          ))}
        </group>
        {/* Amber bay safety strobe beacon beside shutter track */}
        <mesh position={[1.52, 2.62, -0.15]}>
          <cylinderGeometry args={[0.06, 0.065, 0.14, 14]} />
          <meshStandardMaterial
            color="#f5b82e"
            emissive="#ffaa00"
            emissiveIntensity={1.2}
          />
        </mesh>
        {/* Layered outdoor street view through open delivery bay */}
        <mesh position={[3.7, 1.37, 0.05]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[4.4, 2.74]} />
          <meshBasicMaterial map={streetTex} />
        </mesh>

        {/* Front interior signs: EXIT & OPEN 24 HOURS */}
        <SignBoard
          position={[0, 2.86, -0.14]}
          rotation={[0, Math.PI, 0]}
          size={[1.2, 0.34]}
          bg="#0f6435"
          border="#7cf2aa"
          title="EXIT"
          titleColor="#ffffff"
        />
        <SignBoard
          position={[-3.7, 3.35, -0.14]}
          rotation={[0, Math.PI, 0]}
          size={[2.6, 0.58]}
          bg="#102b4c"
          border="#f5b82e"
          title="OPEN 24 HOURS"
          subtitle="FAST MOTORBIKE GAS DELIVERY"
        />
      </group>

      {/* Main Brand Lightbox Sign & Live Boards */}
      <SignBoard
        position={[0, 3.44, -11.79]}
        size={[5.6, 0.82]}
        bg="#0f2c4f"
        border="#f5b82e"
        title="STATION GAS BÁ DƠ"
        subtitle="COOKING GAS SHOWROOM · SEALED CYLINDERS · 24H DELIVERY"
        flameBadge
        frameDepth={0.09}
      />
      <DeliveryScheduleBoard />
      <PriceAndSafetyBoards />

      {/* Z-COUNT: Flagship Oak & Navy Fluted Reception Counter with Warm Under-LED */}
      <group position={[0, 0, -7.58]}>
        {/* Main counter body */}
        <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 1.04, 0.96]} />
          <meshStandardMaterial color="#163252" roughness={0.5} />
        </mesh>
        {/* Vertical fluted wood/navy decorative ribs across front panel */}
        {Array.from({ length: 15 }, (_, i) => -1.54 + i * 0.22).map((rx, i) => (
          <mesh key={i} position={[rx, 0.5, 0.485]}>
            <boxGeometry args={[0.055, 0.86, 0.035]} />
            <meshStandardMaterial color="#224975" roughness={0.45} />
          </mesh>
        ))}
        {/* Gold top reveal trim & warm glowing under-counter LED toe kick */}
        <mesh position={[0, 0.96, 0.49]}>
          <boxGeometry args={[3.42, 0.06, 0.025]} />
          <meshStandardMaterial color="#f5b82e" roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.05, 0.47]}>
          <boxGeometry args={[3.32, 0.04, 0.03]} />
          <meshStandardMaterial
            color="#ffe58f"
            emissive="#ffcb47"
            emissiveIntensity={1.6}
          />
        </mesh>
        {/* Front counter brand emblem plaque (sits proudly clear of fluted ribs) */}
        <SignBoard
          position={[0, 0.55, 0.54]}
          size={[1.85, 0.42]}
          bg="#0e2540"
          border="#f5b82e"
          title="STATION GAS BÁ DƠ"
          subtitle="ORDER & DISPATCH COUNTER"
          flameBadge
          frameDepth={0.03}
        />
        {/* Warm natural oak tabletop + brushed stainless service mat */}
        <mesh position={[0, 1.06, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.52, 0.065, 1.06]} />
          <meshStandardMaterial color="#b98b5b" roughness={0.46} />
        </mesh>
        <mesh position={[0.1, 1.1, 0.05]}>
          <boxGeometry args={[1.05, 0.01, 0.52]} />
          <meshStandardMaterial
            color="#d0d8e0"
            metalness={0.58}
            roughness={0.3}
          />
        </mesh>
        {/* POS terminal, contactless card tap reader & thermal receipt printer (deposit-receipt) */}
        <group position={[-0.98, 1.095, 0.06]}>
          <mesh position={[0, 0.06, 0]}>
            <boxGeometry args={[0.26, 0.12, 0.22]} />
            <meshStandardMaterial color="#1d242c" roughness={0.42} />
          </mesh>
          <group position={[0, 0.26, -0.05]} rotation={[-0.25, 0, 0]}>
            <mesh>
              <boxGeometry args={[0.38, 0.26, 0.04]} />
              <meshStandardMaterial color="#181e24" roughness={0.38} />
            </mesh>
            <mesh position={[0, 0, 0.028]}>
              <planeGeometry args={[0.33, 0.21]} />
              <meshBasicMaterial color="#1e6ab0" />
            </mesh>
          </group>
          {/* Contactless card reader */}
          <group position={[-0.28, 0.05, 0.18]} rotation={[-0.45, 0.15, 0]}>
            <mesh>
              <boxGeometry args={[0.11, 0.045, 0.16]} />
              <meshStandardMaterial color="#252c35" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.029, -0.01]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.075, 0.06]} />
              <meshBasicMaterial color="#4df29c" />
            </mesh>
          </group>
          {/* Thermal receipt printer & printed slip */}
          <mesh position={[0.36, 0.07, 0.04]}>
            <boxGeometry args={[0.17, 0.14, 0.2]} />
            <meshStandardMaterial color="#2a313a" roughness={0.48} />
          </mesh>
          <mesh position={[0.36, 0.17, 0.06]} rotation={[0.2, 0, 0]}>
            <planeGeometry args={[0.09, 0.12]} />
            <meshBasicMaterial color="#fffdf7" />
          </mesh>
        </group>
        {/* Acrylic showroom display stand for sample mini canister & brass regulator */}
        <mesh position={[1.02, 1.108, 0.12]}>
          <boxGeometry args={[0.62, 0.025, 0.34]} />
          <meshStandardMaterial color="#182a40" roughness={0.3} />
        </mesh>
        <MiniGasCanisterMesh position={[1.16, 1.12, 0.12]} />
        <RegulatorProp position={[0.85, 1.12, 0.14]} />
      </group>

      {/* Back-Left Dispatch Desk, File Cabinet, Water Cooler & Showroom Plant */}
      <group position={[-4.15, 0, -10.65]}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.0, 0.9, 1.25]} />
          <meshStandardMaterial color="#2b3847" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.92, 0]}>
          <boxGeometry args={[3.08, 0.05, 1.32]} />
          <meshStandardMaterial color="#b98b5b" roughness={0.48} />
        </mesh>
        {/* Office laptop & binders on dispatch desk */}
        <mesh position={[-0.4, 0.97, 0.1]}>
          <boxGeometry args={[0.38, 0.025, 0.26]} />
          <meshStandardMaterial
            color="#bfc8d2"
            metalness={0.7}
            roughness={0.28}
          />
        </mesh>
        <mesh position={[-0.4, 1.09, -0.02]} rotation={[-0.2, 0, 0]}>
          <boxGeometry args={[0.38, 0.24, 0.02]} />
          <meshStandardMaterial color="#232c36" roughness={0.35} />
        </mesh>
        {/* Tall office water dispenser beside desk */}
        <group position={[1.25, 0, 0.22]}>
          <mesh position={[0, 0.48, 0]} castShadow>
            <boxGeometry args={[0.36, 0.96, 0.36]} />
            <meshStandardMaterial color="#e8edf2" roughness={0.4} />
          </mesh>
          <mesh position={[0, 1.18, 0]}>
            <cylinderGeometry args={[0.13, 0.14, 0.42, 16]} />
            <meshStandardMaterial
              color="#79c5f2"
              transparent
              opacity={0.72}
              roughness={0.18}
            />
          </mesh>
        </group>
      </group>
      {/* Greenery flanking backdrop wall for flagship warmth */}
      <ShowroomPlantProp position={[-2.15, 0, -11.2]} scale={1.1} />
      <ShowroomPlantProp position={[2.15, 0, -11.2]} scale={1.1} />

      {/* Front-Left Customer Waiting Lounge Bench + Potted Plant */}
      <group position={[-4.65, 0, -1.25]}>
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.45, 0.1, 0.56]} />
          <meshStandardMaterial color="#18385c" roughness={0.62} />
        </mesh>
        {[-0.58, 0.58].map((lx) => (
          <mesh key={lx} position={[lx, 0.22, 0]} castShadow>
            <boxGeometry args={[0.07, 0.44, 0.48]} />
            <meshStandardMaterial
              color="#252c35"
              metalness={0.68}
              roughness={0.38}
            />
          </mesh>
        ))}
        <ShowroomPlantProp position={[-0.92, 0, 0.05]} scale={0.95} />
      </group>

      {/* Z-ACC: Left Wall Showroom Accessories Rack & Stove Demo Counter with LED Shelf Lighting */}
      <group position={[-4.95, 0, -4.5]}>
        {/* Back display panel */}
        <mesh position={[-0.68, 1.08, 0]}>
          <boxGeometry args={[0.06, 2.16, 4.54]} />
          <meshStandardMaterial color="#1e2a38" roughness={0.65} />
        </mesh>
        {/* Heavy dark-charcoal showroom rack uprights */}
        {[
          [-0.65, -2.22],
          [0.65, -2.22],
          [-0.65, 0.0],
          [0.65, 0.0],
          [-0.65, 2.22],
          [0.65, 2.22],
        ].map(([px, pz], i) => (
          <mesh key={i} position={[px, 1.08, pz]} castShadow>
            <boxGeometry args={[0.065, 2.16, 0.065]} />
            <meshStandardMaterial
              color="#222b35"
              metalness={0.7}
              roughness={0.35}
            />
          </mesh>
        ))}
        {/* 4 oak-edged steel showroom shelves + glowing warm LED strips underneath */}
        {[0.22, 0.72, 1.22, 1.72].map((y) => (
          <group key={y} position={[0, y, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1.34, 0.05, 4.5]} />
              <meshStandardMaterial
                color="#3b4856"
                metalness={0.45}
                roughness={0.45}
              />
            </mesh>
            {/* Front gold price-channel lip */}
            <mesh position={[0.675, 0, 0]}>
              <boxGeometry args={[0.015, 0.045, 4.48]} />
              <meshStandardMaterial color="#f5b82e" roughness={0.38} />
            </mesh>
            {/* Under-shelf warm LED light bar */}
            {y > 0.5 && (
              <mesh position={[0.48, -0.032, 0]}>
                <boxGeometry args={[0.04, 0.015, 4.3]} />
                <meshStandardMaterial
                  color="#fff8e0"
                  emissive="#ffe299"
                  emissiveIntensity={1.5}
                />
              </mesh>
            )}
          </group>
        ))}

        {/* Tier 3 Front: Portable Gas Canisters (portable-gas-canister) */}
        {[1.18, 1.4, 1.62, 1.84, 2.02].map((z, i) => (
          <MiniGasCanisterMesh key={i} position={[0.35, 1.245, z]} />
        ))}
        {/* Tier 2 Front: Extra mini canister packs */}
        {[1.25, 1.5, 1.75, 2.0].map((z, i) => (
          <MiniGasCanisterMesh key={i} position={[0.35, 0.745, z]} />
        ))}
        {/* Tier 3 Mid: Safety Gas Regulators (gas-regulator) */}
        {[0.2, 0.48, 0.76].map((z, i) => (
          <RegulatorProp key={i} position={[0.32, 1.245, z]} />
        ))}
        {/* Tier 2 Mid: Coiled Reinforced Gas Hoses (gas-hose) */}
        {[-0.25, 0.12, 0.49].map((z, i) => (
          <GasHoseProp key={i} position={[0.32, 0.745, z]} />
        ))}
        {/* Tier 3 Rear: Stainless Double-Burner Showroom Stove + Portable Stoves (portable-stove) */}
        <DoubleBurnerStoveProp
          position={[0.2, 1.245, -1.25]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <PortableStoveProp position={[0.25, 1.245, -1.92]} />
        <PortableStoveProp position={[0.25, 0.745, -1.45]} />
        {/* Tier 4: Cylinder Valves & Gas Leak Detectors */}
        <group position={[0.34, 1.745, -0.45]}>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.04, 0.045, 0.12, 12]} />
            <meshStandardMaterial
              color="#d4a63a"
              metalness={0.85}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0, 0.13, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.025, 14]} />
            <meshStandardMaterial color="#c92a22" roughness={0.4} />
          </mesh>
        </group>
        {/* Gas Leak Detector display units with glowing green LEDs */}
        {[-1.8, -1.42].map((dz, idx) => (
          <group key={idx} position={[0.36, 1.745, dz]}>
            <mesh position={[0, 0.09, 0]}>
              <boxGeometry args={[0.14, 0.18, 0.24]} />
              <meshStandardMaterial color="#f5f8fc" roughness={0.32} />
            </mesh>
            <mesh position={[0.074, 0.12, 0]}>
              <sphereGeometry args={[0.017, 10, 10]} />
              <meshStandardMaterial
                color="#22e574"
                emissive="#19d466"
                emissiveIntensity={1.7}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Fire & Safety Corner: Red Fire Cabinet + Wall-Mounted ABC Fire Extinguisher + Alarm Bell */}
      <group position={[-5.78, 0, -7.8]}>
        <mesh position={[-0.08, 1.0, 0]} castShadow>
          <boxGeometry args={[0.24, 0.9, 0.52]} />
          <meshStandardMaterial
            color="#b8221a"
            roughness={0.4}
            metalness={0.35}
          />
        </mesh>
        {/* Red fire alarm bell above */}
        <mesh position={[-0.04, 1.78, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.11, 0.12, 0.07, 18]} />
          <meshStandardMaterial
            color="#d4261c"
            metalness={0.55}
            roughness={0.28}
          />
        </mesh>
        <FireExtinguisherProp
          position={[0.14, 0.65, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
      </group>

      {/* Z-STORE: Safety-Grade Cylinder Storage Cage with Steel Bars & Industrial Floor Pallets */}
      <group>
        {/* Heavy yellow-and-charcoal safety cage frame */}
        {[
          [2.75, -6.15],
          [5.72, -6.15],
          [2.75, -8.8],
          [2.75, -11.35],
          [5.72, -11.35],
        ].map(([cx, cz], i) => (
          <mesh key={i} position={[cx, 1.22, cz]} castShadow>
            <boxGeometry args={[0.085, 2.44, 0.085]} />
            <meshStandardMaterial
              color="#f2b71d"
              metalness={0.45}
              roughness={0.38}
            />
          </mesh>
        ))}
        {/* Top & mid horizontal safety retaining beams */}
        {[1.15, 2.42].map((ry) => (
          <group key={ry}>
            <mesh position={[4.24, ry, -6.15]}>
              <boxGeometry args={[3.06, 0.065, 0.065]} />
              <meshStandardMaterial
                color="#252e38"
                metalness={0.72}
                roughness={0.38}
              />
            </mesh>
            <mesh position={[2.75, ry, -10.08]}>
              <boxGeometry args={[0.065, 0.065, 2.65]} />
              <meshStandardMaterial
                color="#252e38"
                metalness={0.72}
                roughness={0.38}
              />
            </mesh>
          </group>
        ))}
        {/* Vertical safety mesh bars along rear storage section */}
        {[-9.2, -9.6, -10.0, -10.4, -10.8, -11.15].map((bz) => (
          <mesh key={bz} position={[2.75, 1.22, bz]}>
            <cylinderGeometry args={[0.014, 0.014, 2.38, 8]} />
            <meshStandardMaterial
              color="#394450"
              metalness={0.72}
              roughness={0.36}
            />
          </mesh>
        ))}

        {/* Molded industrial pallets raising full & empty tanks off epoxy floor */}
        <mesh position={[3.8, 0.045, -7.58]} receiveShadow>
          <boxGeometry args={[1.65, 0.09, 1.45]} />
          <meshStandardMaterial color="#174475" roughness={0.62} />
        </mesh>
        <mesh position={[4.05, 0.045, -9.85]} receiveShadow>
          <boxGeometry args={[2.0, 0.09, 1.15]} />
          <meshStandardMaterial color="#174475" roughness={0.62} />
        </mesh>
        <mesh position={[5.18, 0.045, -6.82]} receiveShadow>
          <boxGeometry args={[1.0, 0.09, 1.25]} />
          <meshStandardMaterial color="#3c4652" roughness={0.65} />
        </mesh>

        {/* Storage signs (FR-CGS-01) */}
        <SignBoard
          position={[4.24, 2.76, -6.15]}
          size={[2.65, 0.56]}
          bg="#b81d18"
          border="#f5b82e"
          title="NO SMOKING · FLAMMABLE"
          subtitle="AUTHORIZED HANDLING ONLY"
        />
        <SignBoard
          position={[5.88, 2.62, -9.05]}
          rotation={[0, -Math.PI / 2, 0]}
          size={[2.6, 0.56]}
          bg="#12508c"
          border="#76d7ff"
          title="FULL CYLINDERS — SEALED"
          subtitle="12KG HOME · 45KG COMMERCIAL"
        />
        <SignBoard
          position={[5.88, 2.62, -6.4]}
          rotation={[0, -Math.PI / 2, 0]}
          size={[2.0, 0.52]}
          bg="#49535e"
          border="#cfd6de"
          title="EMPTY TANKS RETURN"
          subtitle="EXCHANGE ZONE"
        />
        <SignBoard
          position={[2.4, 1.72, -5.8]}
          rotation={[0, -Math.PI / 4, 0]}
          size={[1.18, 0.34]}
          bg="#126342"
          border="#7cf2aa"
          title="CHECK SEAL & WEIGHT"
        />

        {/* 6 Sealed Full 12kg Cylinders resting neatly on blue pallet */}
        {[
          [3.2, -7.2, "blue"],
          [3.78, -7.2, "blue"],
          [4.35, -7.2, "red"],
          [3.2, -7.95, "blue"],
          [3.78, -7.95, "red"],
          [4.35, -7.95, "blue"],
        ].map(([x, z, variant], i) => (
          <GasCylinderMesh
            key={i}
            size="12kg"
            variant={variant as "blue" | "red"}
            sealed
            position={[x as number, 0.09, z as number]}
            castShadow={i < 3}
          />
        ))}

        {/* 3 Tall Industrial 45kg Cylinders on rear pallet */}
        {[
          [3.35, -9.85],
          [4.05, -9.85],
          [4.75, -9.85],
        ].map(([x, z], i) => (
          <GasCylinderMesh
            key={i}
            size="45kg"
            variant="slate"
            sealed
            position={[x, 0.09, z]}
            castShadow={i === 0}
          />
        ))}

        {/* 4 Empty Return Tanks on grey pallet */}
        {[
          [4.95, -6.55],
          [5.4, -6.55],
          [4.95, -7.1],
          [5.4, -7.1],
        ].map(([x, z], i) => (
          <GasCylinderMesh
            key={i}
            size="12kg"
            variant="empty"
            sealed={false}
            position={[x, 0.09, z]}
          />
        ))}

        {/* Yellow Cylinder Hand Truck parked beside 45kg zone */}
        <HandTruckMesh position={[2.9, 0, -9.05]} rotation={[0, -0.5, 0]} />
      </group>

      {/* Digital Weight Scale with live kg LED readout */}
      <DigitalScaleMesh
        position={[2.38, 0, -5.8]}
        rotation={[0, -Math.PI * 0.65, 0]}
        weightKg={scaleKg}
      />

      {/* Spare Rider Helmet Wall Shelf on Right Wall beside Motorbike Bay */}
      <group position={[5.8, 1.55, -2.3]}>
        <mesh>
          <boxGeometry args={[0.32, 0.04, 0.9]} />
          <meshStandardMaterial
            color="#2a3440"
            metalness={0.6}
            roughness={0.4}
          />
        </mesh>
        <DeliveryHelmetMesh position={[0, 0.14, -0.22]} />
        <DeliveryHelmetMesh position={[0, 0.14, 0.22]} />
      </group>

      {/* Z-BIKE: Interior Delivery Motorbike parked in open rolling shutter bay */}
      <group ref={bikeGroupRef} position={[3.65, 0, -2.25]}>
        <DeliveryMotorbikeMesh
          rotation={[0, -Math.PI / 2, 0]}
          hasCylinder={showCylinderOnBike}
          cylinderSize={effectiveSize}
          strapped={showStraps}
          highlightBeacon={showStraps}
          isRiding={riderOnIndoorBike}
        >
          {riderOnIndoorBike && (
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

      {/* Coordinated 2 NPCs (Alex Miller + Sam Tran with 6-stage motorbike loading) */}
      <GasActors />
    </group>
  );
}
