import { memo, useEffect, useMemo, type ReactNode } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";

function makeLabelTexture(
  bg: string,
  stripe: string,
  title: string,
  subtitle: string,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillRect(0, 110, 512, 18);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '900 44px "Segoe UI", Arial, sans-serif';
  ctx.fillText(title, 256, 54, 470);
  ctx.fillStyle = "#ffe58f";
  ctx.font = '700 24px "Segoe UI", Arial, sans-serif';
  ctx.fillText(subtitle, 256, 92, 470);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const labelTextureCache = new Map<
  string,
  { tex: CanvasTexture; refs: number }
>();

function acquireLabelTexture(
  key: string,
  bg: string,
  stripe: string,
  title: string,
  subtitle: string,
) {
  const existing = labelTextureCache.get(key);
  if (existing) {
    existing.refs++;
    return existing.tex;
  }
  const tex = makeLabelTexture(bg, stripe, title, subtitle);
  labelTextureCache.set(key, { tex, refs: 1 });
  return tex;
}

function releaseLabelTexture(key: string) {
  const existing = labelTextureCache.get(key);
  if (!existing) return;
  existing.refs--;
  if (existing.refs <= 0) {
    existing.tex.dispose();
    labelTextureCache.delete(key);
  }
}

/** Realistic welded steel LPG cooking gas cylinder (12kg home or 45kg commercial). */
export const GasCylinderMesh = memo(function GasCylinderMesh({
  size = "12kg",
  variant = "blue",
  sealed = true,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  castShadow = false,
}: {
  size?: "12kg" | "45kg";
  variant?: "blue" | "red" | "slate" | "empty";
  sealed?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  castShadow?: boolean;
}) {
  const isLarge = size === "45kg";
  const radius = isLarge ? 0.185 : 0.155;
  const bodyH = isLarge ? 0.92 : 0.42;
  const footH = 0.045;
  const bodyColor =
    variant === "empty"
      ? "#9aa6b2"
      : variant === "red"
        ? "#d93d30"
        : variant === "slate"
          ? "#60778f"
          : "#2476cc";

  const cacheKey = `${size}:${variant}:${sealed ? 1 : 0}`;
  const labelTex = useMemo(
    () =>
      acquireLabelTexture(
        cacheKey,
        bodyColor,
        variant === "empty" ? "#525c65" : "#f5b82e",
        variant === "empty"
          ? "EMPTY TANK"
          : isLarge
            ? "45 KG · LPG"
            : "12 KG · LPG",
        variant === "empty"
          ? "RETURN ONLY"
          : sealed
            ? "SEALED · SAFE"
            : "COOKING GAS",
      ),
    [cacheKey, bodyColor, isLarge, sealed, variant],
  );
  useEffect(() => () => releaseLabelTexture(cacheKey), [cacheKey]);

  const baseY = footH + bodyH / 2;
  const shoulderY = footH + bodyH;
  const collarY = shoulderY + radius * 0.62;

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Welded base foot ring */}
      <mesh position={[0, footH / 2, 0]} castShadow={castShadow} receiveShadow>
        <cylinderGeometry args={[radius * 0.88, radius * 0.94, footH, 20]} />
        <meshStandardMaterial
          color={bodyColor}
          metalness={0.34}
          roughness={0.42}
        />
      </mesh>
      {/* Lower rounded belly */}
      <mesh
        position={[0, footH + 0.02, 0]}
        scale={[1, 0.35, 1]}
        castShadow={castShadow}
      >
        <sphereGeometry args={[radius, 20, 10]} />
        <meshStandardMaterial
          color={bodyColor}
          metalness={0.34}
          roughness={0.34}
        />
      </mesh>
      {/* Main cylindrical steel tank body */}
      <mesh position={[0, baseY, 0]} castShadow={castShadow} receiveShadow>
        <cylinderGeometry args={[radius, radius, bodyH, 24]} />
        <meshStandardMaterial
          color={bodyColor}
          metalness={0.36}
          roughness={0.32}
        />
      </mesh>
      {/* Welded horizontal center seam */}
      <mesh position={[0, baseY, 0]}>
        <cylinderGeometry args={[radius + 0.005, radius + 0.005, 0.014, 24]} />
        <meshStandardMaterial
          color="#26323d"
          metalness={0.45}
          roughness={0.45}
        />
      </mesh>
      {/* Wrap-around safety & weight label band */}
      <mesh position={[0, baseY + bodyH * 0.14, 0]}>
        <cylinderGeometry
          args={[
            radius + 0.006,
            radius + 0.006,
            isLarge ? 0.15 : 0.11,
            24,
            1,
            true,
          ]}
        />
        <meshStandardMaterial
          map={labelTex}
          roughness={0.42}
          metalness={0.08}
        />
      </mesh>
      {/* Upper domed shoulder */}
      <mesh
        position={[0, shoulderY, 0]}
        scale={[1, 0.56, 1]}
        castShadow={castShadow}
      >
        <sphereGeometry
          args={[radius, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]}
        />
        <meshStandardMaterial
          color={bodyColor}
          metalness={0.36}
          roughness={0.3}
        />
      </mesh>
      {/* Protective steel valve collar shroud */}
      <mesh position={[0, collarY + 0.03, 0]} castShadow={castShadow}>
        <cylinderGeometry
          args={[radius * 0.58, radius * 0.54, 0.11, 18, 1, true]}
        />
        <meshStandardMaterial
          color={bodyColor}
          metalness={0.38}
          roughness={0.34}
          side={2}
        />
      </mesh>
      {/* Top collar lip ring */}
      <mesh position={[0, collarY + 0.085, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius * 0.58, 0.011, 8, 20]} />
        <meshStandardMaterial
          color={bodyColor}
          metalness={0.38}
          roughness={0.3}
        />
      </mesh>
      {/* Machined brass valve body */}
      <mesh position={[0, collarY + 0.025, 0]}>
        <cylinderGeometry args={[0.024, 0.028, 0.075, 12]} />
        <meshStandardMaterial
          color="#d4a63a"
          metalness={0.85}
          roughness={0.25}
        />
      </mesh>
      {/* Valve outlet nozzle */}
      <mesh
        position={[0.032, collarY + 0.035, 0]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.012, 0.012, 0.045, 10]} />
        <meshStandardMaterial
          color="#c99a2e"
          metalness={0.85}
          roughness={0.28}
        />
      </mesh>
      {/* Valve handwheel */}
      <mesh position={[0, collarY + 0.068, 0]}>
        <cylinderGeometry args={[0.036, 0.032, 0.016, 14]} />
        <meshStandardMaterial color="#21262c" roughness={0.6} />
      </mesh>
      {/* Bright heat-shrink safety seal cap when full & sealed */}
      {sealed && variant !== "empty" && (
        <mesh position={[0, collarY + 0.078, 0]}>
          <cylinderGeometry args={[0.039, 0.039, 0.036, 14]} />
          <meshStandardMaterial
            color="#f5c41f"
            emissive="#8a6800"
            emissiveIntensity={0.28}
            roughness={0.3}
          />
        </mesh>
      )}
    </group>
  );
});

/** Slim metallic portable butane gas canister (for shelf & player first-person hand). */
export const MiniGasCanisterMesh = memo(function MiniGasCanisterMesh({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh position={[0, 0.095, 0]}>
        <cylinderGeometry args={[0.034, 0.034, 0.19, 16]} />
        <meshStandardMaterial
          color="#d9422b"
          metalness={0.55}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0, 0.11, 0]}>
        <cylinderGeometry args={[0.0348, 0.0348, 0.068, 16]} />
        <meshStandardMaterial color="#f5f1e6" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.198, 0]}>
        <cylinderGeometry args={[0.024, 0.033, 0.022, 14]} />
        <meshStandardMaterial
          color="#bfc6ce"
          metalness={0.82}
          roughness={0.22}
        />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.022, 0.023, 0.032, 14]} />
        <meshStandardMaterial color="#f5b82e" roughness={0.35} />
      </mesh>
    </group>
  );
});

/** Brass & steel gas safety regulator with pressure gauge dial. */
export const RegulatorProp = memo(function RegulatorProp({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.055, 0.058, 0.038, 16]} />
        <meshStandardMaterial
          color="#3c4650"
          metalness={0.75}
          roughness={0.32}
        />
      </mesh>
      <mesh position={[0.06, 0.03, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.011, 0.011, 0.05, 10]} />
        <meshStandardMaterial
          color="#d4a63a"
          metalness={0.85}
          roughness={0.25}
        />
      </mesh>
      {/* Pressure gauge dial */}
      <mesh position={[0, 0.068, 0]}>
        <cylinderGeometry args={[0.028, 0.028, 0.022, 14]} />
        <meshStandardMaterial color="#f5f8fa" roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.024, 0.024, 0.004, 14]} />
        <meshStandardMaterial color="#279652" roughness={0.35} />
      </mesh>
    </group>
  );
});

/** Coiled reinforced orange LPG hose. */
export const GasHoseProp = memo(function GasHoseProp({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {[0, 0.024, 0.048].map((y, idx) => (
        <mesh
          key={idx}
          position={[0, y + 0.014, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry args={[0.105 - idx * 0.006, 0.013, 10, 24]} />
          <meshStandardMaterial color="#e86a17" roughness={0.52} />
        </mesh>
      ))}
    </group>
  );
});

/** Compact portable butane table stove. */
export const PortableStoveProp = memo(function PortableStoveProp({
  position = [0, 0, 0],
}: {
  position?: [number, number, number];
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.32, 0.075, 0.25]} />
        <meshStandardMaterial
          color="#2c3742"
          metalness={0.55}
          roughness={0.38}
        />
      </mesh>
      <mesh position={[-0.03, 0.082, 0]}>
        <cylinderGeometry args={[0.07, 0.075, 0.018, 16]} />
        <meshStandardMaterial
          color="#8d97a2"
          metalness={0.82}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[0.11, 0.042, 0.128]}>
        <cylinderGeometry args={[0.015, 0.015, 0.018, 12]} />
        <meshStandardMaterial color="#e54832" roughness={0.4} />
      </mesh>
    </group>
  );
});

/** Wall-mounted red ABC Fire Extinguisher. */
export const FireExtinguisherProp = memo(function FireExtinguisherProp({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.24, 0]} castShadow>
        <cylinderGeometry args={[0.072, 0.072, 0.44, 16]} />
        <meshStandardMaterial
          color="#c9241b"
          metalness={0.5}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[0, 0.46, 0]}>
        <sphereGeometry
          args={[0.072, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]}
        />
        <meshStandardMaterial
          color="#c9241b"
          metalness={0.5}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[0, 0.54, 0]}>
        <cylinderGeometry args={[0.018, 0.022, 0.06, 10]} />
        <meshStandardMaterial color="#1f2328" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0.05, 0.56, 0]} rotation={[0, 0, -0.35]}>
        <boxGeometry args={[0.09, 0.016, 0.024]} />
        <meshStandardMaterial color="#1f2328" roughness={0.4} />
      </mesh>
      <mesh position={[-0.075, 0.35, 0.02]} rotation={[0, 0, 0.18]}>
        <cylinderGeometry args={[0.012, 0.018, 0.24, 10]} />
        <meshStandardMaterial color="#15181c" roughness={0.7} />
      </mesh>
    </group>
  );
});

/** Yellow industrial two-wheel steel cylinder hand truck (used for 45kg tanks). */
export const HandTruckMesh = memo(function HandTruckMesh({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  withCylinder = false,
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  withCylinder?: boolean;
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* Steel toe plate */}
      <mesh position={[0, 0.03, 0.16]}>
        <boxGeometry args={[0.38, 0.022, 0.32]} />
        <meshStandardMaterial color="#e0a81c" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Twin upright frame rails */}
      {[-0.16, 0.16].map((x) => (
        <mesh key={x} position={[x, 0.62, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 1.18, 10]} />
          <meshStandardMaterial
            color="#e0a81c"
            metalness={0.55}
            roughness={0.38}
          />
        </mesh>
      ))}
      {/* Crossbars & top handle */}
      {[0.32, 0.72, 1.18].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.015, 0.015, 0.34, 10]} />
          <meshStandardMaterial
            color="#2a3036"
            metalness={0.6}
            roughness={0.45}
          />
        </mesh>
      ))}
      {/* Rubber wheels */}
      {[-0.21, 0.21].map((x) => (
        <mesh
          key={x}
          position={[x, 0.11, -0.05]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.11, 0.11, 0.05, 16]} />
          <meshStandardMaterial color="#1e2226" roughness={0.85} />
        </mesh>
      ))}
      {withCylinder && (
        <GasCylinderMesh
          size="45kg"
          variant="slate"
          sealed
          position={[0, 0.045, 0.17]}
          castShadow
        />
      )}
    </group>
  );
});

/** Digital floor platform scale with live LED readout (0.0 kg or weighed cylinder weight). */
export const DigitalScaleMesh = memo(function DigitalScaleMesh({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  weightKg = null,
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  weightKg?: number | null;
}) {
  const screenTex = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#0b1914";
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "#2c6e52";
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = weightKg ? "#45ff9a" : "#78b896";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '900 54px "Consolas", monospace';
    ctx.fillText(weightKg ? `${weightKg.toFixed(1)} kg` : "0.0 kg", 128, 56);
    ctx.fillStyle = weightKg ? "#ffe58f" : "#6ea088";
    ctx.font = '700 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText(weightKg ? "SEAL & WEIGHT OK" : "CHECK SCALE", 128, 102);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }, [weightKg]);
  useEffect(() => () => screenTex.dispose(), [screenTex]);

  return (
    <group position={position} rotation={rotation}>
      {/* Steel checkered weighing deck */}
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.56, 0.1, 0.62]} />
        <meshStandardMaterial
          color="#45505c"
          metalness={0.72}
          roughness={0.38}
        />
      </mesh>
      {/* Rear vertical column */}
      <mesh position={[0, 0.56, -0.26]} castShadow>
        <cylinderGeometry args={[0.024, 0.028, 0.96, 12]} />
        <meshStandardMaterial
          color="#b9c2cc"
          metalness={0.82}
          roughness={0.25}
        />
      </mesh>
      {/* Digital head housing + flush LED screen sharing one tilt pivot (zero Z-fighting!) */}
      <group position={[0, 1.06, -0.22]} rotation={[-0.25, 0, 0]}>
        <mesh>
          <boxGeometry args={[0.32, 0.17, 0.09]} />
          <meshStandardMaterial
            color="#232a32"
            metalness={0.45}
            roughness={0.42}
          />
        </mesh>
        <mesh position={[0, 0, 0.054]}>
          <planeGeometry args={[0.27, 0.13]} />
          <meshBasicMaterial map={screenTex} />
        </mesh>
      </group>
    </group>
  );
});

/**
 * Realistic Commuter Gas Delivery Motorbike with upright spoked wheels, horizontal exhaust,
 * heavy iron rear cargo rack, hug-fit elastic bungee straps, and optional helmeted rider pose.
 * Oriented along +X (front wheel at +X, rear cargo rack at -X).
 */
export const DeliveryMotorbikeMesh = memo(function DeliveryMotorbikeMesh({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  hasCylinder = false,
  cylinderSize = "12kg",
  strapped = false,
  highlightBeacon = false,
  isRiding = false,
  children,
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  hasCylinder?: boolean;
  cylinderSize?: "12kg" | "45kg";
  strapped?: boolean;
  highlightBeacon?: boolean;
  isRiding?: boolean;
  children?: ReactNode;
}) {
  const tankRadius = cylinderSize === "45kg" ? 0.155 : 0.158;
  const strapUpperY = cylinderSize === "45kg" ? 0.44 : 0.34;
  const strapLowerY = cylinderSize === "45kg" ? 0.24 : 0.19;

  return (
    <group position={position} rotation={rotation}>
      {/* Front & rear upright rubber tires (XY plane!) + alloy rims + spokes */}
      {[0.68, -0.62].map((wx, idx) => (
        <group key={idx} position={[wx, 0.295, 0]}>
          {/* Upright rubber tire — Torus lies in XY plane by default! */}
          <mesh castShadow>
            <torusGeometry args={[0.23, 0.068, 14, 28]} />
            <meshStandardMaterial color="#181b1f" roughness={0.86} />
          </mesh>
          {/* Alloy wheel rim & brake disc */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 0.055, 20]} />
            <meshStandardMaterial
              color="#9ba6b2"
              metalness={0.82}
              roughness={0.26}
            />
          </mesh>
          {/* 3 cross spokes for crisp wheel detail */}
          {[0, Math.PI / 3, (2 * Math.PI) / 3].map((ang, sIdx) => (
            <mesh key={sIdx} rotation={[0, 0, ang]}>
              <boxGeometry args={[0.32, 0.022, 0.072]} />
              <meshStandardMaterial
                color="#cfd6de"
                metalness={0.85}
                roughness={0.22}
              />
            </mesh>
          ))}
          {/* Center axle hub */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.1, 14]} />
            <meshStandardMaterial
              color="#343b44"
              metalness={0.78}
              roughness={0.32}
            />
          </mesh>
        </group>
      ))}

      {/* Engine crankcase & lower frame */}
      <mesh position={[0.02, 0.36, 0]} castShadow>
        <boxGeometry args={[0.64, 0.22, 0.26]} />
        <meshStandardMaterial
          color="#2c333b"
          metalness={0.74}
          roughness={0.36}
        />
      </mesh>
      {/* Footpegs left & right */}
      <mesh position={[0.16, 0.29, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.56, 10]} />
        <meshStandardMaterial color="#202429" roughness={0.75} />
      </mesh>

      {/* Horizontal chrome exhaust muffler pipe on right side (+Z) */}
      <mesh
        position={[-0.3, 0.33, 0.18]}
        rotation={[0, 0, Math.PI / 2 - 0.14]}
        castShadow
      >
        <cylinderGeometry args={[0.036, 0.048, 0.66, 14]} />
        <meshStandardMaterial color="#cfd6de" metalness={0.9} roughness={0.2} />
      </mesh>

      {/* Twin rear suspension shocks */}
      {[-0.13, 0.13].map((sz) => (
        <mesh key={sz} position={[-0.5, 0.48, sz]} rotation={[0, 0, -0.35]}>
          <cylinderGeometry args={[0.022, 0.022, 0.38, 10]} />
          <meshStandardMaterial
            color="#d8dfe6"
            metalness={0.85}
            roughness={0.24}
          />
        </mesh>
      ))}

      {/* Sleek navy & gold scooter body + front leg shield */}
      <mesh position={[0.42, 0.67, 0]} rotation={[0, 0, 0.22]} castShadow>
        <boxGeometry args={[0.2, 0.62, 0.4]} />
        <meshStandardMaterial
          color="#164b8a"
          metalness={0.48}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0.5, 0.72, 0]} rotation={[0, 0, 0.22]}>
        <boxGeometry args={[0.055, 0.44, 0.32]} />
        <meshStandardMaterial
          color="#f5b82e"
          metalness={0.3}
          roughness={0.38}
        />
      </mesh>
      {/* Under-seat step-through chassis */}
      <mesh position={[-0.12, 0.58, 0]} castShadow>
        <boxGeometry args={[0.88, 0.2, 0.32]} />
        <meshStandardMaterial
          color="#164b8a"
          metalness={0.48}
          roughness={0.32}
        />
      </mesh>
      {/* Rear mudguard above back tire */}
      <mesh position={[-0.64, 0.52, 0]} rotation={[0, 0, 0.28]}>
        <boxGeometry args={[0.3, 0.05, 0.18]} />
        <meshStandardMaterial color="#1f252b" roughness={0.6} />
      </mesh>

      {/* Telescopic front forks & front mudguard */}
      {[-0.08, 0.08].map((fz) => (
        <mesh key={fz} position={[0.56, 0.62, fz]} rotation={[0, 0, 0.28]}>
          <cylinderGeometry args={[0.022, 0.02, 0.68, 10]} />
          <meshStandardMaterial
            color="#c3ccd6"
            metalness={0.86}
            roughness={0.2}
          />
        </mesh>
      ))}
      <mesh position={[0.66, 0.53, 0]} rotation={[0, 0, -0.22]}>
        <boxGeometry args={[0.34, 0.055, 0.16]} />
        <meshStandardMaterial
          color="#164b8a"
          metalness={0.45}
          roughness={0.32}
        />
      </mesh>

      {/* Handlebar, rubber grips, headlight cowl & mirrors */}
      <mesh position={[0.38, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.68, 12]} />
        <meshStandardMaterial color="#20252c" roughness={0.68} />
      </mesh>
      {[-0.31, 0.31].map((gz) => (
        <mesh
          key={gz}
          position={[0.38, 1.0, gz]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.027, 0.027, 0.12, 12]} />
          <meshStandardMaterial color="#111418" roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[0.47, 0.99, 0]}>
        <boxGeometry args={[0.14, 0.13, 0.24]} />
        <meshStandardMaterial
          color="#164b8a"
          metalness={0.48}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0.545, 0.99, 0]}>
        <boxGeometry args={[0.02, 0.09, 0.17]} />
        <meshStandardMaterial
          color="#fff7d6"
          emissive="#ffe399"
          emissiveIntensity={highlightBeacon || isRiding ? 1.5 : 0.45}
        />
      </mesh>
      {[-0.24, 0.24].map((mz) => (
        <group key={mz} position={[0.38, 1.12, mz]}>
          <mesh position={[0, -0.06, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.14, 8]} />
            <meshStandardMaterial
              color="#20252b"
              metalness={0.72}
              roughness={0.35}
            />
          </mesh>
          <mesh>
            <boxGeometry args={[0.025, 0.07, 0.1]} />
            <meshStandardMaterial color="#20252b" roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Cushioned rider saddle */}
      <mesh position={[0.04, 0.74, 0]} castShadow>
        <boxGeometry args={[0.52, 0.11, 0.32]} />
        <meshStandardMaterial color="#1d2024" roughness={0.78} />
      </mesh>

      {/* Heavy welded iron Rear Gas Cargo Rack (rear-cargo-rack) */}
      <group position={[-0.56, 0.76, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.52, 0.038, 0.46]} />
          <meshStandardMaterial
            color="#252b32"
            metalness={0.76}
            roughness={0.4}
          />
        </mesh>
        {[-0.21, 0.21].map((rz) => (
          <mesh key={rz} position={[0, 0.14, rz]}>
            <boxGeometry args={[0.5, 0.026, 0.026]} />
            <meshStandardMaterial
              color="#252b32"
              metalness={0.76}
              roughness={0.4}
            />
          </mesh>
        ))}
        <mesh position={[-0.24, 0.14, 0]}>
          <boxGeometry args={[0.026, 0.026, 0.46]} />
          <meshStandardMaterial
            color="#252b32"
            metalness={0.76}
            roughness={0.4}
          />
        </mesh>
        {[
          [-0.23, -0.21],
          [-0.23, 0.21],
          [0.23, -0.21],
          [0.23, 0.21],
        ].map(([px, pz], i) => (
          <mesh key={i} position={[px, 0.08, pz]}>
            <boxGeometry args={[0.024, 0.16, 0.024]} />
            <meshStandardMaterial
              color="#252b32"
              metalness={0.76}
              roughness={0.4}
            />
          </mesh>
        ))}
        {/* Tail brake light & amber blinkers */}
        <mesh position={[-0.27, -0.05, 0]}>
          <boxGeometry args={[0.03, 0.07, 0.18]} />
          <meshStandardMaterial
            color="#e53935"
            emissive="#ff2a1f"
            emissiveIntensity={highlightBeacon || isRiding ? 1.5 : 0.4}
          />
        </mesh>
        {(highlightBeacon || isRiding) &&
          [-0.15, 0.15].map((az) => (
            <mesh key={az} position={[-0.27, -0.05, az]}>
              <boxGeometry args={[0.034, 0.055, 0.055]} />
              <meshStandardMaterial
                color="#ffb300"
                emissive="#ffaa00"
                emissiveIntensity={1.6}
              />
            </mesh>
          ))}

        {/* Loaded Gas Cylinder seated cleanly on the rear iron rack */}
        {hasCylinder && (
          <GasCylinderMesh
            size={cylinderSize}
            variant={cylinderSize === "45kg" ? "slate" : "blue"}
            sealed
            position={[0, 0.02, 0]}
            scale={cylinderSize === "45kg" ? 0.82 : 1}
            castShadow
          />
        )}

        {/* Hug-fit curved elastic bungee straps + 4 diagonal corner tie-downs */}
        {hasCylinder && strapped && (
          <group>
            {/* Upper yellow wrap-around elastic strap */}
            <mesh position={[0, strapUpperY, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[tankRadius + 0.01, 0.016, 8, 24]} />
              <meshStandardMaterial
                color="#f5b82e"
                emissive="#7a5900"
                emissiveIntensity={0.22}
                roughness={0.45}
              />
            </mesh>
            {/* Lower black reinforced belt */}
            <mesh position={[0, strapLowerY, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[tankRadius + 0.01, 0.014, 8, 24]} />
              <meshStandardMaterial color="#1d2227" roughness={0.65} />
            </mesh>
            {/* 4 diagonal bungee cords hooking strap down to iron rack corners */}
            {[
              [-0.17, -0.17, -0.35, 0.35],
              [-0.17, 0.17, 0.35, 0.35],
              [0.17, -0.17, -0.35, -0.35],
              [0.17, 0.17, 0.35, -0.35],
            ].map(([cx, cz, rx, rz], idx) => (
              <mesh
                key={idx}
                position={[cx, strapUpperY * 0.56, cz]}
                rotation={[rx, 0, rz]}
              >
                <cylinderGeometry
                  args={[0.009, 0.009, strapUpperY * 0.88, 8]}
                />
                <meshStandardMaterial color="#f5b82e" roughness={0.5} />
              </mesh>
            ))}
          </group>
        )}
      </group>

      {/* Side kickstand — folds up cleanly when Sam is riding! */}
      {!isRiding && (
        <mesh position={[-0.12, 0.15, -0.18]} rotation={[0.42, 0, 0.25]}>
          <cylinderGeometry args={[0.012, 0.012, 0.32, 8]} />
          <meshStandardMaterial
            color="#2a3036"
            metalness={0.75}
            roughness={0.4}
          />
        </mesh>
      )}

      {/* Optional mounted Delivery Rider slot */}
      {children}
    </group>
  );
});

/** Delivery Rider safety helmet display prop (curved navy dome, brim, outer gold stripe & visor). */
export const DeliveryHelmetMesh = memo(function DeliveryHelmetMesh({
  position = [0, 0, 0],
}: {
  position?: [number, number, number];
}) {
  return (
    <group position={position}>
      <mesh castShadow>
        <sphereGeometry
          args={[0.175, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54]}
        />
        <meshStandardMaterial
          color="#154b8c"
          metalness={0.42}
          roughness={0.24}
        />
      </mesh>
      {/* Padded lower brim */}
      <mesh position={[0, -0.015, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.172, 0.012, 8, 22]} />
        <meshStandardMaterial color="#1a1f26" roughness={0.72} />
      </mesh>
      {/* Curved outer gold safety stripe */}
      <mesh rotation={[0, Math.PI / 2, 0.06]}>
        <torusGeometry args={[0.176, 0.011, 8, 20, Math.PI * 0.96]} />
        <meshStandardMaterial color="#f5b82e" roughness={0.32} />
      </mesh>
      {/* Curved translucent front sun visor */}
      <mesh position={[0, -0.012, 0.01]}>
        <cylinderGeometry
          args={[0.18, 0.182, 0.04, 16, 1, true, -0.56, 1.12]}
        />
        <meshStandardMaterial
          color="#6ec5f5"
          metalness={0.35}
          roughness={0.14}
          transparent
          opacity={0.45}
          side={2}
        />
      </mesh>
    </group>
  );
});

/** Showroom stainless-steel Double-Burner Gas Stove display unit. */
export const DoubleBurnerStoveProp = memo(function DoubleBurnerStoveProp({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* Tempered black glass & brushed steel cooktop body */}
      <mesh position={[0, 0.055, 0]} castShadow>
        <boxGeometry args={[0.72, 0.11, 0.42]} />
        <meshStandardMaterial
          color="#20262e"
          metalness={0.55}
          roughness={0.22}
        />
      </mesh>
      <mesh position={[0, 0.112, 0]}>
        <boxGeometry args={[0.68, 0.01, 0.38]} />
        <meshStandardMaterial
          color="#cfd6de"
          metalness={0.75}
          roughness={0.24}
        />
      </mesh>
      {/* Twin brass & cast-iron burners */}
      {[-0.18, 0.18].map((bx) => (
        <group key={bx} position={[bx, 0.125, -0.02]}>
          <mesh>
            <cylinderGeometry args={[0.08, 0.09, 0.024, 18]} />
            <meshStandardMaterial color="#2a2f36" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.016, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.012, 16]} />
            <meshStandardMaterial
              color="#d4a63a"
              metalness={0.8}
              roughness={0.26}
            />
          </mesh>
        </group>
      ))}
      {/* Front control knobs */}
      {[-0.18, 0.18].map((kx) => (
        <mesh
          key={kx}
          position={[kx, 0.055, 0.215]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.024, 0.026, 0.024, 14]} />
          <meshStandardMaterial
            color="#cfd6de"
            metalness={0.75}
            roughness={0.28}
          />
        </mesh>
      ))}
    </group>
  );
});

/** Clean modern ceramic planter with lush foliage for showroom warmth. */
export const ShowroomPlantProp = memo(function ShowroomPlantProp({
  position = [0, 0, 0],
  scale = 1,
}: {
  position?: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.15, 0.4, 18]} />
        <meshStandardMaterial color="#e8eaed" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.39, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.04, 16]} />
        <meshStandardMaterial color="#3d2d20" roughness={0.95} />
      </mesh>
      {[
        [0, 0.62, 0, 0.05, 0.05],
        [-0.08, 0.56, 0.06, -0.25, 0.22],
        [0.08, 0.58, -0.05, 0.22, -0.24],
        [0.06, 0.54, 0.08, 0.28, 0.24],
        [-0.06, 0.55, -0.07, -0.24, -0.2],
      ].map(([x, y, z, rx, rz], idx) => (
        <mesh key={idx} position={[x, y, z]} rotation={[rx, idx * 0.8, rz]}>
          <coneGeometry args={[0.065, 0.46, 6]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? "#2f7d4d" : "#3d9960"}
            roughness={0.62}
          />
        </mesh>
      ))}
    </group>
  );
});
