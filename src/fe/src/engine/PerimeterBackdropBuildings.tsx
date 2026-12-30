import { memo } from "react";

interface BackdropBuildingSpec {
  id: string;
  x: number;
  z: number;
  /** Dimension along world X axis. */
  sizeX: number;
  /** Dimension along world Z axis. */
  sizeZ: number;
  height: number;
  wallColor: string;
  baseColor: string;
  roofColor: string;
  awningColor?: string;
  roofStyle: "flat" | "mansard" | "gable";
  /** Which cardinal side faces the street for detailed windows/awnings. */
  facing: "west" | "north";
}

const PERIMETER_BUILDINGS: readonly BackdropBuildingSpec[] = [
  // === East Park Perimeter Road Front Row (x = 126.2..135.8, cozy 2-story townhouses facing West) ===
  {
    id: "east-park-1",
    x: 131.0,
    z: -57.5,
    sizeX: 9.2,
    sizeZ: 9.0,
    height: 7.4,
    wallColor: "#ece3d2",
    baseColor: "#c8bfb0",
    roofColor: "#465461",
    awningColor: "#2f6b4f",
    roofStyle: "mansard",
    facing: "west",
  },
  {
    id: "east-park-2",
    x: 131.1,
    z: -47.4,
    sizeX: 9.4,
    sizeZ: 9.6,
    height: 8.6,
    wallColor: "#c97458",
    baseColor: "#9c5843",
    roofColor: "#3c4652",
    awningColor: "#b83b2e",
    roofStyle: "flat",
    facing: "west",
  },
  {
    id: "east-park-3",
    x: 131.0,
    z: -37.0,
    sizeX: 9.2,
    sizeZ: 9.8,
    height: 6.8,
    wallColor: "#a2b5a4",
    baseColor: "#7e8f80",
    roofColor: "#7a4434",
    awningColor: "#3d5a80",
    roofStyle: "gable",
    facing: "west",
  },
  {
    id: "east-park-4",
    x: 131.2,
    z: -26.6,
    sizeX: 9.6,
    sizeZ: 9.6,
    height: 8.8,
    wallColor: "#e4ded4",
    baseColor: "#b8b1a6",
    roofColor: "#414e5c",
    awningColor: "#8c4a32",
    roofStyle: "mansard",
    facing: "west",
  },
  {
    id: "east-park-5",
    x: 131.0,
    z: -16.2,
    sizeX: 9.2,
    sizeZ: 9.8,
    height: 7.6,
    wallColor: "#dfb97c",
    baseColor: "#b5915b",
    roofColor: "#6e3d2e",
    awningColor: "#2e5e4e",
    roofStyle: "gable",
    facing: "west",
  },
  {
    id: "east-park-6",
    x: 131.2,
    z: -5.8,
    sizeX: 9.6,
    sizeZ: 9.6,
    height: 8.5,
    wallColor: "#8699ab",
    baseColor: "#647482",
    roofColor: "#38434f",
    awningColor: "#a63d33",
    roofStyle: "flat",
    facing: "west",
  },
  {
    id: "east-park-7",
    x: 131.0,
    z: 4.6,
    sizeX: 9.2,
    sizeZ: 9.8,
    height: 7.2,
    wallColor: "#dfd2bd",
    baseColor: "#b8aa95",
    roofColor: "#7e4635",
    awningColor: "#365c7a",
    roofStyle: "mansard",
    facing: "west",
  },
  {
    id: "east-park-8",
    x: 131.1,
    z: 15.0,
    sizeX: 9.4,
    sizeZ: 9.6,
    height: 8.2,
    wallColor: "#c9816d",
    baseColor: "#9c6252",
    roofColor: "#3f4b57",
    awningColor: "#2c6449",
    roofStyle: "flat",
    facing: "west",
  },
  {
    id: "east-park-9",
    x: 131.0,
    z: 25.4,
    sizeX: 9.2,
    sizeZ: 9.8,
    height: 7.4,
    wallColor: "#e8dfd0",
    baseColor: "#bfb6a6",
    roofColor: "#505d6b",
    awningColor: "#9e4434",
    roofStyle: "mansard",
    facing: "west",
  },

  // === East Park Second-Row Low Mid-Rises (staggered behind alleys, low enough to reveal skyline) ===
  {
    id: "east-park-back-1",
    x: 143.5,
    z: -51.5,
    sizeX: 11.5,
    sizeZ: 14.5,
    height: 10.6,
    wallColor: "#d7d2c9",
    baseColor: "#a8a39a",
    roofColor: "#3c4754",
    roofStyle: "flat",
    facing: "west",
  },
  {
    id: "east-park-back-2",
    x: 143.8,
    z: -32.0,
    sizeX: 12.0,
    sizeZ: 16.0,
    height: 11.8,
    wallColor: "#c8cfd6",
    baseColor: "#959ea8",
    roofColor: "#37424d",
    roofStyle: "flat",
    facing: "west",
  },
  {
    id: "east-park-back-3",
    x: 143.5,
    z: -11.5,
    sizeX: 11.5,
    sizeZ: 16.5,
    height: 11.0,
    wallColor: "#dfd5c5",
    baseColor: "#b0a697",
    roofColor: "#424e5b",
    roofStyle: "flat",
    facing: "west",
  },
  {
    id: "east-park-back-4",
    x: 143.8,
    z: 9.5,
    sizeX: 12.0,
    sizeZ: 16.0,
    height: 12.0,
    wallColor: "#cdd3d9",
    baseColor: "#9aa2ab",
    roofColor: "#394450",
    roofStyle: "flat",
    facing: "west",
  },
  {
    id: "east-park-back-5",
    x: 143.5,
    z: 28.0,
    sizeX: 11.5,
    sizeZ: 14.0,
    height: 10.4,
    wallColor: "#ddd4c7",
    baseColor: "#ada498",
    roofColor: "#45515e",
    roofStyle: "flat",
    facing: "west",
  },

  // === South Cathedral Road Flank Infill Townhouses (facing North toward z = 43.4) ===
  {
    id: "south-cathedral-west-1",
    x: -22.8,
    z: 58.0,
    sizeX: 10.6,
    sizeZ: 9.4,
    height: 8.0,
    wallColor: "#e6dccb",
    baseColor: "#bdb2a2",
    roofColor: "#4b5966",
    awningColor: "#2e5e4e",
    roofStyle: "mansard",
    facing: "north",
  },
  {
    id: "south-cathedral-east-1",
    x: 22.2,
    z: 58.0,
    sizeX: 10.6,
    sizeZ: 9.4,
    height: 8.4,
    wallColor: "#c97a5e",
    baseColor: "#9c5c46",
    roofColor: "#3e4a57",
    awningColor: "#365c7a",
    roofStyle: "flat",
    facing: "north",
  },
  {
    id: "south-cathedral-center-back",
    x: -0.8,
    z: 70.5,
    sizeX: 16.0,
    sizeZ: 9.5,
    height: 11.2,
    wallColor: "#d9d4cb",
    baseColor: "#aba69e",
    roofColor: "#3d4854",
    roofStyle: "flat",
    facing: "north",
  },
];

function BackdropBuilding({
  spec,
  night,
}: {
  spec: BackdropBuildingSpec;
  night: boolean;
}) {
  const baseH = 2.7;
  const upperH = Math.max(2.6, spec.height - baseH);
  const floors = Math.max(1, Math.round(upperH / 2.75));
  const facingWest = spec.facing === "west";
  const facadeSpan = facingWest ? spec.sizeZ : spec.sizeX;
  const cols = Math.max(3, Math.floor(facadeSpan / 2.4));
  const windowColor = night ? "#ffdf9a" : "#304152";
  const windowEmissive = night ? "#f5b841" : "#000000";
  const windowEmissiveIntensity = night ? 0.55 : 0;

  return (
    <group position={[spec.x, 0, spec.z]}>
      {/* Ground-floor stone/brick plinth */}
      <mesh position={[0, baseH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[spec.sizeX, baseH, spec.sizeZ]} />
        <meshStandardMaterial color={spec.baseColor} roughness={0.9} />
      </mesh>

      {/* Main upper facade */}
      <mesh position={[0, baseH + upperH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[spec.sizeX - 0.12, upperH, spec.sizeZ - 0.12]} />
        <meshStandardMaterial color={spec.wallColor} roughness={0.85} />
      </mesh>

      {/* Floor divider ledge & roof cornice */}
      <mesh position={[0, baseH, 0]} receiveShadow>
        <boxGeometry args={[spec.sizeX + 0.16, 0.22, spec.sizeZ + 0.16]} />
        <meshStandardMaterial color="#f3ece0" roughness={0.85} />
      </mesh>
      <mesh position={[0, spec.height, 0]} castShadow receiveShadow>
        <boxGeometry args={[spec.sizeX + 0.24, 0.32, spec.sizeZ + 0.24]} />
        <meshStandardMaterial color="#f3ece0" roughness={0.85} />
      </mesh>

      {/* Rooftop silhouette */}
      {spec.roofStyle === "mansard" && (
        <mesh position={[0, spec.height + 1.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[spec.sizeX - 0.9, 1.85, spec.sizeZ - 0.9]} />
          <meshStandardMaterial color={spec.roofColor} roughness={0.78} />
        </mesh>
      )}
      {spec.roofStyle === "gable" && (
        <mesh
          position={[0, spec.height + 1.2, 0]}
          rotation={[0, facingWest ? Math.PI / 2 : 0, 0]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry
            args={[
              0,
              Math.max(spec.sizeX, spec.sizeZ) * 0.64,
              2.3,
              4,
              1,
              false,
              Math.PI / 4,
            ]}
          />
          <meshStandardMaterial color={spec.roofColor} roughness={0.82} />
        </mesh>
      )}
      {spec.roofStyle === "flat" && (
        <group>
          <mesh position={[0, spec.height + 0.4, 0]} castShadow receiveShadow>
            <boxGeometry args={[spec.sizeX - 0.35, 0.55, spec.sizeZ - 0.35]} />
            <meshStandardMaterial color={spec.roofColor} roughness={0.85} />
          </mesh>
          <mesh
            position={[
              spec.sizeX * 0.18,
              spec.height + 1.15,
              spec.sizeZ * 0.15,
            ]}
            castShadow
          >
            <boxGeometry args={[2.1, 1.1, 1.8]} />
            <meshStandardMaterial color="#6e7985" roughness={0.8} />
          </mesh>
        </group>
      )}

      {/* Street-facing awning & ground-floor windows */}
      {spec.awningColor && (
        <mesh
          position={
            facingWest
              ? [-spec.sizeX / 2 - 0.38, baseH - 0.32, 0]
              : [0, baseH - 0.32, -spec.sizeZ / 2 - 0.38]
          }
          rotation={facingWest ? [0, 0, 0.28] : [-0.28, 0, 0]}
          castShadow
        >
          <boxGeometry
            args={
              facingWest
                ? [0.85, 0.12, facadeSpan - 1.2]
                : [facadeSpan - 1.2, 0.12, 0.85]
            }
          />
          <meshStandardMaterial color={spec.awningColor} roughness={0.75} />
        </mesh>
      )}

      {/* Upper-floor window grid */}
      {Array.from({ length: floors }, (_, floorIdx) => {
        const wy = baseH + 1.45 + floorIdx * (upperH / floors);
        return Array.from({ length: cols }, (_, colIdx) => {
          const offset =
            -facadeSpan / 2 + (facadeSpan / (cols + 0.4)) * (colIdx + 0.7);
          const pos: [number, number, number] = facingWest
            ? [-spec.sizeX / 2 + 0.02, wy, offset]
            : [offset, wy, -spec.sizeZ / 2 + 0.02];
          return (
            <mesh key={`win-${floorIdx}-${colIdx}`} position={pos}>
              <boxGeometry
                args={facingWest ? [0.1, 1.38, 1.05] : [1.05, 1.38, 0.1]}
              />
              <meshStandardMaterial
                color={windowColor}
                emissive={windowEmissive}
                emissiveIntensity={windowEmissiveIntensity}
                roughness={0.35}
                metalness={0.2}
              />
            </mesh>
          );
        });
      })}

      {/* Ground-floor storefront glass */}
      {Array.from({ length: Math.max(2, cols - 1) }, (_, colIdx) => {
        const shopCols = Math.max(2, cols - 1);
        const offset =
          -facadeSpan / 2 + (facadeSpan / (shopCols + 0.4)) * (colIdx + 0.7);
        const pos: [number, number, number] = facingWest
          ? [-spec.sizeX / 2 - 0.01, 1.35, offset]
          : [offset, 1.35, -spec.sizeZ / 2 - 0.01];
        return (
          <mesh key={`shop-${colIdx}`} position={pos}>
            <boxGeometry
              args={facingWest ? [0.1, 1.85, 1.75] : [1.75, 1.85, 0.1]}
            />
            <meshStandardMaterial
              color={night ? "#ffe8ad" : "#3a4d5f"}
              emissive={night ? "#f5b841" : "#000000"}
              emissiveIntensity={night ? 0.45 : 0}
              roughness={0.3}
              metalness={0.25}
            />
          </mesh>
        );
      })}
    </group>
  );
}

export const PerimeterBackdropBuildings = memo(
  function PerimeterBackdropBuildings({ night }: { night: boolean }) {
    return (
      <group>
        {PERIMETER_BUILDINGS.map((spec) => (
          <BackdropBuilding key={spec.id} spec={spec} night={night} />
        ))}
      </group>
    );
  },
);
