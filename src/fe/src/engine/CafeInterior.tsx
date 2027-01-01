import type { InteriorLayout } from "../contracts/interior";
import type { CafeCatalogData } from "../contracts/cafeCatalog";
import { interiorPlacements } from "./interior/layoutRuntime";
import { InteriorBatches } from "./interior/InteriorObject";
import { ProceduralFeature } from "./interior/ProceduralFeature";
import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  type Group,
  type Mesh,
  type Texture,
} from "three";
import {
  CAFE_PATRONS,
  cafeMood,
  createArtTexture,
  createBrushedSteelTexture,
  createChalkboardTexture,
  createContactShadowTexture,
  createMenuTexture,
  createPosTexture,
  createReserveMedallionTexture,
  createSignTexture,
  createWindowGlassTexture,
  createWovenRugTexture,
} from "./cafeDecor";
import { CAFE_BRAND } from "./cafeBrand";
import {
  CafeHdriEnvironment,
  CafeHdriPrewarm,
  ModelClone,
  useRealCafeModels,
  useRealCafeTextures,
  type PbrSet,
} from "./RealCafeAssets";
import { Resident } from "./Residents";
import { CafeActors } from "./CafeActors";
import { CafeObjectHighlights } from "./CafeObjectHighlights";
import { CafePointHand } from "./CafePointHand";
import type { NpcDto } from "../contracts/npc";
import { npcToPerson } from "./npcPerson";
import { markPerformance, startPerformanceSpan } from "./performanceMarks";
import { ProgressiveMountGroup } from "./streaming/ProgressiveMountGroup";

const PENDANT_X = [-3, 0, 3];
const PENDANT_Z = [-2, -6, -10];
const WINDOW_Z = [-2, -6, -10];
const TABLE_COORDS: [number, number][] = [
  [-3.8, -2],
  [4.0, -2],
  [-3.8, -5],
  [4.0, -5],
  [-3.8, -8],
  [4.0, -8],
];

function CafeRenderStage({
  children,
  id,
  onReady,
  stage,
}: {
  children: ReactNode;
  id: string;
  onReady?: () => void;
  stage: number;
}) {
  const handleMounted = useCallback(() => {
    markPerformance(`cafe-stage-${id}-mounted`);
    onReady?.();
  }, [id, onReady]);

  return (
    <ProgressiveMountGroup
      id={`cafe:${id}`}
      enabled
      priority={12_000 - stage}
      onMounted={handleMounted}
    >
      {children}
    </ProgressiveMountGroup>
  );
}
const STEAM_X = [-1.8, -1.38, -0.96];
const SLAT_OFFSETS = Array.from({ length: 13 }, (_, i) => -1.2 + i * 0.2);
const COUNTER_SLATS = Array.from({ length: 24 }, (_, i) => -2.14 + i * 0.186);
const STRING_BULBS = Array.from({ length: 9 }, (_, i) => {
  const t = i / 8;
  const x = -4.2 + t * 8.4;
  const sag = Math.sin(t * Math.PI) * 0.34;
  return { x, y: 3.68 - sag };
});

function CounterSlats({ walnut }: { walnut: PbrSet }) {
  const meshRef = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => new BoxGeometry(0.065, 0.86, 0.045), []);
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        map: walnut.map,
        normalMap: walnut.normalMap,
        roughnessMap: walnut.roughnessMap,
        color: "#ab774c",
        roughness: 0.5,
      }),
    [walnut.map, walnut.normalMap, walnut.roughnessMap],
  );
  const matrices = useMemo(
    () =>
      COUNTER_SLATS.map((x) => new Matrix4().makeTranslation(x, 0.49, -7.53)),
    [],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [geometry, material, matrices]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, matrices.length]}
      receiveShadow
    />
  );
}

function SteamWisps() {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const group = ref.current;
    if (!group) return;
    const t = clock.elapsedTime;
    group.children.forEach((child, i) => {
      const mesh = child as Mesh;
      const cycle = (t * 0.42 + i * 0.33) % 1;
      mesh.position.y = 1.28 + cycle * 0.4;
      mesh.position.x =
        STEAM_X[i % STEAM_X.length] + Math.sin(t * 1.8 + i) * 0.025;
      const scale = 0.6 + cycle * 0.85;
      mesh.scale.set(scale, scale, scale);
    });
  });

  return (
    <group ref={ref}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh key={i} position={[STEAM_X[i % STEAM_X.length], 1.35, -8.4]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshBasicMaterial color="#fff8ee" transparent opacity={0.2} />
        </mesh>
      ))}
    </group>
  );
}

function ContactShadow({
  map,
  x,
  y,
  z,
  w,
  d,
}: {
  map: Texture;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
}) {
  return (
    <mesh position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} />
    </mesh>
  );
}

function ArchitectureWindowSide({
  side,
  isNight,
  isSunset,
  glassTint,
  glassGlow,
  blindSlats,
  plaster,
  walnut,
  windowGlass,
}: {
  side: number;
  isNight: boolean;
  isSunset: boolean;
  glassTint: string;
  glassGlow: number;
  blindSlats: number[];
  plaster: PbrSet;
  walnut: PbrSet;
  windowGlass: Texture;
}) {
  const wallX = side * 6.0;
  const rotY = side < 0 ? Math.PI / 2 : -Math.PI / 2;

  return (
    <group key={side}>
      <mesh position={[wallX, 2.01, -6]} rotation={[0, rotY, 0]} receiveShadow>
        <planeGeometry args={[12.2, 4.05]} />
        <meshStandardMaterial
          color="#f2e9db"
          map={plaster.map}
          normalMap={plaster.normalMap}
          roughnessMap={plaster.roughnessMap}
          roughness={0.88}
        />
      </mesh>
      {/* Lower café-green paneling and warm walnut chair rail */}
      <mesh position={[side * 5.95, 0.48, -6]} receiveShadow>
        <boxGeometry args={[0.1, 0.96, 12.0]} />
        <meshStandardMaterial
          color="#1e3932"
          normalMap={plaster.normalMap}
          roughness={0.78}
        />
      </mesh>
      <mesh position={[side * 5.9, 0.98, -6]}>
        <boxGeometry args={[0.15, 0.065, 12.0]} />
        <meshStandardMaterial
          map={walnut.map}
          normalMap={walnut.normalMap}
          color="#8a5a38"
          roughness={0.5}
        />
      </mesh>

      {/* Three recessed fluted-glass café windows with wooden blinds and sills */}
      {WINDOW_Z.map((z, wIdx) => (
        <group key={z} position={[side * 5.92, 2.15, z]}>
          {/* Deep walnut outer architectural casing */}
          <mesh>
            <boxGeometry args={[0.16, 2.28, 3.22]} />
            <meshStandardMaterial
              map={walnut.map}
              color="#472d1c"
              roughness={0.55}
            />
          </mesh>
          {/* Projecting walnut interior windowsill ledge */}
          <mesh position={[-side * 0.11, -1.12, 0]} receiveShadow>
            <boxGeometry args={[0.26, 0.065, 3.36]} />
            <meshStandardMaterial
              map={walnut.map}
              normalMap={walnut.normalMap}
              color="#6b4429"
              roughness={0.48}
            />
          </mesh>
          {/* Top walnut valance box hiding blind header */}
          <mesh position={[-side * 0.1, 1.08, 0]}>
            <boxGeometry args={[0.16, 0.12, 3.12]} />
            <meshStandardMaterial
              map={walnut.map}
              color="#3d2618"
              roughness={0.52}
            />
          </mesh>

          {/* Backlit fluted & frosted café glass panel */}
          <mesh position={[-side * 0.082, 0, 0]} rotation={[0, rotY, 0]}>
            <planeGeometry args={[2.98, 2.06]} />
            <meshStandardMaterial
              map={windowGlass}
              emissiveMap={windowGlass}
              emissive={glassTint}
              emissiveIntensity={glassGlow}
              roughness={0.22}
            />
          </mesh>

          {/* 3D Partially-Lowered Warm Walnut Slatted Café Blinds (top ~24%) */}
          {blindSlats.map((sy) => (
            <mesh
              key={sy}
              position={[-side * 0.115, sy, 0]}
              rotation={[0, 0, side * 0.24]}
            >
              <boxGeometry args={[0.045, 0.012, 2.96]} />
              <meshStandardMaterial
                map={walnut.map}
                color="#8f5d38"
                roughness={0.55}
              />
            </mesh>
          ))}
          {/* Subtle vertical brass blind cords */}
          {[-0.96, 0.96].map((cz) => (
            <mesh key={cz} position={[-side * 0.118, 0.74, cz]}>
              <boxGeometry args={[0.012, 0.56, 0.014]} />
              <meshStandardMaterial
                color="#c99c54"
                metalness={0.75}
                roughness={0.28}
              />
            </mesh>
          ))}

          {/* Sleek 6-pane matte-bronze industrial café mullions (2 vertical + 1 transom) */}
          {[-0.98, 0.98].map((mz) => (
            <mesh key={mz} position={[-side * 0.095, 0, mz]}>
              <boxGeometry args={[0.03, 2.08, 0.042]} />
              <meshStandardMaterial
                color="#261d17"
                metalness={0.4}
                roughness={0.42}
              />
            </mesh>
          ))}
          <mesh position={[-side * 0.095, -0.34, 0]}>
            <boxGeometry args={[0.03, 0.042, 3.0]} />
            <meshStandardMaterial
              color="#261d17"
              metalness={0.4}
              roughness={0.42}
            />
          </mesh>

          {/* Curated cozy windowsill decor (varies subtly per window) */}
          {wIdx % 2 === 0 ? (
            <group position={[-side * 0.15, -1.085, wIdx === 0 ? 0.55 : -0.55]}>
              {/* Warm mini brass café candle lantern */}
              <mesh position={[0, 0.02, 0]}>
                <cylinderGeometry args={[0.055, 0.062, 0.03, 12]} />
                <meshStandardMaterial
                  color="#c99c54"
                  metalness={0.8}
                  roughness={0.25}
                />
              </mesh>
              <mesh position={[0, 0.09, 0]}>
                <cylinderGeometry args={[0.044, 0.044, 0.12, 12]} />
                <meshStandardMaterial
                  color="#fff3d1"
                  emissive="#ffbe5c"
                  emissiveIntensity={isNight ? 1.8 : 0.9}
                  transparent
                  opacity={0.82}
                />
              </mesh>
              <mesh position={[0, 0.155, 0]}>
                <cylinderGeometry args={[0.052, 0.056, 0.02, 12]} />
                <meshStandardMaterial
                  color="#c99c54"
                  metalness={0.8}
                  roughness={0.25}
                />
              </mesh>
            </group>
          ) : (
            <group position={[-side * 0.15, -1.085, 0.42]}>
              {/* Stacked coffee-table art books + ceramic cup */}
              <mesh position={[0, 0.016, 0]}>
                <boxGeometry args={[0.16, 0.028, 0.24]} />
                <meshStandardMaterial color="#1e3932" roughness={0.75} />
              </mesh>
              <mesh position={[0, 0.042, 0.01]} rotation={[0, 0.12, 0]}>
                <boxGeometry args={[0.14, 0.024, 0.21]} />
                <meshStandardMaterial color="#b5834a" roughness={0.72} />
              </mesh>
            </group>
          )}

          {/* Tiny potted herb / succulent accent on windowsill */}
          <group position={[-side * 0.15, -1.085, wIdx === 1 ? -0.62 : 0.0]}>
            <mesh position={[0, 0.045, 0]}>
              <cylinderGeometry args={[0.052, 0.04, 0.09, 12]} />
              <meshStandardMaterial color="#f2eadc" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.105, 0]}>
              <dodecahedronGeometry args={[0.055, 0]} />
              <meshStandardMaterial color="#3c7352" roughness={0.75} />
            </mesh>
          </group>

          {/* Subtle warm sunlight beam slanting gently inward during daytime */}
          <mesh
            visible={!isNight}
            position={[-side * 0.55, -0.35, 0]}
            rotation={[0, rotY, 0]}
          >
            <planeGeometry args={[2.5, 1.85]} />
            <meshBasicMaterial
              color={isSunset ? "#ffbe73" : "#fff1cc"}
              transparent
              opacity={0.038}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function RealArchitecture({
  time,
  floor,
  walnut,
  plaster,
  brick,
  windowGlass,
  openDoorMap,
  exitSignMap,
  onReady,
}: {
  time: string;
  floor: PbrSet;
  walnut: PbrSet;
  plaster: PbrSet;
  brick: PbrSet;
  windowGlass: Texture;
  openDoorMap: Texture;
  exitSignMap: Texture;
  onReady?: () => void;
}) {
  const isNight = time.toLowerCase().includes("night");
  const isSunset =
    time.toLowerCase().includes("sunset") ||
    time.toLowerCase().includes("evening");
  const glassTint = isNight ? "#9bb7dc" : isSunset ? "#ffd29e" : "#fff8eb";
  const glassGlow = isNight ? 0.56 : isSunset ? 0.88 : 0.94;
  const blindSlats = [0.88, 0.78, 0.68, 0.58, 0.48];
  return (
    <group>
      <CafeRenderStage id="architecture-shell" stage={0} onReady={onReady}>
        <>
          {/* Real Oak Wood Plank Floor */}
          <mesh
            position={[0, 0, -6]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[12.2, 12.2]} />
            <meshStandardMaterial
              map={floor.map}
              normalMap={floor.normalMap}
              roughnessMap={floor.roughnessMap}
              roughness={0.78}
            />
          </mesh>

          {/* Ceiling (warm matte architectural plaster) */}
          <mesh
            position={[0, 4.02, -6]}
            rotation={[Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[12.2, 12.2]} />
            <meshStandardMaterial
              color="#f3eadc"
              map={plaster.map}
              normalMap={plaster.normalMap}
              roughnessMap={plaster.roughnessMap}
              roughness={0.92}
            />
          </mesh>

          {/* Exposed Walnut Ceiling Beams */}
          {[-3, 0, 3].map((x) => (
            <mesh key={x} position={[x, 3.92, -6]} receiveShadow>
              <boxGeometry args={[0.2, 0.2, 12.1]} />
              <meshStandardMaterial
                map={walnut.map}
                normalMap={walnut.normalMap}
                roughnessMap={walnut.roughnessMap}
                color="#6e4a31"
                roughness={0.68}
              />
            </mesh>
          ))}

          {/* Back feature wall: exposed warm brick and centered green panel */}
          <mesh position={[0, 2.01, -12.0]} receiveShadow>
            <planeGeometry args={[12.2, 4.05]} />
            <meshStandardMaterial
              color="#9e745f"
              map={brick.map}
              normalMap={brick.normalMap}
              roughnessMap={brick.roughnessMap}
              roughness={0.88}
            />
          </mesh>
          {/* Centered green architectural panel */}
          <mesh position={[-0.2, 2.01, -11.96]} receiveShadow>
            <boxGeometry args={[6.1, 4.02, 0.05]} />
            <meshStandardMaterial
              color="#1e3932"
              normalMap={plaster.normalMap}
              roughnessMap={plaster.roughnessMap}
              roughness={0.82}
            />
          </mesh>
          {/* Brushed brass vertical trim framing the green feature panel */}
          {[-3.27, 2.87].map((x) => (
            <mesh key={x} position={[x, 2.01, -11.93]}>
              <boxGeometry args={[0.045, 4.0, 0.06]} />
              <meshStandardMaterial
                color="#d8aa60"
                metalness={0.82}
                roughness={0.24}
              />
            </mesh>
          ))}

          {/* Front Entrance Wall (Cream Plaster + Walnut Wainscot) */}
          <mesh
            position={[0, 2.01, 0]}
            rotation={[0, Math.PI, 0]}
            receiveShadow
          >
            <planeGeometry args={[12.2, 4.05]} />
            <meshStandardMaterial
              color="#efe6d8"
              map={plaster.map}
              normalMap={plaster.normalMap}
              roughnessMap={plaster.roughnessMap}
              roughness={0.9}
            />
          </mesh>
        </>
      </CafeRenderStage>

      {[-1, 1].map((side, index) => (
        <CafeRenderStage
          key={side}
          id={`architecture-window-${side < 0 ? "left" : "right"}`}
          stage={index + 1}
        >
          <ArchitectureWindowSide
            side={side}
            isNight={isNight}
            isSunset={isSunset}
            glassTint={glassTint}
            glassGlow={glassGlow}
            blindSlats={blindSlats}
            plaster={plaster}
            walnut={walnut}
            windowGlass={windowGlass}
          />
        </CafeRenderStage>
      ))}

      <CafeRenderStage id="architecture-doors" stage={3}>
        <>
          {/* Front Glass Double Doors + Transom + Brass Kick-Plates & Pull Handles */}
          <group position={[0, 0, -0.06]}>
            <mesh position={[0, 1.38, 0]}>
              <boxGeometry args={[2.14, 2.76, 0.14]} />
              <meshStandardMaterial
                map={walnut.map}
                color="#362216"
                roughness={0.55}
              />
            </mesh>
            {/* Illuminated fluted-glass top transom above double doors */}
            <mesh position={[0, 2.52, -0.078]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[1.86, 0.34]} />
              <meshStandardMaterial
                map={windowGlass}
                emissiveMap={windowGlass}
                emissive={glassTint}
                emissiveIntensity={glassGlow * 0.85}
                roughness={0.2}
              />
            </mesh>
            {[-0.48, 0.48].map((x) => (
              <group key={x}>
                <mesh position={[x, 1.36, -0.076]} rotation={[0, Math.PI, 0]}>
                  <planeGeometry args={[0.84, 1.82]} />
                  <meshStandardMaterial
                    map={windowGlass}
                    emissiveMap={windowGlass}
                    emissive={glassTint}
                    emissiveIntensity={glassGlow * 0.8}
                    roughness={0.2}
                  />
                </mesh>
                {/* Horizontal mid-rail bar across door glass */}
                <mesh position={[x, 1.04, -0.082]}>
                  <boxGeometry args={[0.86, 0.045, 0.025]} />
                  <meshStandardMaterial
                    color="#261d17"
                    metalness={0.4}
                    roughness={0.45}
                  />
                </mesh>
                {/* Brushed-brass architectural kick-plate at door bottom */}
                <mesh position={[x, 0.22, -0.08]}>
                  <boxGeometry args={[0.86, 0.38, 0.02]} />
                  <meshStandardMaterial
                    color="#c89a4e"
                    metalness={0.82}
                    roughness={0.28}
                  />
                </mesh>
                {/* Brass vertical door pull handle */}
                <mesh position={[x * 0.25, 1.12, -0.115]}>
                  <cylinderGeometry args={[0.018, 0.018, 0.48, 10]} />
                  <meshStandardMaterial
                    color="#d8aa60"
                    metalness={0.85}
                    roughness={0.22}
                  />
                </mesh>
              </group>
            ))}
            <mesh position={[-0.48, 1.56, -0.1]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[0.54, 0.23]} />
              <meshBasicMaterial map={openDoorMap} />
            </mesh>
            <mesh position={[0, 2.94, -0.06]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[1.1, 0.34]} />
              <meshBasicMaterial map={exitSignMap} />
            </mesh>
          </group>
        </>
      </CafeRenderStage>
    </group>
  );
}

function CommercialEspressoMachine({
  steelMap,
  medallionMap,
}: {
  steelMap: Texture;
  medallionMap: Texture;
}) {
  return (
    /* Rotated PI so groupheads, steam wands & drip tray face Leo (-Z), while branded back faces customers (+Z) */
    <group position={[-1.44, 1.045, -7.98]} rotation={[0, Math.PI, 0]}>
      {/* Main brushed stainless chassis */}
      <mesh position={[0, 0.42, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[1.28, 0.82, 0.56]} />
        <meshStandardMaterial
          map={steelMap}
          color="#dde3e8"
          metalness={0.82}
          roughness={0.24}
        />
      </mesh>
      {/* Green enamel side panels */}
      {[-0.65, 0.65].map((x) => (
        <mesh key={x} position={[x, 0.41, -0.02]}>
          <boxGeometry args={[0.036, 0.8, 0.58]} />
          <meshStandardMaterial
            color="#194238"
            roughness={0.42}
            metalness={0.24}
          />
        </mesh>
      ))}
      {/* Customer-facing (-Z in local = +Z in world) La Marzocco style architectural backplate */}
      <mesh position={[0, 0.42, -0.31]}>
        <boxGeometry args={[1.24, 0.72, 0.03]} />
        <meshStandardMaterial
          color="#1e3932"
          roughness={0.38}
          metalness={0.25}
        />
      </mesh>
      <mesh position={[0, 0.42, -0.33]}>
        <boxGeometry args={[1.12, 0.58, 0.015]} />
        <meshStandardMaterial
          map={steelMap}
          color="#d2d8dd"
          metalness={0.85}
          roughness={0.22}
        />
      </mesh>
      {/* Customer-facing circular brass Juniper Reserve emblem & brass trim bar */}
      <mesh position={[0, 0.45, -0.342]} rotation={[0, Math.PI, 0]}>
        <circleGeometry args={[0.16, 28]} />
        <meshBasicMaterial map={medallionMap} transparent />
      </mesh>
      <mesh position={[0, 0.19, -0.34]}>
        <boxGeometry args={[0.92, 0.035, 0.02]} />
        <meshStandardMaterial
          color="#d5a65b"
          metalness={0.84}
          roughness={0.22}
        />
      </mesh>

      {/* Top brass bezel & wrap-around cup warmer rail */}
      <mesh position={[0, 0.84, 0]}>
        <boxGeometry args={[1.32, 0.034, 0.6]} />
        <meshStandardMaterial
          color="#d5a65b"
          metalness={0.82}
          roughness={0.22}
        />
      </mesh>
      {[-0.26, 0.26].map((z) => (
        <mesh key={z} position={[0, 0.94, z]}>
          <boxGeometry args={[1.22, 0.018, 0.018]} />
          <meshStandardMaterial
            color="#d5a65b"
            metalness={0.84}
            roughness={0.22}
          />
        </mesh>
      ))}
      {[-0.6, 0.6].map((x) => (
        <mesh key={x} position={[x, 0.94, 0]}>
          <boxGeometry args={[0.018, 0.018, 0.54]} />
          <meshStandardMaterial
            color="#d5a65b"
            metalness={0.84}
            roughness={0.22}
          />
        </mesh>
      ))}

      {/* Barista-facing (+Z in local = -Z in world) control fascia, gauges, 3 groupheads & steam wands */}
      <mesh position={[0, 0.64, 0.27]}>
        <boxGeometry args={[1.22, 0.2, 0.04]} />
        <meshStandardMaterial
          color="#1f2527"
          metalness={0.62}
          roughness={0.3}
        />
      </mesh>
      {[-0.44, 0.44].map((x) => (
        <group key={x} position={[x, 0.65, 0.295]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.045, 0.045, 0.015, 16]} />
            <meshStandardMaterial
              color="#d5a65b"
              metalness={0.82}
              roughness={0.22}
            />
          </mesh>
          <mesh position={[0, 0, 0.01]}>
            <circleGeometry args={[0.036, 16]} />
            <meshBasicMaterial color="#fbf4e4" />
          </mesh>
        </group>
      ))}
      {/* Glowing brew status indicator bar */}
      <mesh position={[0, 0.65, 0.295]}>
        <boxGeometry args={[0.38, 0.022, 0.01]} />
        <meshStandardMaterial
          color="#ffe3a8"
          emissive="#ffae42"
          emissiveIntensity={1.6}
        />
      </mesh>
      {[-0.4, 0, 0.4].map((x) => (
        <group key={x} position={[x, 0.42, 0.29]}>
          <mesh>
            <boxGeometry args={[0.22, 0.15, 0.11]} />
            <meshStandardMaterial
              map={steelMap}
              metalness={0.86}
              roughness={0.18}
            />
          </mesh>
          <mesh position={[0, -0.095, 0.055]}>
            <cylinderGeometry args={[0.052, 0.048, 0.068, 12]} />
            <meshStandardMaterial
              color="#cfd6db"
              metalness={0.88}
              roughness={0.15}
            />
          </mesh>
          <mesh position={[0, -0.1, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.017, 0.022, 0.16, 10]} />
            <meshStandardMaterial color="#5e371f" roughness={0.5} />
          </mesh>
          {/* Porcelain espresso cup on barista drip tray */}
          <mesh position={[0, -0.32, 0.065]}>
            <cylinderGeometry args={[0.052, 0.042, 0.1, 14]} />
            <meshStandardMaterial color="#f9f4eb" roughness={0.18} />
          </mesh>
        </group>
      ))}
      {[-0.56, 0.56].map((x) => (
        <mesh
          key={x}
          position={[x, 0.32, 0.32]}
          rotation={[0.25, 0, x < 0 ? 0.18 : -0.18]}
        >
          <cylinderGeometry args={[0.01, 0.008, 0.26, 8]} />
          <meshStandardMaterial
            color="#e2e8ec"
            metalness={0.9}
            roughness={0.14}
          />
        </mesh>
      ))}
      <mesh position={[0, 0.035, 0.33]} receiveShadow>
        <boxGeometry args={[1.24, 0.065, 0.22]} />
        <meshStandardMaterial
          map={steelMap}
          color="#c8d0d6"
          metalness={0.82}
          roughness={0.25}
        />
      </mesh>
      {/* Pre-warmed porcelain cup stack on top warmer tray */}
      {[-0.44, -0.22, 0, 0.22, 0.44].map((x, idx) => (
        <mesh key={x} position={[x, 0.91, -0.02]}>
          <cylinderGeometry args={[0.052, 0.045, 0.11, 12]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? "#f8f1e4" : "#e3d3bc"}
            roughness={0.18}
          />
        </mesh>
      ))}
    </group>
  );
}

function BaristaWorkstationBack({
  walnut,
  steelMap,
}: {
  walnut: PbrSet;
  steelMap: Texture;
}) {
  return (
    <group>
      {/* Walnut architectural side end-panels + brass toe-kicks on left & right counter ends */}
      {[-2.25, 2.25].map((x) => (
        <group key={x} position={[x, 0.49, -8.0]}>
          <mesh>
            <boxGeometry args={[0.03, 0.86, 0.84]} />
            <meshStandardMaterial
              map={walnut.map}
              normalMap={walnut.normalMap}
              color="#7a5031"
              roughness={0.55}
            />
          </mesh>
          <mesh position={[0, -0.455, 0]}>
            <boxGeometry args={[0.035, 0.07, 0.9]} />
            <meshStandardMaterial
              color="#d4a65a"
              metalness={0.82}
              roughness={0.24}
            />
          </mesh>
        </group>
      ))}

      {/* Barista-side (-Z) under-counter workstation at z = -8.46 */}
      {/* 1. Under-counter Mini Glass-Door Milk Fridge (left bay) */}
      <group position={[-1.25, 0.46, -8.46]}>
        <mesh>
          <boxGeometry args={[1.18, 0.82, 0.05]} />
          <meshStandardMaterial
            color="#1c2224"
            metalness={0.5}
            roughness={0.35}
          />
        </mesh>
        {/* Cool lit interior behind glass fridge door */}
        <mesh position={[0, 0, -0.028]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.04, 0.68]} />
          <meshStandardMaterial
            color="#d8eef5"
            emissive="#bfe2ee"
            emissiveIntensity={0.45}
            roughness={0.2}
          />
        </mesh>
        {/* Milk cartons (Oat, Whole, Almond) visible inside mini fridge */}
        {[
          [-0.36, "#f4eedf", "#2f6b53"],
          [-0.18, "#f4eedf", "#2f6b53"],
          [0.02, "#ffffff", "#3a6ea5"],
          [0.2, "#ffffff", "#3a6ea5"],
          [0.38, "#f7e7cf", "#a86d3b"],
        ].map(([mx, body, cap], idx) => (
          <group key={idx} position={[Number(mx), -0.14, -0.032]}>
            <mesh>
              <boxGeometry args={[0.11, 0.28, 0.02]} />
              <meshStandardMaterial color={String(body)} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.12, -0.004]}>
              <boxGeometry args={[0.11, 0.06, 0.02]} />
              <meshStandardMaterial color={String(cap)} roughness={0.45} />
            </mesh>
          </group>
        ))}
        {/* Fridge shelf bar & brushed chrome vertical handle */}
        <mesh position={[0, 0.04, -0.034]}>
          <boxGeometry args={[1.02, 0.02, 0.02]} />
          <meshStandardMaterial
            color="#b8c2c8"
            metalness={0.8}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0.48, 0.04, -0.055]}>
          <cylinderGeometry args={[0.012, 0.012, 0.34, 8]} />
          <meshStandardMaterial
            color="#d8dfe4"
            metalness={0.86}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* 2. Center Barista Recessed Supply Cubbies (cup stacks, ice well, towel) */}
      <group position={[0.15, 0.46, -8.46]}>
        <mesh>
          <boxGeometry args={[1.28, 0.82, 0.04]} />
          <meshStandardMaterial color="#12241f" roughness={0.8} />
        </mesh>
        {[-0.04, -0.38, 0.38].map((sy) => (
          <mesh key={sy} position={[0, sy, -0.03]}>
            <boxGeometry args={[1.24, 0.035, 0.06]} />
            <meshStandardMaterial
              map={walnut.map}
              color="#7a5031"
              roughness={0.55}
            />
          </mesh>
        ))}
        {/* Stacked takeaway cups & sleeves on top cubby shelf */}
        {[-0.42, -0.24, -0.06].map((cx) => (
          <mesh key={cx} position={[cx, 0.14, -0.04]}>
            <cylinderGeometry args={[0.048, 0.04, 0.24, 12]} />
            <meshStandardMaterial color="#fbf5e9" roughness={0.4} />
          </mesh>
        ))}
        {/* Stainless ice bin cover on right side of cubby */}
        <mesh position={[0.32, 0.12, -0.035]}>
          <boxGeometry args={[0.44, 0.22, 0.04]} />
          <meshStandardMaterial
            map={steelMap}
            metalness={0.82}
            roughness={0.24}
          />
        </mesh>
        {/* Folded dark-green barista towel hanging on brass bar */}
        <mesh position={[-0.25, -0.18, -0.05]}>
          <boxGeometry args={[0.26, 0.22, 0.025]} />
          <meshStandardMaterial color="#1d5945" roughness={0.9} />
        </mesh>
      </group>

      {/* 3. Under-Counter Cash Drawer & Storage Drawers (right bay under POS) */}
      <group position={[1.48, 0.46, -8.46]}>
        {[0.24, -0.04, -0.3].map((dy, idx) => (
          <group key={dy} position={[0, dy, -0.02]}>
            <mesh>
              <boxGeometry args={[1.08, idx === 0 ? 0.18 : 0.22, 0.04]} />
              <meshStandardMaterial
                color={idx === 0 ? "#242a2c" : "#18332c"}
                metalness={idx === 0 ? 0.45 : 0.1}
                roughness={0.5}
              />
            </mesh>
            {/* Brushed brass drawer pull */}
            <mesh position={[0, 0, -0.03]}>
              <boxGeometry args={[0.24, 0.022, 0.02]} />
              <meshStandardMaterial
                color="#d8aa60"
                metalness={0.84}
                roughness={0.22}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function CafeFurniture({
  layout,
  models,
  shadowMap,
}: {
  layout: InteriorLayout;
  models: ReturnType<typeof useRealCafeModels>;
  shadowMap: Texture;
}) {
  const placements = useMemo(() => interiorPlacements(layout), [layout]);
  return (
    <>
      <InteriorBatches owner="cafe-furniture" placements={placements} />
      {placements
        .filter(
          (p) =>
            p.renderer === "cafe-table" || p.renderer === "cafe-round-table",
        )
        .map(({ instance: item, renderer, matrix }) => {
          const round = renderer === "cafe-round-table";
          const index = Number(item.code.split("-").at(-1));
          return (
            <group key={item.id} matrix={matrix} matrixAutoUpdate={false}>
              <ContactShadow
                map={shadowMap}
                x={0}
                y={0.008}
                z={0}
                w={round ? 1.4 : 1.75}
                d={round ? 1.4 : 1.15}
              />
              {round ? (
                <>
                  <ModelClone
                    source={models.plant}
                    position={[-0.08, 0.472, -0.06]}
                    scale={0.78}
                  />
                  <ModelClone
                    source={models.cupOnSaucer}
                    position={[0.18, 0.472, 0.12]}
                    scale={1.1}
                  />
                </>
              ) : (
                <>
                  <ModelClone
                    source={index % 2 === 0 ? models.plant : models.vase}
                    position={[0, 0.801, 0]}
                    scale={index % 2 === 0 ? 0.82 : 0.48}
                  />
                  {[2, 3, 4].includes(index) && (
                    <ModelClone
                      source={models.cupOnSaucer}
                      position={[index % 2 === 0 ? 0.36 : -0.36, 0.801, 0.14]}
                      rotation={[0, index * 0.9, 0]}
                      scale={1.12}
                    />
                  )}
                </>
              )}
            </group>
          );
        })}
    </>
  );
}

type CafeSignTextures = {
  header: Texture;
  medallion: Texture;
  pickup: Texture;
  menu: Texture;
  pos: Texture;
  chalkboard: Texture;
  art0: Texture;
  art1: Texture;
  orderHere: Texture;
  waitHere: Texture;
  condiments: Texture;
  trash: Texture;
  restroom: Texture;
  employees: Texture;
  openDoor: Texture;
  exit: Texture;
  steelMap: Texture;
  rugMap: Texture;
  shadowMap: Texture;
};

// These textures are immutable and reused across café visits for the WebGL renderer lifetime.
let sharedCafeSignTextures: CafeSignTextures | null = null;
let sharedCafeMenuSignature = "";

function getCafeSignTextures(
  catalog: CafeCatalogData | null,
): CafeSignTextures {
  const signature = catalog
    ? JSON.stringify([
        catalog.storeName,
        catalog.locale,
        catalog.currency,
        catalog.items.map((item) => [
          item.productCode,
          item.name,
          item.basePrice,
          item.available,
          item.variants.map((variant) => variant.name),
        ]),
      ])
    : "unavailable";
  if (sharedCafeSignTextures) {
    if (signature !== sharedCafeMenuSignature) {
      sharedCafeSignTextures.menu.dispose();
      sharedCafeSignTextures.pos.dispose();
      sharedCafeSignTextures.menu = createMenuTexture(catalog);
      sharedCafeSignTextures.pos = createPosTexture(catalog);
      sharedCafeMenuSignature = signature;
    }
    return sharedCafeSignTextures;
  }

  sharedCafeSignTextures = {
    header: createSignTexture(
      CAFE_BRAND.signage.mainHeaderTitle,
      CAFE_BRAND.signage.mainHeaderSubtitle,
      CAFE_BRAND.colors.darkGreen,
      CAFE_BRAND.colors.white,
      CAFE_BRAND.colors.primary,
      1024,
      160,
    ),
    medallion: createReserveMedallionTexture(),
    pickup: createSignTexture(
      CAFE_BRAND.signage.pickup,
      CAFE_BRAND.signage.mobilePickup,
      CAFE_BRAND.colors.darkGreen,
      CAFE_BRAND.colors.white,
      CAFE_BRAND.colors.primary,
      512,
      128,
    ),
    menu: createMenuTexture(catalog),
    pos: createPosTexture(catalog),
    chalkboard: createChalkboardTexture(),
    art0: createArtTexture(0),
    art1: createArtTexture(1),
    orderHere: createSignTexture(
      CAFE_BRAND.signage.orderHere,
      CAFE_BRAND.signage.orderSub,
      CAFE_BRAND.colors.primary,
      CAFE_BRAND.colors.white,
      "#d9f2e6",
    ),
    waitHere: createSignTexture(
      "PLEASE WAIT HERE",
      "LINE STARTS HERE",
      CAFE_BRAND.colors.darkGreen,
      CAFE_BRAND.colors.white,
      CAFE_BRAND.colors.primary,
    ),
    condiments: createSignTexture(
      CAFE_BRAND.signage.condimentStation,
      CAFE_BRAND.signage.condimentSub,
      CAFE_BRAND.colors.darkGreen,
      CAFE_BRAND.colors.white,
      CAFE_BRAND.colors.primary,
    ),
    trash: createSignTexture(
      CAFE_BRAND.signage.returnTray,
      "TRASH / RECYCLE",
      "#1f2926",
      "#e8f3ee",
      CAFE_BRAND.colors.primary,
    ),
    restroom: createSignTexture("RESTROOM →", "GUESTS ONLY"),
    employees: createSignTexture(
      "EMPLOYEES ONLY",
      "STAFF AREA",
      "#4d2320",
      "#fff2e6",
      "#f0b27a",
    ),
    openDoor: createSignTexture("OPEN", "PUSH / PULL", "#153b34", "#ffe1a4"),
    exit: createSignTexture("EXIT", "", "#153b34", "#ffe1a4", "#d8aa60"),
    steelMap: createBrushedSteelTexture(),
    rugMap: createWovenRugTexture(),
    shadowMap: createContactShadowTexture(),
  };
  sharedCafeMenuSignature = signature;

  return sharedCafeSignTextures;
}

function RealCafeContent({
  time,
  npcs,
  layout,
  catalog,
  onReady,
}: {
  time: string;
  npcs: NpcDto[];
  layout: InteriorLayout | null;
  catalog: CafeCatalogData | null;
  onReady?: () => void;
}) {
  const mood = cafeMood(time);
  const isNight = time.toLowerCase().includes("night");
  const cafeRootRef = useRef<Group>(null);
  const pbr = useRealCafeTextures();
  const models = useRealCafeModels();
  const endContentCommitSpan = useRef<(() => void) | null>(null);
  if (endContentCommitSpan.current === null) {
    endContentCommitSpan.current = startPerformanceSpan("cafe-content-commit");
  }

  useEffect(() => {
    endContentCommitSpan.current?.();
    endContentCommitSpan.current = null;
  }, []);

  const signs = useMemo(() => getCafeSignTextures(catalog), [catalog]);

  const patrons = useMemo(
    () =>
      CAFE_PATRONS.flatMap((cfg, index) => {
        const npc = npcs.find(
          (item) => item.npcCode === `CAFE_PATRON_0${index + 1}`,
        );
        return npc
          ? [
              {
                cfg,
                npc,
                person: {
                  ...npcToPerson(npc, index),
                  state: "Sitting" as const,
                },
              },
            ]
          : [];
      }),
    [npcs],
  );

  const windowGlassByPhase = useMemo(
    () => ({
      Morning: createWindowGlassTexture("Morning"),
      Noon: createWindowGlassTexture("Noon"),
      Sunset: createWindowGlassTexture("Sunset"),
      Night: createWindowGlassTexture("Night"),
    }),
    [],
  );
  const windowGlass =
    windowGlassByPhase[time as keyof typeof windowGlassByPhase] ??
    windowGlassByPhase.Morning;

  useEffect(() => {
    return () => {
      Object.values(windowGlassByPhase).forEach((texture) => texture.dispose());
    };
  }, [windowGlassByPhase]);

  return (
    <group ref={cafeRootRef}>
      <CafeRenderStage id="architecture" stage={0}>
        <>
          <hemisphereLight
            args={[mood.hemiSky, mood.hemiGround, mood.hemiIntensity * 0.8]}
          />
          <directionalLight
            castShadow
            position={[9, 7, -4]}
            intensity={mood.sunIntensity * 0.9}
            color={mood.sunColor}
            shadow-mapSize={[512, 512]}
            shadow-camera-left={-7}
            shadow-camera-right={7}
            shadow-camera-top={7}
            shadow-camera-bottom={-7}
            shadow-camera-near={1}
            shadow-camera-far={24}
            shadow-normalBias={0.035}
            shadow-radius={3}
          />
          <pointLight
            position={[0, 2.85, -6.4]}
            intensity={mood.pendantIntensity * 0.95}
            distance={13.5}
            decay={1.8}
            color={mood.pendantColor}
          />
          <RealArchitecture
            time={time}
            floor={pbr.floor}
            walnut={pbr.walnut}
            plaster={pbr.plaster}
            brick={pbr.brick}
            windowGlass={windowGlass}
            openDoorMap={signs.openDoor}
            exitSignMap={signs.exit}
            onReady={onReady}
          />
        </>
      </CafeRenderStage>

      <CafeRenderStage id="pendant-row-one" stage={1}>
        {PENDANT_Z.map((z) => (
          <group key={z} position={[PENDANT_X[0], 2.83, z]}>
            <ModelClone source={models.lamp} scale={1} />
            <mesh position={[0, 0.34, 0]}>
              <sphereGeometry args={[0.065, 10, 10]} />
              <meshStandardMaterial
                color="#fff6df"
                emissive={mood.pendantColor}
                emissiveIntensity={2.2}
              />
            </mesh>
          </group>
        ))}
      </CafeRenderStage>

      <CafeRenderStage id="pendant-row-two" stage={2}>
        {PENDANT_Z.map((z) => (
          <group key={z} position={[PENDANT_X[1], 2.83, z]}>
            <ModelClone source={models.lamp} scale={1} />
            <mesh position={[0, 0.34, 0]}>
              <sphereGeometry args={[0.065, 10, 10]} />
              <meshStandardMaterial
                color="#fff6df"
                emissive={mood.pendantColor}
                emissiveIntensity={2.2}
              />
            </mesh>
          </group>
        ))}
      </CafeRenderStage>

      <CafeRenderStage id="pendant-row-three" stage={3}>
        {PENDANT_Z.map((z) => (
          <group key={z} position={[PENDANT_X[2], 2.83, z]}>
            <ModelClone source={models.lamp} scale={1} />
            <mesh position={[0, 0.34, 0]}>
              <sphereGeometry args={[0.065, 10, 10]} />
              <meshStandardMaterial
                color="#fff6df"
                emissive={mood.pendantColor}
                emissiveIntensity={2.2}
              />
            </mesh>
          </group>
        ))}
      </CafeRenderStage>

      <CafeRenderStage id="string-lights" stage={4}>
        {[-3.8, -7.8].map((z) => (
          <group key={z} position={[0, 0, z]}>
            {STRING_BULBS.map((b, i) => (
              <mesh key={i} position={[b.x, b.y, 0]}>
                <sphereGeometry args={[0.032, 8, 8]} />
                <meshStandardMaterial
                  color="#fff6dc"
                  emissive="#ffbf61"
                  emissiveIntensity={1.8}
                />
              </mesh>
            ))}
          </group>
        ))}
      </CafeRenderStage>

      <CafeRenderStage id="counter-shell" stage={5}>
        <>
          {/* MAIN BAR COUNTER */}
          <group>
            <ProceduralFeature layout={layout} code="CAFE-COUNTER">
              <ContactShadow
                map={signs.shadowMap}
                x={0}
                y={0.008}
                z={-8.0}
                w={5.0}
                d={1.4}
              />
              {/* Deep green base body */}
              <mesh position={[0, 0.49, -8.0]} castShadow receiveShadow>
                <boxGeometry args={[4.48, 0.98, 0.9]} />
                <meshStandardMaterial color="#1e3932" roughness={0.72} />
              </mesh>
              {/* Fluted Honey-Walnut front apron slats */}
              <CounterSlats walnut={pbr.walnut} />
              {/* Brushed Brass horizontal foot rail & toe-kick */}
              <mesh position={[0, 0.035, -7.52]}>
                <boxGeometry args={[4.5, 0.07, 0.04]} />
                <meshStandardMaterial
                  color="#d4a65a"
                  metalness={0.82}
                  roughness={0.24}
                />
              </mesh>
              <mesh position={[0, 0.14, -7.38]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.016, 0.016, 4.3, 10]} />
                <meshStandardMaterial
                  color="#d8aa60"
                  metalness={0.86}
                  roughness={0.2}
                />
              </mesh>
              {/* Circular medallion badges flanking PICK UP */}
              {[-1.42, 1.42].map((x) => (
                <mesh key={x} position={[x, 0.62, -7.49]}>
                  <circleGeometry args={[0.21, 32]} />
                  <meshBasicMaterial map={signs.medallion} transparent />
                </mesh>
              ))}
              {/* Real Poly Haven Marble Countertop Slab */}
              <mesh position={[0, 1.01, -8.0]} castShadow receiveShadow>
                <boxGeometry args={[4.58, 0.065, 1.0]} />
                <meshStandardMaterial
                  map={pbr.marble.map}
                  normalMap={pbr.marble.normalMap}
                  roughnessMap={pbr.marble.roughnessMap}
                  color="#faf4ea"
                  roughness={0.22}
                  metalness={0.04}
                />
              </mesh>
              {/* Warm under-lip LED glow strip */}
              <mesh position={[0, 0.96, -7.51]}>
                <boxGeometry args={[4.42, 0.02, 0.025]} />
                <meshStandardMaterial
                  color="#ffebc2"
                  emissive="#ffbf61"
                  emissiveIntensity={1.6}
                />
              </mesh>
              {/* Crisp PICK UP plaque on front of counter */}
              <mesh position={[0, 0.62, -7.49]}>
                <boxGeometry args={[1.65, 0.4, 0.04]} />
                <meshStandardMaterial color="#152320" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.62, -7.465]}>
                <planeGeometry args={[1.58, 0.34]} />
                <meshBasicMaterial map={signs.pickup} />
              </mesh>
            </ProceduralFeature>
          </group>
        </>
      </CafeRenderStage>

      <CafeRenderStage id="barista-workstation" stage={6}>
        <ProceduralFeature layout={layout} code="CAFE-COUNTER">
          <BaristaWorkstationBack
            walnut={pbr.walnut}
            steelMap={signs.steelMap}
          />
        </ProceduralFeature>
      </CafeRenderStage>

      <CafeRenderStage id="counter-equipment" stage={7}>
        <>
          <group>
            {/* Commercial 3-Group Brushed-Steel Espresso Machine (Barista-facing + branded backplate) */}
            <ProceduralFeature layout={layout} code="CAFE-ESPRESSO">
              <CommercialEspressoMachine
                steelMap={signs.steelMap}
                medallionMap={signs.medallion}
              />
              <SteamWisps />
            </ProceduralFeature>
            {/* Commercial Coffee Bean Grinder + Knock-Box + 3 Syrup Pump Bottles */}
            <ProceduralFeature layout={layout} code="CAFE-GRINDER">
              <group position={[-0.56, 1.045, -8.16]}>
                {/* Grinder base & stainless tower */}
                <mesh position={[0, 0.16, 0]}>
                  <boxGeometry args={[0.18, 0.32, 0.22]} />
                  <meshStandardMaterial
                    color="#22282a"
                    metalness={0.55}
                    roughness={0.32}
                  />
                </mesh>
                <mesh position={[0, 0.34, 0]}>
                  <cylinderGeometry args={[0.045, 0.065, 0.08, 12]} />
                  <meshStandardMaterial
                    color="#cfd6db"
                    metalness={0.85}
                    roughness={0.2}
                  />
                </mesh>
                {/* Clear glass bean hopper filled with dark espresso beans */}
                <mesh position={[0, 0.44, 0]}>
                  <cylinderGeometry args={[0.095, 0.045, 0.15, 14]} />
                  <meshStandardMaterial color="#3c2415" roughness={0.65} />
                </mesh>
                <mesh position={[0, 0.46, 0]}>
                  <cylinderGeometry args={[0.105, 0.052, 0.19, 14]} />
                  <meshStandardMaterial
                    color="#eef5f8"
                    transparent
                    opacity={0.35}
                    depthWrite={false}
                    roughness={0.12}
                  />
                </mesh>
                <mesh position={[0, 0.56, 0]}>
                  <cylinderGeometry args={[0.11, 0.11, 0.018, 14]} />
                  <meshStandardMaterial color="#1f2527" roughness={0.4} />
                </mesh>
                {/* Stainless espresso knock-box + tamper beside grinder */}
                <mesh position={[0.21, 0.05, -0.02]}>
                  <boxGeometry args={[0.14, 0.1, 0.16]} />
                  <meshStandardMaterial
                    color="#cad2d8"
                    metalness={0.82}
                    roughness={0.24}
                  />
                </mesh>
                <mesh
                  position={[0.21, 0.08, -0.02]}
                  rotation={[0, 0, Math.PI / 2]}
                >
                  <cylinderGeometry args={[0.01, 0.01, 0.13, 8]} />
                  <meshStandardMaterial color="#1d2224" roughness={0.7} />
                </mesh>
                {/* 3 Artisanal Coffee Syrup Bottles (Vanilla, Caramel, Hazelnut) */}
                {[
                  [0.34, 0.08, "#e6c27a"],
                  [0.43, 0.08, "#b86b2e"],
                  [0.52, 0.08, "#6e3b1f"],
                ].map(([sx, sz, col], i) => (
                  <group key={i} position={[Number(sx), 0, Number(sz)]}>
                    <mesh position={[0, 0.11, 0]}>
                      <cylinderGeometry args={[0.032, 0.034, 0.22, 12]} />
                      <meshStandardMaterial
                        color={String(col)}
                        roughness={0.22}
                        metalness={0.08}
                      />
                    </mesh>
                    <mesh position={[0, 0.25, 0]}>
                      <cylinderGeometry args={[0.01, 0.012, 0.07, 8]} />
                      <meshStandardMaterial
                        color="#d8aa60"
                        metalness={0.82}
                        roughness={0.22}
                      />
                    </mesh>
                  </group>
                ))}
              </group>
            </ProceduralFeature>
            <ProceduralFeature layout={layout} code="CAFE-COUNTER-DECOR">
              <ModelClone
                source={models.jug}
                position={[-0.78, 1.045, -8.32]}
                scale={0.62}
              />

              {/* Real Ceramic Vase + Takeaway Cup Stack on Counter */}
              <ModelClone
                source={models.vase}
                position={[-0.36, 1.045, -7.76]}
                scale={0.58}
              />
              <group position={[-0.64, 1.045, -7.76]}>
                <mesh position={[0, 0.12, 0]}>
                  <cylinderGeometry args={[0.055, 0.045, 0.24, 14]} />
                  <meshStandardMaterial color="#fff8ec" roughness={0.42} />
                </mesh>
                <mesh position={[0, 0.12, 0]}>
                  <cylinderGeometry args={[0.058, 0.052, 0.08, 14]} />
                  <meshStandardMaterial color="#a96e3c" roughness={0.82} />
                </mesh>
              </group>
            </ProceduralFeature>
          </group>
        </>
      </CafeRenderStage>

      <CafeRenderStage id="pastry-case" stage={8}>
        <>
          <group>
            <ProceduralFeature layout={layout} code="CAFE-PASTRY">
              {/* Glass Bakery Display Case (complete 360-degree brass-framed cabinet + porcelain trays) */}
              <group position={[0.68, 1.045, -7.95]}>
                <mesh position={[0, 0.015, 0]} receiveShadow>
                  <boxGeometry args={[1.24, 0.03, 0.72]} />
                  <meshStandardMaterial
                    map={pbr.walnut.map}
                    color="#6e482b"
                    roughness={0.5}
                  />
                </mesh>
                {/* White porcelain display trays under croissants & cake */}
                <mesh position={[0, 0.034, 0.14]} receiveShadow>
                  <boxGeometry args={[1.04, 0.012, 0.26]} />
                  <meshStandardMaterial color="#fbf6ee" roughness={0.22} />
                </mesh>
                <mesh position={[0, 0.034, -0.15]} receiveShadow>
                  <cylinderGeometry args={[0.2, 0.18, 0.016, 20]} />
                  <meshStandardMaterial color="#fbf6ee" roughness={0.22} />
                </mesh>
                {/* Real flaky Poly Haven croissants (front porcelain tray) */}
                {[-0.34, 0.0, 0.34].map((x, idx) => (
                  <ModelClone
                    key={x}
                    source={models.croissant}
                    position={[x, 0.04, 0.14]}
                    rotation={[0, 0.25 * (idx - 1), 0]}
                    scale={1.18}
                  />
                ))}
                {/* Real Poly Haven Strawberry Chocolate Cake centerpiece (back cake stand) */}
                <ModelClone
                  source={models.cake}
                  position={[0, 0.042, -0.15]}
                  rotation={[0, 0.35, 0]}
                  scale={1.0}
                />
                {/* Small bakery price cards inside case */}
                {[-0.42, 0.34].map((px) => (
                  <mesh
                    key={px}
                    position={[px, 0.06, 0.29]}
                    rotation={[-0.25, 0, 0]}
                  >
                    <boxGeometry args={[0.14, 0.06, 0.008]} />
                    <meshStandardMaterial color="#1e3932" roughness={0.5} />
                  </mesh>
                ))}
                {/* Full 4 vertical brass pillars + 4 top perimeter brass frame rails */}
                {[
                  [-0.6, -0.34],
                  [0.6, -0.34],
                  [-0.6, 0.34],
                  [0.6, 0.34],
                ].map(([x, z], i) => (
                  <mesh key={i} position={[x, 0.22, z]}>
                    <boxGeometry args={[0.024, 0.42, 0.024]} />
                    <meshStandardMaterial
                      color="#d8aa60"
                      metalness={0.84}
                      roughness={0.22}
                    />
                  </mesh>
                ))}
                {[-0.34, 0.34].map((z) => (
                  <mesh key={z} position={[0, 0.43, z]}>
                    <boxGeometry args={[1.224, 0.022, 0.022]} />
                    <meshStandardMaterial
                      color="#d8aa60"
                      metalness={0.84}
                      roughness={0.22}
                    />
                  </mesh>
                ))}
                {[-0.6, 0.6].map((x) => (
                  <mesh key={x} position={[x, 0.43, 0]}>
                    <boxGeometry args={[0.022, 0.022, 0.7]} />
                    <meshStandardMaterial
                      color="#d8aa60"
                      metalness={0.84}
                      roughness={0.22}
                    />
                  </mesh>
                ))}
                <mesh position={[0, 0.415, 0]}>
                  <boxGeometry args={[1.16, 0.016, 0.03]} />
                  <meshStandardMaterial
                    color="#fff0cc"
                    emissive="#ffca75"
                    emissiveIntensity={1.6}
                  />
                </mesh>
                {/* Rear sliding door finger pulls on barista side (-Z) */}
                {[-0.18, 0.18].map((hx) => (
                  <mesh key={hx} position={[hx, 0.22, -0.35]}>
                    <boxGeometry args={[0.016, 0.09, 0.018]} />
                    <meshStandardMaterial
                      color="#d8aa60"
                      metalness={0.85}
                      roughness={0.22}
                    />
                  </mesh>
                ))}
                {/* Front, Back, Top & Side glass panes */}
                {[0.345, -0.345].map((z) => (
                  <mesh
                    key={z}
                    position={[0, 0.22, z]}
                    rotation={[0, z < 0 ? Math.PI : 0, 0]}
                  >
                    <planeGeometry args={[1.18, 0.39]} />
                    <meshStandardMaterial
                      color="#eef7ff"
                      transparent
                      opacity={0.14}
                      depthWrite={false}
                      roughness={0.08}
                      metalness={0.2}
                    />
                  </mesh>
                ))}
                <mesh position={[0, 0.432, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[1.2, 0.68]} />
                  <meshStandardMaterial
                    color="#eef7ff"
                    transparent
                    opacity={0.16}
                    depthWrite={false}
                    roughness={0.08}
                    metalness={0.2}
                  />
                </mesh>
                {[-0.605, 0.605].map((x) => (
                  <mesh
                    key={x}
                    position={[x, 0.22, 0]}
                    rotation={[0, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
                  >
                    <planeGeometry args={[0.68, 0.39]} />
                    <meshStandardMaterial
                      color="#eef7ff"
                      transparent
                      opacity={0.14}
                      depthWrite={false}
                      roughness={0.08}
                      metalness={0.2}
                    />
                  </mesh>
                ))}
              </group>
            </ProceduralFeature>
          </group>
        </>
      </CafeRenderStage>

      <CafeRenderStage id="point-of-sale" stage={9}>
        <>
          <group>
            <ProceduralFeature layout={layout} code="CAFE-POS">
              {/* Dual-screen POS station: staff screen (-Z) and customer terminal (+Z) */}
              <group position={[1.72, 1.045, -7.98]}>
                {/* Compact brushed-aluminum POS base & angled neck */}
                <mesh position={[0, 0.015, 0]}>
                  <boxGeometry args={[0.26, 0.025, 0.22]} />
                  <meshStandardMaterial
                    color="#c8cfd4"
                    metalness={0.78}
                    roughness={0.26}
                  />
                </mesh>
                <mesh position={[0, 0.14, 0.02]} rotation={[0.18, 0, 0]}>
                  <boxGeometry args={[0.075, 0.26, 0.04]} />
                  <meshStandardMaterial
                    color="#bfc7cd"
                    metalness={0.78}
                    roughness={0.26}
                  />
                </mesh>
                {/* Tilted sleek tablet POS display facing BARISTA (-Z) */}
                <group position={[0, 0.3, -0.02]} rotation={[0.26, Math.PI, 0]}>
                  <mesh>
                    <boxGeometry args={[0.48, 0.32, 0.028]} />
                    <meshStandardMaterial
                      color="#1c2224"
                      metalness={0.55}
                      roughness={0.3}
                    />
                  </mesh>
                  <mesh position={[0, 0, 0.016]}>
                    <planeGeometry args={[0.44, 0.28]} />
                    <meshBasicMaterial map={signs.pos} />
                  </mesh>
                  {/* Polished brushed-aluminum back emblem facing customer */}
                  <mesh position={[0, 0, -0.016]} rotation={[0, Math.PI, 0]}>
                    <planeGeometry args={[0.44, 0.28]} />
                    <meshStandardMaterial
                      map={signs.steelMap}
                      color="#d4dade"
                      metalness={0.75}
                      roughness={0.28}
                    />
                  </mesh>
                </group>
                {/* Customer-facing (+Z) compact contactless Tap-to-Pay card reader */}
                <group position={[-0.08, 0.06, 0.24]} rotation={[-0.55, 0, 0]}>
                  <mesh>
                    <boxGeometry args={[0.15, 0.03, 0.19]} />
                    <meshStandardMaterial color="#f6f3ed" roughness={0.28} />
                  </mesh>
                  <mesh
                    position={[0, 0.017, -0.01]}
                    rotation={[-Math.PI / 2, 0, 0]}
                  >
                    <planeGeometry args={[0.11, 0.11]} />
                    <meshStandardMaterial
                      color="#173830"
                      emissive="#256b54"
                      emissiveIntensity={0.65}
                    />
                  </mesh>
                </group>
                {/* Thermal receipt printer with paper slip + clear Tip Jar */}
                <group position={[0.28, 0, 0.06]}>
                  <mesh position={[0, 0.065, 0]}>
                    <boxGeometry args={[0.14, 0.13, 0.16]} />
                    <meshStandardMaterial color="#23282a" roughness={0.45} />
                  </mesh>
                  <mesh position={[0, 0.15, 0.02]} rotation={[0.22, 0, 0]}>
                    <planeGeometry args={[0.075, 0.08]} />
                    <meshStandardMaterial color="#faf7f0" roughness={0.8} />
                  </mesh>
                </group>
                <group position={[0.22, 0, 0.28]}>
                  <mesh position={[0, 0.075, 0]}>
                    <cylinderGeometry args={[0.062, 0.056, 0.15, 14]} />
                    <meshStandardMaterial
                      color="#eef6f8"
                      transparent
                      opacity={0.34}
                      depthWrite={false}
                      roughness={0.12}
                    />
                  </mesh>
                  <mesh position={[0, 0.04, 0]}>
                    <cylinderGeometry args={[0.048, 0.045, 0.06, 10]} />
                    <meshStandardMaterial color="#588a5d" roughness={0.85} />
                  </mesh>
                </group>
              </group>
            </ProceduralFeature>
          </group>
        </>
      </CafeRenderStage>

      <CafeRenderStage id="back-bar" stage={10}>
        <>
          {/* BACK BAR WALL: Sign, Oak Slats, Recessed Shelves, Specialty Menu */}
          <group>
            {/* JUNIPER COFFEE Reserve architectural header + circular emblem */}
            <mesh position={[-0.25, 2.76, -11.88]} castShadow>
              <boxGeometry args={[5.35, 0.88, 0.12]} />
              <meshStandardMaterial color="#1e3932" roughness={0.55} />
            </mesh>
            <mesh position={[-0.25, 2.76, -11.815]}>
              <planeGeometry args={[5.22, 0.8]} />
              <meshBasicMaterial map={signs.header} />
            </mesh>
            <mesh position={[-0.25, 2.29, -11.84]}>
              <boxGeometry args={[5.3, 0.04, 0.05]} />
              <meshStandardMaterial
                color="#ffe2a8"
                emissive="#ffbd59"
                emissiveIntensity={1.7}
              />
            </mesh>
            {/* Illuminated circular medallion on the left brick feature wall */}
            <group position={[-4.55, 3.15, -11.86]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.42, 0.42, 0.05, 32]} />
                <meshStandardMaterial
                  color="#d8aa60"
                  metalness={0.82}
                  roughness={0.22}
                />
              </mesh>
              <mesh position={[0, 0, 0.03]}>
                <circleGeometry args={[0.39, 32]} />
                <meshBasicMaterial map={signs.medallion} transparent />
              </mesh>
            </group>

            {/* Walnut vertical slats framing Leo */}
            <mesh position={[0, 1.56, -11.9]}>
              <boxGeometry args={[2.7, 1.38, 0.05]} />
              <meshStandardMaterial color="#162d26" roughness={0.85} />
            </mesh>
            {SLAT_OFFSETS.map((x) => (
              <mesh key={x} position={[x, 1.56, -11.85]} receiveShadow>
                <boxGeometry args={[0.09, 1.34, 0.06]} />
                <meshStandardMaterial
                  map={pbr.walnut.map}
                  normalMap={pbr.walnut.normalMap}
                  roughnessMap={pbr.walnut.roughnessMap}
                  color="#a47147"
                  roughness={0.55}
                />
              </mesh>
            ))}

            {/* Specialty Espresso Bar Menu on right back wall */}
            <group position={[3.95, 2.15, -11.84]}>
              <mesh castShadow>
                <boxGeometry args={[2.42, 1.14, 0.07]} />
                <meshStandardMaterial
                  map={pbr.walnut.map}
                  color="#3c2618"
                  roughness={0.55}
                />
              </mesh>
              <mesh position={[0, 0, 0.042]}>
                <planeGeometry args={[2.28, 1.02]} />
                <meshBasicMaterial map={signs.menu} />
              </mesh>
            </group>

            {/* Recessed Walnut Coffee Shelves on left back wall with REAL Props */}
            <mesh position={[-3.75, 1.85, -11.9]}>
              <boxGeometry args={[2.55, 1.48, 0.04]} />
              <meshStandardMaterial color="#1f1814" roughness={0.85} />
            </mesh>
            <group position={[-3.75, 0, -11.72]}>
              {[1.42, 2.02].map((y) => (
                <group key={y}>
                  <mesh position={[0, y, 0]} castShadow receiveShadow>
                    <boxGeometry args={[2.45, 0.065, 0.34]} />
                    <meshStandardMaterial
                      map={pbr.walnut.map}
                      normalMap={pbr.walnut.normalMap}
                      roughnessMap={pbr.walnut.roughnessMap}
                      color="#9e6c42"
                      roughness={0.52}
                    />
                  </mesh>
                  <mesh position={[0, y - 0.04, -0.06]}>
                    <boxGeometry args={[2.3, 0.018, 0.03]} />
                    <meshStandardMaterial
                      color="#ffe7b5"
                      emissive="#ffbf63"
                      emissiveIntensity={1.35}
                    />
                  </mesh>
                </group>
              ))}
              {/* Upper shelf: retail coffee bags and green/brass tumblers */}
              {[
                [-0.95, "#006241", 0.29],
                [-0.68, "#1e3932", 0.31],
                [-0.41, "#9a5032", 0.28],
              ].map(([x, color, h]) => (
                <group
                  key={String(x)}
                  position={[Number(x), 2.05 + Number(h) / 2, 0]}
                >
                  <mesh castShadow>
                    <boxGeometry args={[0.17, Number(h), 0.13]} />
                    <meshStandardMaterial
                      color={String(color)}
                      roughness={0.72}
                    />
                  </mesh>
                  <mesh position={[0, 0.02, 0.068]}>
                    <planeGeometry args={[0.11, 0.11]} />
                    <meshStandardMaterial color="#e8cfa0" roughness={0.5} />
                  </mesh>
                </group>
              ))}
              {/* Retail Matte-Green & Brushed-Brass Reusable Coffee Tumblers */}
              {[
                [-0.08, "#006241", 0.25],
                [0.14, "#d4a65a", 0.23],
                [0.36, "#1e3932", 0.25],
                [0.58, "#f3eadb", 0.23],
              ].map(([x, color, h]) => (
                <mesh
                  key={String(x)}
                  position={[Number(x), 2.05 + Number(h) / 2, 0.02]}
                  castShadow
                >
                  <cylinderGeometry args={[0.044, 0.036, Number(h), 14]} />
                  <meshStandardMaterial
                    color={String(color)}
                    metalness={color === "#d4a65a" ? 0.78 : 0.25}
                    roughness={0.28}
                  />
                </mesh>
              ))}
              <ModelClone
                source={models.plant}
                position={[0.92, 2.05, 0.02]}
                scale={1.1}
              />
              {/* Lower shelf: REAL Teapot, REAL Cup on Saucer, REAL Ceramic Vase, REAL Metal Jug */}
              <ModelClone
                source={models.teapot}
                position={[-0.78, 1.45, 0.02]}
                scale={1.05}
              />
              <ModelClone
                source={models.cupOnSaucer}
                position={[-0.36, 1.45, 0.02]}
                scale={1.1}
              />
              <ModelClone
                source={models.vase}
                position={[0.16, 1.45, 0.0]}
                scale={0.82}
              />
              <ModelClone
                source={models.jug}
                position={[0.74, 1.45, 0.02]}
                scale={0.92}
              />
            </group>
          </group>
        </>
      </CafeRenderStage>

      <CafeRenderStage id="seating-and-patrons" stage={11}>
        <>
          {/* Café seating mix: lounge corner, wingback chairs and dining/work tables */}
          {layout &&
          (layout.zones.length > 0 || layout.instances.length > 0) ? (
            <CafeFurniture
              layout={layout}
              models={models}
              shadowMap={signs.shadowMap}
            />
          ) : (
            TABLE_COORDS.map(([tx, tz], idx) => {
              // Front-left corner (idx === 0): mid-century leather lounge group
              if (idx === 0) {
                return (
                  <group key={`${tx},${tz}`}>
                    <ContactShadow
                      map={signs.shadowMap}
                      x={tx}
                      y={0.008}
                      z={tz}
                      w={1.4}
                      d={1.4}
                    />
                    <ModelClone
                      source={models.roundTable}
                      position={[tx, 0, tz]}
                      scale={[0.68, 0.96, 0.68]}
                      castShadow
                    />
                    <ModelClone
                      source={models.loungeChair}
                      position={[tx - 0.55, 0, tz - 0.84]}
                      rotation={[0, 0.32, 0]}
                      scale={0.72}
                      castShadow
                    />
                    <ModelClone
                      source={models.loungeChair}
                      position={[tx + 0.55, 0, tz - 0.84]}
                      rotation={[0, -0.32, 0]}
                      scale={0.72}
                      castShadow
                    />
                    <ModelClone
                      source={models.plant}
                      position={[tx - 0.08, 0.472, tz - 0.06]}
                      scale={0.78}
                    />
                    <ModelClone
                      source={models.cupOnSaucer}
                      position={[tx + 0.18, 0.472, tz + 0.12]}
                      scale={1.1}
                    />
                  </group>
                );
              }

              // Rear-right corner (idx === 5): wingback armchairs
              const isWingbackZone = idx === 5;
              return (
                <group key={`${tx},${tz}`}>
                  <ContactShadow
                    map={signs.shadowMap}
                    x={tx}
                    y={0.008}
                    z={tz}
                    w={1.75}
                    d={1.15}
                  />
                  <ModelClone
                    source={models.table}
                    position={[tx, 0, tz]}
                    scale={[1.35, 1.0, 1.24]}
                    castShadow
                  />
                  {[-0.48, 0.48].map((dx) =>
                    isWingbackZone ? (
                      <ModelClone
                        key={dx}
                        source={models.armChair}
                        position={[tx + dx, 0, tz - 0.84]}
                        scale={0.84}
                      />
                    ) : (
                      <ModelClone
                        key={dx}
                        source={models.chair}
                        position={[tx + dx, 0, tz - 0.8]}
                        scale={0.86}
                      />
                    ),
                  )}
                  <ModelClone
                    source={idx % 2 === 0 ? models.plant : models.vase}
                    position={[tx, 0.801, tz]}
                    scale={idx % 2 === 0 ? 0.82 : 0.48}
                  />
                  {(idx === 2 || idx === 3 || idx === 4) && (
                    <ModelClone
                      source={models.cupOnSaucer}
                      position={[
                        tx + (idx % 2 === 0 ? 0.36 : -0.36),
                        0.801,
                        tz + 0.14,
                      ]}
                      rotation={[0, idx * 0.9, 0]}
                      scale={1.12}
                    />
                  )}
                </group>
              );
            })
          )}

          {/* Autonomous live customer + Maya server + barista brew/serve + player held cup */}
          <CafeActors
            croissant={models.croissant}
            cake={models.cake}
            npcs={npcs}
            catalog={catalog}
          />

          {/* Seated Cafe Patrons with Laptop & Book */}
          {patrons.map(({ cfg, npc, person }) => (
            <group key={cfg.id}>
              <Resident p={person} modelKey={npc.modelKey} />
              {cfg.laptop ? (
                <group position={[cfg.tableX, 0.805, cfg.tableZ]}>
                  <mesh position={[0, 0.01, 0]} castShadow>
                    <boxGeometry args={[0.36, 0.02, 0.24]} />
                    <meshStandardMaterial
                      color="#c9ced4"
                      metalness={0.78}
                      roughness={0.25}
                    />
                  </mesh>
                  <mesh
                    position={[0, 0.12, 0.11]}
                    rotation={[-0.25, 0, 0]}
                    castShadow
                  >
                    <boxGeometry args={[0.36, 0.22, 0.015]} />
                    <meshStandardMaterial
                      color="#b8bec6"
                      metalness={0.78}
                      roughness={0.25}
                    />
                  </mesh>
                  <mesh
                    position={[0, 0.12, 0.098]}
                    rotation={[Math.PI + 0.25, 0, 0]}
                  >
                    <planeGeometry args={[0.32, 0.18]} />
                    <meshBasicMaterial color="#d8f0ff" />
                  </mesh>
                </group>
              ) : (
                <group
                  position={[cfg.tableX, 0.805, cfg.tableZ]}
                  rotation={[0, 0.22, 0]}
                >
                  <mesh position={[0, 0.015, 0]} castShadow>
                    <boxGeometry args={[0.28, 0.03, 0.2]} />
                    <meshStandardMaterial color="#8f3f32" roughness={0.75} />
                  </mesh>
                  <mesh position={[0, 0.032, 0]}>
                    <boxGeometry args={[0.25, 0.012, 0.18]} />
                    <meshStandardMaterial color="#f7eedd" roughness={0.9} />
                  </mesh>
                </group>
              )}
            </group>
          ))}
        </>
      </CafeRenderStage>

      <CafeRenderStage id="finishing-details" stage={12}>
        <>
          {/* Lounge sofa, area rug and brass floor lamp */}
          <group position={[-5.42, 0, -3.85]}>
            <mesh
              position={[0.42, 0.006, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              receiveShadow
            >
              <planeGeometry args={[1.65, 2.35]} />
              <meshStandardMaterial color="#1e3932" roughness={0.95} />
            </mesh>
            <mesh
              position={[0.42, 0.008, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              receiveShadow
            >
              <planeGeometry args={[1.42, 2.12]} />
              <meshStandardMaterial color="#d8c39e" roughness={0.95} />
            </mesh>
            <ContactShadow
              map={signs.shadowMap}
              x={0.05}
              y={0.01}
              z={0}
              w={1.25}
              d={1.95}
            />
            <ModelClone
              source={models.sofa}
              position={[0.02, 0, 0]}
              rotation={[0, Math.PI / 2, 0]}
              scale={[0.88, 1.05, 0.94]}
              castShadow
            />
            {/* Walnut and brass lounge coffee table in front of the sofa */}
            <group position={[0.77, 0, 0]}>
              <ContactShadow
                map={signs.shadowMap}
                x={0}
                y={0.011}
                z={0}
                w={0.68}
                d={0.98}
              />
              <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.48, 0.044, 0.82]} />
                <meshStandardMaterial
                  map={pbr.walnut.map}
                  normalMap={pbr.walnut.normalMap}
                  roughnessMap={pbr.walnut.roughnessMap}
                  color="#9a6840"
                  roughness={0.48}
                />
              </mesh>
              {[
                [-0.18, -0.34],
                [0.18, -0.34],
                [-0.18, 0.34],
                [0.18, 0.34],
              ].map(([lx, lz], i) => (
                <mesh key={i} position={[lx, 0.22, lz]}>
                  <cylinderGeometry args={[0.016, 0.014, 0.44, 8]} />
                  <meshStandardMaterial
                    color="#c89a4e"
                    metalness={0.8}
                    roughness={0.25}
                  />
                </mesh>
              ))}
            </group>
            <group position={[-0.12, 0, 0.96]}>
              <mesh position={[0, 0.03, 0]}>
                <cylinderGeometry args={[0.14, 0.16, 0.06, 12]} />
                <meshStandardMaterial color="#36281e" roughness={0.45} />
              </mesh>
              <mesh position={[0, 0.78, 0]}>
                <cylinderGeometry args={[0.022, 0.022, 1.5, 10]} />
                <meshStandardMaterial
                  color="#d4a459"
                  metalness={0.82}
                  roughness={0.22}
                />
              </mesh>
              <mesh position={[0, 1.54, 0]}>
                <cylinderGeometry args={[0.14, 0.22, 0.28, 14]} />
                <meshStandardMaterial
                  color="#fff2d2"
                  emissive="#ffca75"
                  emissiveIntensity={1.25}
                />
              </mesh>
            </group>
          </group>

          {/* CONDIMENT STATION + TRASH BIN (Right Pier) */}
          <group>
            <ContactShadow
              map={signs.shadowMap}
              x={5.45}
              y={0.008}
              z={-3.65}
              w={1.15}
              d={2.1}
            />
            <group position={[5.48, 0, -3.85]}>
              <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.72, 0.92, 1.24]} />
                <meshStandardMaterial color="#1d443a" roughness={0.72} />
              </mesh>
              <mesh position={[0, 0.94, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.78, 0.06, 1.3]} />
                <meshStandardMaterial
                  map={pbr.walnut.map}
                  normalMap={pbr.walnut.normalMap}
                  roughnessMap={pbr.walnut.roughnessMap}
                  color="#a47147"
                  roughness={0.48}
                />
              </mesh>
              <mesh position={[-0.08, 1.08, -0.42]} castShadow>
                <boxGeometry args={[0.16, 0.22, 0.14]} />
                <meshStandardMaterial
                  color="#ced5db"
                  metalness={0.82}
                  roughness={0.2}
                />
              </mesh>
              <mesh position={[-0.08, 1.07, -0.14]} castShadow>
                <cylinderGeometry args={[0.06, 0.06, 0.2, 12]} />
                <meshStandardMaterial color="#f5ebd8" roughness={0.26} />
              </mesh>
              {[-0.02, 0, 0.02].map((o, i) => (
                <mesh
                  key={i}
                  position={[-0.08 + o, 1.21, -0.14 + o * 0.5]}
                  rotation={[0, 0, o * 4]}
                >
                  <cylinderGeometry args={[0.006, 0.006, 0.16, 6]} />
                  <meshStandardMaterial color="#2d6e56" />
                </mesh>
              ))}
              <mesh position={[-0.08, 1.08, 0.14]} castShadow>
                <cylinderGeometry args={[0.065, 0.065, 0.22, 12]} />
                <meshStandardMaterial color="#1f2524" roughness={0.45} />
              </mesh>
              <mesh position={[-0.1, 1.03, 0.38]} castShadow>
                <boxGeometry args={[0.18, 0.12, 0.24]} />
                <meshStandardMaterial color="#6e472b" roughness={0.62} />
              </mesh>
              {/* Real Metal Milk Carafe on Condiment Station */}
              <ModelClone
                source={models.jug}
                position={[0.14, 0.97, 0.34]}
                scale={0.82}
              />
              <mesh
                position={[0.34, 1.46, 0.06]}
                rotation={[0, -Math.PI / 2, 0]}
              >
                <planeGeometry args={[0.66, 0.26]} />
                <meshBasicMaterial map={signs.condiments} />
              </mesh>
            </group>

            <group position={[5.48, 0, -3.05]}>
              <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.52, 0.72, 0.44]} />
                <meshStandardMaterial
                  color="#2c3331"
                  roughness={0.5}
                  metalness={0.25}
                />
              </mesh>
              <mesh position={[0, 0.73, 0]}>
                <boxGeometry args={[0.54, 0.04, 0.46]} />
                <meshStandardMaterial
                  color="#1b201f"
                  roughness={0.4}
                  metalness={0.3}
                />
              </mesh>
              <mesh position={[-0.27, 0.52, 0]} rotation={[0, -Math.PI / 2, 0]}>
                <planeGeometry args={[0.38, 0.16]} />
                <meshBasicMaterial map={signs.trash} />
              </mesh>
            </group>
          </group>

          {/* Large Real Back-Corner Potted Plants */}
          {[
            [-5.2, -11.2],
            [5.2, -11.2],
          ].map(([px, pz], i) => (
            <ModelClone
              key={`${px},${pz}`}
              source={models.plant}
              position={[px, 0, pz]}
              rotation={[0, i * 1.4, 0]}
              scale={3.1}
            />
          ))}

          {/* Framed Coffee Botanical Art Between Windows */}
          {[-4, -8].map((z, idx) => (
            <group key={z}>
              {[-5.88, 5.88].map((x) => (
                <group
                  key={x}
                  position={[x, 2.1, z]}
                  rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
                >
                  <mesh castShadow>
                    <boxGeometry args={[0.72, 0.92, 0.04]} />
                    <meshStandardMaterial
                      map={pbr.walnut.map}
                      color="#3c2618"
                      roughness={0.52}
                    />
                  </mesh>
                  <mesh position={[0, 0, 0.026]}>
                    <planeGeometry args={[0.62, 0.82]} />
                    <meshBasicMaterial
                      map={
                        (idx + (x > 0 ? 1 : 0)) % 2 === 0
                          ? signs.art0
                          : signs.art1
                      }
                    />
                  </mesh>
                </group>
              ))}
            </group>
          ))}

          {/* Woven Boutique Floor Runner */}
          <mesh
            position={[0, 0.009, -4.3]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[2.15, 5.1]} />
            <meshStandardMaterial map={signs.rugMap} roughness={0.94} />
          </mesh>

          {/* Welcome A-frame Chalkboard */}
          <ContactShadow
            map={signs.shadowMap}
            x={-2.15}
            y={0.008}
            z={-6.18}
            w={0.95}
            d={0.75}
          />
          <group position={[-2.15, 0, -6.15]} rotation={[0, 0.45, 0]}>
            <mesh position={[0, 0.48, 0]} rotation={[-0.14, 0, 0]} castShadow>
              <boxGeometry args={[0.64, 0.94, 0.05]} />
              <meshStandardMaterial
                map={pbr.walnut.map}
                color="#5c3a22"
                roughness={0.58}
              />
            </mesh>
            <mesh position={[0, 0.5, 0.032]} rotation={[-0.14, 0, 0]}>
              <planeGeometry args={[0.56, 0.74]} />
              <meshBasicMaterial map={signs.chalkboard} />
            </mesh>
            <mesh
              position={[0, 0.48, -0.22]}
              rotation={[0.14, 0, 0]}
              castShadow
            >
              <boxGeometry args={[0.64, 0.94, 0.04]} />
              <meshStandardMaterial
                map={pbr.walnut.map}
                color="#5c3a22"
                roughness={0.58}
              />
            </mesh>
          </group>

          {/* American English Environmental Signage */}
          <mesh position={[1.72, 2.38, -7.85]}>
            <boxGeometry args={[0.98, 0.36, 0.04]} />
            <meshStandardMaterial color="#2a1d14" roughness={0.55} />
          </mesh>
          <mesh position={[1.72, 2.38, -7.825]}>
            <planeGeometry args={[0.92, 0.32]} />
            <meshBasicMaterial map={signs.orderHere} />
          </mesh>
          <mesh position={[1.76, 0.012, -6.55]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.1, 0.34]} />
            <meshBasicMaterial map={signs.waitHere} />
          </mesh>
          <mesh position={[5.825, 2.74, -8.0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[0.66, 0.26]} />
            <meshBasicMaterial map={signs.restroom} />
          </mesh>
          <mesh position={[-5.825, 2.74, -8.0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[0.66, 0.26]} />
            <meshBasicMaterial map={signs.employees} />
          </mesh>
          <CafeObjectHighlights />
          <CafePointHand />
        </>
      </CafeRenderStage>

      <CafeRenderStage id="cafe-hdri" stage={13}>
        <Suspense fallback={null}>
          <CafeHdriEnvironment
            intensity={isNight ? 0.55 : 0.92}
            rootRef={cafeRootRef}
          />
        </Suspense>
      </CafeRenderStage>
    </group>
  );
}

export function CafeInterior({
  time,
  npcs,
  layout,
  catalog,
  onReady,
}: {
  time: string;
  npcs: NpcDto[];
  layout: InteriorLayout | null;
  catalog: CafeCatalogData | null;
  onReady?: () => void;
}) {
  return (
    <>
      <Suspense fallback={null}>
        <CafeHdriPrewarm />
      </Suspense>
      <Suspense fallback={null}>
        <RealCafeContent
          time={time}
          npcs={npcs}
          layout={layout}
          catalog={catalog}
          onReady={onReady}
        />
      </Suspense>
    </>
  );
}
