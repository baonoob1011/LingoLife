import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useEffect,
} from "react";
import { Canvas, useLoader } from "@react-three/fiber";
import { ACESFilmicToneMapping, type Group } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { create } from "zustand";
import { Marquee } from "./engine/cinema/Decor";
import { County, Sky, daylight as times } from "./engine/County";
import { Portals, Interior, usePortal } from "./engine/Portals";
import {
  OptionalAssetBoundary,
  RequiredSceneBoundary,
} from "./engine/SceneErrorBoundary";
import {
  registerStaticWorldObject,
  unregisterStaticWorldObject,
} from "./engine/spatial/VisibilityRegistry";
import { WorldCullingController } from "./engine/spatial/WorldCullingController";
import { WorldStreamingManager } from "./engine/streaming/WorldStreamingManager";
import {
  useProgressiveMount,
  useStreamedGltf,
} from "./engine/streaming/useStreamedGltf";
import { getStreamingConfig } from "./engine/streaming/StreamingConfig";
import { distanceSqPointToAabbXZ } from "./engine/spatial/WorldSpatialIndex";
import { isCafeLofiEnabled, setCafeLofiEnabled } from "./engine/lofi";
import {
  eatTableFood,
  sipPlayerDrink,
  sipTableDrink,
  useCafeSim,
} from "./engine/cafeSimulation";
import {
  CafeVocabularyHoverPreview,
  Guide,
  ObjectVocabCard,
  Practice,
} from "./features/city";
import { current } from "./engine/city";
import {
  inChurchPrecinct,
  inEuropeanPark,
  inSouthExtension,
} from "./engine/southExtension";
const DebugPaths = lazy(() =>
  import("./engine/DebugPaths").then((m) => ({ default: m.DebugPaths })),
);
const DevPerfOverlay = lazy(() =>
  import("./features/multiplayer/DevPerfOverlay").then((m) => ({
    default: m.DevPerfOverlay,
  })),
);
import { StreetTalk } from "./StreetTalk";
import { NpcResidents } from "./engine/NpcResidents";
import { chunks, spawn } from "./engine/world";
import { Walk } from "./engine/Walk";
import { Traffic } from "./engine/Vehicles";
import { TaxiPanel, send } from "./features/taxi";
import { GrabBikePanel } from "./features/grabbike";
import { CityScene, Streets, qualityDpr } from "./engine/CityScene";
import { MapCaptureService } from "./engine/map/MapCaptureService";
import { getCapturedMap } from "./engine/map/mapRuntime";
import { CarriedItemLayer } from "./engine/CarriedItemLayer";
import { OutdoorGasDelivery } from "./engine/gas/OutdoorGasDelivery";
import {
  GasExitSummary,
  GasHud,
  GasObjectVocabCard,
  GasPanel,
} from "./features/gas";
import { RemotePlayers } from "./features/multiplayer/RemotePlayers";
import { LocalPlayerSync } from "./features/multiplayer/LocalPlayerSync";
import { localPlayerRuntime } from "./engine/multiplayerRuntime";
import { worldSocket } from "./features/multiplayer/worldSocket";
import { useAuthStore, type WorldEnterDto } from "./features/auth";
import {
  loadInteriorLayout,
  loadSceneNpcs,
  loadSceneNpcsByCode,
} from "./features/world";
import { InteriorModels } from "./engine/interior/InteriorObject";
import {
  loadDeviceGraphicsSettings,
  SettingsModal,
} from "./features/settings/SettingsModal";
import "./style.css";

const StoreScene = lazy(() => import("./engine/store/StoreScene"));
const StorePanel = lazy(() => import("./features/store"));
const PharmacyScene = lazy(() => import("./engine/pharmacy/PharmacyScene"));
const PharmacyPanel = lazy(() => import("./features/pharmacy"));
const GasScene = lazy(() =>
  import("./engine/gas/GasScene").then((m) => ({ default: m.GasScene })),
);
const Theater = lazy(() => import("./engine/cinema/Theater"));
const CinemaUI = lazy(() => import("./features/cinema"));

const useGame = create<{ word: string; setWord: (word: string) => void }>(
  (set) => ({ word: "", setWord: (word) => set({ word }) }),
);

const Model = memo(function Model({
  path,
  x,
  z,
  range,
  quality,
  worldReady,
}: {
  path: string;
  x: number;
  z: number;
  range: number;
  quality: number;
  worldReady: boolean;
}) {
  const asset = chunks.find((c) => c.assetPath === path)!;
  const [min, max] = asset.boundingBox;
  const distance = Math.sqrt(
    distanceSqPointToAabbXZ(x, z, {
      minX: min[0],
      minY: min[1],
      minZ: min[2],
      maxX: max[0],
      maxY: max[1],
      maxZ: max[2],
    }),
  );
  const nearbyRef = useRef(false);
  const limit = worldReady ? range : 3;
  const nearby =
    distance <=
    limit + (nearbyRef.current ? getStreamingConfig(quality).hysteresis : 0);
  useEffect(() => {
    nearbyRef.current = nearby;
  }, [nearby]);
  const gltf = useStreamedGltf(
    path,
    `world-chunk:${path}`,
    11_000 - distance,
    nearby,
  );
  const mounted = useProgressiveMount(
    `world-chunk:${path}`,
    !!gltf,
    11_000 - distance,
    undefined,
    gltf?.scene,
  );
  if (!gltf || !mounted) return null;
  return <LoadedModel path={path} scene={gltf.scene} />;
});

function LoadedModel({ path, scene }: { path: string; scene: Group }) {
  const groupRef = useRef<Group>(null);
  const asset = chunks.find((c) => c.assetPath === path)!;
  useLayoutEffect(() => {
    scene.traverse((child) => {
      child.castShadow = true;
      child.receiveShadow = true;
    });
    const id = `chunk:${path}`;
    if (groupRef.current) {
      registerStaticWorldObject(id, groupRef.current, "building");
    }
    return () => unregisterStaticWorldObject(id);
  }, [path, scene]);
  return (
    <group
      ref={groupRef}
      position-x={asset.position[0]}
      position-z={asset.position[2]}
      scale-x={asset.scale[0]}
    >
      <primitive object={scene} dispose={null} />
    </group>
  );
}

const WORLD_LOAD_TIMEOUT_MS = 25_000;
const WORLD_CELL_STEP = 8;
const quantizeCell = (vx: number, vz: number) =>
  Math.round(vx / WORLD_CELL_STEP) * WORLD_CELL_STEP +
  "," +
  Math.round(vz / WORLD_CELL_STEP) * WORLD_CELL_STEP;
const REQUIRED_WORLD_GLBS = [
  "/assets/3d/city/Streets.glb",
  "/assets/3d/resident.glb",
] as const;

export default function WorldApp({
  worldEnter,
}: {
  worldEnter: WorldEnterDto;
}) {
  const {
    visit,
    outdoorNpcs,
    npcError,
    prompt,
    loading,
    error,
    talking,
    inspectingId,
    seated,
  } = usePortal();
  const cafeNotice = useCafeSim((s) => s.notice);
  const playerOrderPhase = useCafeSim((s) => s.playerOrderPhase);
  const playerDrinkName = useCafeSim((s) => s.playerDrinkName);
  const playerSipsLeft = useCafeSim((s) => s.playerSipsLeft);
  const tableServed = useCafeSim((s) => s.tableServed);
  const tableOrder = useCafeSim((s) => s.tableOrder);
  const tableDrinkSips = useCafeSim((s) => s.tableDrinkSips);
  const tableFoodBites = useCafeSim((s) => s.tableFoodBites);
  const serverPhase = useCafeSim((s) => s.serverPhase);
  const { word, setWord } = useGame();
  const bootstrapSettings = useAuthStore((s) => s.bootstrap?.settings);
  const leaveWorld = useAuthStore((s) => s.leaveWorld);
  const logout = useAuthStore((s) => s.logout);

  const [ready, setReady] = useState(false);
  const [sceneError, setSceneError] = useState<string | null>(null);
  const [attemptKey, setAttemptKey] = useState(0);
  const [hour, setHour] = useState(0);
  const [lofiOn, setLofiOn] = useState(() => isCafeLofiEnabled());
  const [quality, setQuality] = useState(
    () => loadDeviceGraphicsSettings().quality,
  );
  const [renderScale, setRenderScale] = useState(1);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const handleWorldReady = useCallback((isReady: boolean) => {
    setReady(isReady);
    if (isReady) {
      setSceneError(null);
    }
  }, []);

  const handleSceneError = useCallback((message: string) => {
    setReady(false);
    setSceneError(message);
  }, []);

  const handleRetryWorld = useCallback(() => {
    for (const url of REQUIRED_WORLD_GLBS) {
      useLoader.clear(GLTFLoader, url);
    }
    setSceneError(null);
    setReady(false);
    setAttemptKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (ready || sceneError) return;
    const timer = window.setTimeout(() => {
      setSceneError(
        "Maple Street is taking too long to load. Please retry or check your network.",
      );
    }, WORLD_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [ready, sceneError, attemptKey]);

  useEffect(() => {
    const overview = getCapturedMap();
    if (!overview) return;
    const image = new Image();
    image.src = overview.dataUrl;
  }, []);

  useEffect(() => {
    if (bootstrapSettings) {
      localPlayerRuntime.mouseSensitivity = bootstrapSettings.mouseSensitivity;
    }
  }, [bootstrapSettings]);

  const range = [54, 80, 111, 149][quality];
  const light = times[hour];
  const { time, horizon: sky, power } = light;
  const fogArgs = useMemo<[string, number, number]>(
    () => [sky, 31, 228],
    [sky],
  );
  const hemiArgs = useMemo<[string, string, number]>(
    () => [sky, "#ffe3cb", power],
    [sky, power],
  );
  const sunPosition = useMemo(
    () =>
      light.sun.map((v, i) => (i === 1 ? Math.max(0.69, v) * 36 : v * 36)) as [
        number,
        number,
        number,
      ],
    [light],
  );
  const initialX = Number.isFinite(worldEnter.positionX)
    ? worldEnter.positionX
    : spawn[0];
  const initialZ = Number.isFinite(worldEnter.positionZ)
    ? worldEnter.positionZ
    : spawn[2];
  const [cell, setCell] = useState(() => quantizeCell(initialX, initialZ));
  const [x, z] = cell.split(",").map(Number);

  const handlePlayerMove = useCallback((mx: number, mz: number) => {
    const next = quantizeCell(mx, mz);
    setCell((prev) => (prev === next ? prev : next));
  }, []);

  if (!chunks.length) return <p>No map available.</p>;

  const showHud = ready && !sceneError;

  return (
    <>
      {!sceneError && (
        <RequiredSceneBoundary key={attemptKey} onError={handleSceneError}>
          <Canvas
            shadows={quality > 1}
            camera={{
              rotation: [0, worldEnter.rotationY || 0, 0],
              position: [initialX, 1.62, initialZ],
              fov: 70,
              near: 0.08,
              far: 380,
            }}
            gl={{
              antialias: true,
              toneMapping: ACESFilmicToneMapping,
              toneMappingExposure: 1.0,
            }}
            onCreated={({ gl }) => {
              // Skip synchronous gl.getProgramInfoLog() stalls in production builds
              if (!import.meta.env.DEV) {
                gl.debug.checkShaderErrors = false;
              }
            }}
            dpr={qualityDpr[quality] * (visit ? 1 : renderScale)}
            fallback={<p>WebGL required.</p>}
          >
            <color attach="background" args={[sky]} />
            {!visit && (
              <>
                <group userData={{ mapExclude: true }}>
                  <Sky light={light} />
                </group>
                <fog attach="fog" args={fogArgs} />
                <hemisphereLight args={hemiArgs} />
                <directionalLight
                  castShadow
                  shadow-mapSize={[1024, 1024]}
                  shadow-camera-left={-22}
                  shadow-camera-right={22}
                  shadow-camera-top={22}
                  shadow-camera-bottom={-22}
                  shadow-normalBias={0.025}
                  position={sunPosition}
                  intensity={power}
                  color={time === "Night" ? "#aabfff" : "#fff1d5"}
                />
              </>
            )}
            <Portals
              worldReady={ready}
              worldEnter={worldEnter}
              loadInterior={loadInteriorLayout}
              loadNpcs={loadSceneNpcs}
              loadNpcsByCode={loadSceneNpcsByCode}
            />
            <CarriedItemLayer />
            <WorldCullingController quality={quality} />
            <WorldStreamingManager
              quality={quality}
              worldReady={ready}
              spawnX={initialX}
              spawnZ={initialZ}
            />

            {/* Required Maple Street core: ready flips true only once all of these resolve */}
            <RequiredSceneBoundary onError={handleSceneError}>
              <Suspense fallback={null}>
                <Streets />
                <LocalPlayerSync worldEnter={worldEnter} />
                <Walk
                  onReady={handleWorldReady}
                  onWord={setWord}
                  onMove={handlePlayerMove}
                />
              </Suspense>
            </RequiredSceneBoundary>

            {/* Optional & progressive world layers: isolated so no optional asset can block entry */}
            {visit ? (
              <OptionalAssetBoundary label={`interior:${visit.building.id}`}>
                <Suspense fallback={null}>
                  {visit.building.id === "cinema" ? (
                    <Theater />
                  ) : visit.building.id === "market" ? (
                    <StoreScene />
                  ) : visit.building.id === "pharmacy" ? (
                    <PharmacyScene />
                  ) : visit.building.id === "gas-station" ? (
                    <GasScene time={time} />
                  ) : (
                    <Interior visit={visit} time={time} />
                  )}
                  {visit.building.id !== "cafe" && visit.interior && (
                    <InteriorModels layout={visit.interior} />
                  )}
                </Suspense>
              </OptionalAssetBoundary>
            ) : (
              <>
                <OptionalAssetBoundary label="county">
                  <Suspense fallback={null}>
                    <County x={x} z={z} night={time === "Night"} />
                  </Suspense>
                </OptionalAssetBoundary>
                {Math.hypot(x - 34, z + 6) < 40 && (
                  <OptionalAssetBoundary label="cinema-marquee">
                    <Suspense fallback={null}>
                      <Marquee />
                    </Suspense>
                  </OptionalAssetBoundary>
                )}
                <OptionalAssetBoundary label="city-scene">
                  <Suspense fallback={null}>
                    <CityScene
                      onScale={setRenderScale}
                      worldReady={ready}
                      quality={quality}
                      night={time === "Night"}
                      x={x}
                      z={z}
                      range={range}
                    />
                  </Suspense>
                </OptionalAssetBoundary>
                <OptionalAssetBoundary label="outdoor-gas-delivery">
                  <Suspense fallback={null}>
                    <OutdoorGasDelivery playerX={x} playerZ={z} />
                  </Suspense>
                </OptionalAssetBoundary>
                {chunks.map(({ assetPath }) =>
                  assetPath.includes("/interiors/") ? null : (
                    <OptionalAssetBoundary
                      key={assetPath}
                      label={`chunk:${assetPath}`}
                    >
                      <Suspense fallback={null}>
                        <Model
                          path={assetPath}
                          x={x}
                          z={z}
                          range={range}
                          quality={quality}
                          worldReady={ready}
                        />
                      </Suspense>
                    </OptionalAssetBoundary>
                  ),
                )}
                <group userData={{ mapExclude: true }}>
                  {import.meta.env.DEV && (
                    <Suspense fallback={null}>
                      <DebugPaths />
                    </Suspense>
                  )}
                  <OptionalAssetBoundary label="residents">
                    <Suspense fallback={null}>
                      <NpcResidents npcs={outdoorNpcs} />
                    </Suspense>
                  </OptionalAssetBoundary>
                  <OptionalAssetBoundary label="traffic">
                    <Suspense fallback={null}>
                      <Traffic event={send} onMove={handlePlayerMove} />
                    </Suspense>
                  </OptionalAssetBoundary>
                </group>
                <MapCaptureService active={!visit && ready} />
              </>
            )}
            <OptionalAssetBoundary label="remote-players">
              <Suspense fallback={null}>
                <RemotePlayers />
              </Suspense>
            </OptionalAssetBoundary>
          </Canvas>
        </RequiredSceneBoundary>
      )}

      {(!ready || sceneError) && (
        <div
          className="world-loading-overlay"
          role={sceneError ? "alert" : "status"}
          aria-live="polite"
          aria-busy={!sceneError}
        >
          <div className="world-loading-card">
            {sceneError ? (
              <>
                <h2>Unable to load Maple Street</h2>
                <p>{sceneError}</p>
                <div className="world-loading-actions">
                  <button type="button" onClick={handleRetryWorld}>
                    Retry loading
                  </button>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                  >
                    Reload page
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      worldSocket.disconnect(true);
                      leaveWorld();
                    }}
                  >
                    Back to Character
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="world-loading-spinner" aria-hidden="true" />
                <h2>Loading Maple Street…</h2>
                <p>Preparing streets, environment, and your character…</p>
              </>
            )}
          </div>
        </div>
      )}

      {showHud && !visit && (
        <>
          {!prompt && (
            <>
              <StreetTalk />
              <TaxiPanel />
              <GrabBikePanel />
            </>
          )}
          <Guide x={x} z={z} quality={quality} change={setQuality} />
        </>
      )}
      {visit?.building.id === "cinema" && (
        <Suspense fallback={null}>
          <CinemaUI />
        </Suspense>
      )}
      {visit?.building.id === "market" && <StorePanel />}
      {visit?.building.id === "pharmacy" && (
        <Suspense fallback={null}>
          <PharmacyPanel />
        </Suspense>
      )}
      {visit?.building.id === "cafe" &&
        !loading &&
        !talking &&
        !inspectingId &&
        (cafeNotice ||
          playerOrderPhase !== "NONE" ||
          Boolean(seated) ||
          (tableServed && (tableDrinkSips > 0 || tableFoodBites > 0))) && (
          <div className="orderHud" role="status" aria-live="polite">
            <span>
              {cafeNotice ||
                (seated && serverPhase === "APPROACHING_PLAYER"
                  ? "🚶‍♀️ Maya (Server) is walking to your table…"
                  : seated && serverPhase === "DELIVERING_TO_TABLE"
                    ? "🍽️ Maya is bringing your tray to the table…"
                    : seated && tableServed && tableOrder
                      ? `🍽️ ${tableOrder.drinkName || tableOrder.foodName}`
                      : seated
                        ? `🪑 Seated at ${seated.label}`
                        : playerOrderPhase === "BREWING"
                          ? `☕ Leo is making your ${playerDrinkName}…`
                          : playerOrderPhase === "READY_AT_PICKUP"
                            ? `✨ ${playerDrinkName} ready at PICK UP counter`
                            : playerOrderPhase === "HOLDING"
                              ? `☕ ${playerDrinkName} (${playerSipsLeft}/3 sips)`
                              : "♻️ Empty cup · Toss at Trash Bin")}
            </span>
            {seated && (
              <button
                type="button"
                onClick={() =>
                  usePortal.setState({
                    talking: true,
                    talkTarget: "server",
                    greeting: false,
                  })
                }
              >
                🍽️ Order · E
              </button>
            )}
            {seated && tableServed && tableDrinkSips > 0 && (
              <button type="button" onClick={() => sipTableDrink()}>
                ☕ Sip ({tableDrinkSips}) · F
              </button>
            )}
            {seated && tableServed && tableFoodBites > 0 && (
              <button type="button" onClick={() => eatTableFood()}>
                🥐 Eat ({tableFoodBites}) · G
              </button>
            )}
            {!seated && playerOrderPhase === "HOLDING" && (
              <button type="button" onClick={() => sipPlayerDrink()}>
                ☕ Sip · F
              </button>
            )}
          </div>
        )}
      {visit &&
        talking &&
        (visit.building.id === "gas-station" ? (
          <GasPanel />
        ) : (
          <Practice building={visit.building} />
        ))}
      {visit &&
        inspectingId &&
        (visit.building.id === "gas-station" ? (
          <GasObjectVocabCard objectId={inspectingId} />
        ) : (
          <ObjectVocabCard objectId={inspectingId} sceneId={visit.sceneId} />
        ))}
      {visit?.building.id === "cafe" && !talking && !inspectingId && (
        <CafeVocabularyHoverPreview sceneId={visit.sceneId} />
      )}
      <GasHud
        location={
          visit
            ? visit.building.id === "gas-station"
              ? "gas"
              : "other"
            : "city"
        }
      />
      <GasExitSummary />
      <div className={"transition" + (loading ? " active" : "")}>
        {loading ? "Loading…" : ""}
      </div>
      {showHud && (
        <>
          <header>
            <strong>
              {visit?.building.name ??
                current(x, z)?.district ??
                (inChurchPrecinct(x, z)
                  ? "St. Maple Cathedral Grounds"
                  : inEuropeanPark(x, z)
                    ? "Jardin Royal · Swan Lake Park"
                    : inSouthExtension(x, z)
                      ? "South Boulevard · Church District"
                      : "Main Street")}
            </strong>
            <button onClick={() => setHour((hour + 1) % times.length)}>
              {time}
            </button>
            {visit?.building.id === "cafe" && (
              <button
                type="button"
                aria-pressed={lofiOn}
                onClick={() => {
                  const next = !lofiOn;
                  setLofiOn(next);
                  setCafeLofiEnabled(next);
                }}
              >
                {lofiOn ? "🎵 Lo-Fi" : "🔇 Lo-Fi"}
              </button>
            )}
            <button type="button" onClick={() => setSettingsOpen(true)}>
              Settings
            </button>
            <button
              type="button"
              onClick={() => {
                worldSocket.disconnect(true);
                leaveWorld();
              }}
            >
              Character
            </button>
            <button
              type="button"
              onClick={() => {
                worldSocket.disconnect(true);
                void logout();
              }}
            >
              Sign out
            </button>
          </header>
          <output>
            {error ||
              [prompt ? "[E] " + prompt : "", npcError]
                .filter(Boolean)
                .join(" · ") ||
              (!visit && word) ||
              (seated
                ? "[E] Order with Maya      Drag · Look      [Space / Esc] Stand Up"
                : visit?.building.id === "cafe"
                  ? "W A S D · Walk    Drag · Look    [Q] Chỉ tay    [E] Inspect / Talk"
                  : visit?.building.id === "market"
                    ? "Close panels with Esc · Walk to EXIT · Press E to leave"
                    : visit?.building.id === "gas-station"
                      ? "W A S D · Walk    Drag · Look    [E] Inspect / Talk"
                      : "W A S D · Walk    Drag / Double-click · Look    [V] 3rd Person    [F3] Perf")}
          </output>
        </>
      )}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        quality={quality}
        onQualityChange={setQuality}
      />
      {import.meta.env.DEV && (
        <Suspense fallback={null}>
          <DevPerfOverlay />
        </Suspense>
      )}
    </>
  );
}
