import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useEffect,
  type ComponentProps,
} from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { ACESFilmicToneMapping, type Group } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { create } from "zustand";
import { Marquee } from "./engine/cinema/Decor";
import { County } from "./engine/County";
import { DayNightRig } from "./engine/DayNightRig";
import { WorldSnowfall } from "./engine/WorldSnowfall";
import { useDayCycleStore } from "./engine/dayCycle";
import { Portals, Interior, usePortal } from "./engine/Portals";
import {
  OptionalAssetBoundary,
  RequiredSceneBoundary,
} from "./engine/SceneErrorBoundary";
import {
  beginCaptureVisibilityOverride,
  endCaptureVisibilityOverride,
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
import { assetPriorityQueue } from "./engine/streaming/AssetPriorityQueue";
import { frameBudgetScheduler } from "./engine/streaming/FrameBudgetScheduler";
import { gpuWarmupManager } from "./engine/streaming/GPUWarmupManager";
import { distanceSqPointToAabbXZ } from "./engine/spatial/WorldSpatialIndex";
import { isCafeLofiEnabled, setCafeLofiEnabled } from "./engine/lofi";
import {
  servePracticeDrink,
  sipPlayerDrink,
  togglePlayerCupLid,
  useCafeSim,
} from "./engine/cafeSimulation";
import {
  CafeVocabularyHoverPreview,
  Guide,
  ObjectVocabCard,
  Practice,
  StaffConversation,
  loadJuniperCafeCatalog,
} from "./features/city";
import { current } from "./engine/city";
import {
  inChurchPrecinct,
  inEuropeanPark,
  inSouthExtension,
} from "./engine/southExtension";
const CharacterStudio = lazy(() =>
  import("./features/character").then((m) => ({
    default: m.CharacterStudio,
  })),
);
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
import { chunks, quantizeWorldCell, spawn } from "./engine/world";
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
import { CityObjectHighlights } from "./engine/CityObjectHighlights";
import { useAuthStore, type WorldEnterDto } from "./features/auth";
import type { CefrLevel } from "./contracts/npcDialogue";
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
import { ProfileModal } from "./features/profile";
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

const WorldClockControl = memo(function WorldClockControl() {
  const time = useDayCycleStore((s) => s.phaseName);
  const clockText = useDayCycleStore((s) => s.clockText);
  return (
    <span
      className="world-clock"
      aria-label="World time"
      title={`World time ${clockText} · Automatic 5-minute day/night cycle`}
    >
      {time} · {clockText}
    </span>
  );
});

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
    scene.updateMatrixWorld(true);
    scene.traverse((child) => {
      child.castShadow = true;
      child.receiveShadow = true;
      child.matrixAutoUpdate = false;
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
const WARMUP_ASSET_CAP_MS = 6_000;
const WARMUP_HARD_CAP_MS = 8_500;
const WARMUP_MIN_IDLE_FRAMES = 4;

function SuspenseMountSignal({ onMounted }: { onMounted: () => void }) {
  useEffect(() => {
    onMounted();
  }, [onMounted]);
  return null;
}

/**
 * Keeps the full-screen loading overlay up while nearby GLBs, Traffic, County,
 * and initial WebGL shader programs finish loading and compiling behind the
 * curtain so the player enters directly into a smooth world instead of hitting
 * initial walking stutters.
 */
function WorldEntryWarmup({
  active,
  countyMountedRef,
  trafficMountedRef,
  onStatus,
  onComplete,
}: {
  active: boolean;
  countyMountedRef: { current: boolean };
  trafficMountedRef: { current: boolean };
  onStatus: (message: string) => void;
  onComplete: () => void;
}) {
  const { gl, scene, camera } = useThree();
  const stateRef = useRef({
    startedAt: 0,
    quietFrames: 0,
    warmupSweepStep: 0,
    idleFrames: 0,
    done: false,
    lastStatus: "",
  });

  useEffect(() => {
    if (!active) {
      stateRef.current = {
        startedAt: 0,
        quietFrames: 0,
        warmupSweepStep: 0,
        idleFrames: 0,
        done: false,
        lastStatus: "",
      };
    }
  }, [active]);

  useFrame((_, delta) => {
    if (!active || stateRef.current.done) return;
    const s = stateRef.current;
    const now = performance.now();
    if (s.startedAt === 0) {
      s.startedAt = now;
    }
    const elapsed = now - s.startedAt;
    const remainingAssets =
      assetPriorityQueue.pendingCount + assetPriorityQueue.loadingCount;
    const remainingMounts = frameBudgetScheduler.size;
    const remainingWarmups = gpuWarmupManager.pendingJobCount;
    const coreLayersReady =
      countyMountedRef.current && trafficMountedRef.current;

    const setStatus = (msg: string) => {
      if (s.lastStatus !== msg) {
        s.lastStatus = msg;
        onStatus(msg);
      }
    };

    const queuesIdle =
      coreLayersReady &&
      remainingAssets === 0 &&
      remainingMounts === 0 &&
      remainingWarmups === 0 &&
      elapsed >= 450;
    if (s.warmupSweepStep === 0 && elapsed < WARMUP_ASSET_CAP_MS) {
      if (queuesIdle) {
        s.quietFrames += 1;
      } else {
        s.quietFrames = 0;
      }
      if (s.quietFrames < 6) {
        setStatus("Loading nearby buildings, vehicles, and environment…");
        return;
      }
    }

    if (s.warmupSweepStep < 6) {
      setStatus("Warming up 360° graphics and shaders…");
      const savedYaw = camera.rotation.y;
      const savedTarget = gl.getRenderTarget();
      beginCaptureVisibilityOverride();
      try {
        gl.setRenderTarget(null);
        if (s.warmupSweepStep === 0) {
          gl.compile(scene, camera);
        }
        camera.rotation.y = savedYaw + (s.warmupSweepStep * Math.PI) / 3;
        camera.updateMatrixWorld();
        gl.render(scene, camera);
      } catch {
        // Ignore non-fatal warmup errors; regular render will handle them.
      } finally {
        camera.rotation.y = savedYaw;
        camera.updateMatrixWorld();
        gl.setRenderTarget(savedTarget);
        endCaptureVisibilityOverride();
      }
      s.warmupSweepStep += 1;
      return;
    }

    const dtMs = delta * 1000;
    if (dtMs <= 40 || elapsed >= WARMUP_HARD_CAP_MS - 200) {
      s.idleFrames += 1;
    } else {
      s.idleFrames = 0;
    }

    if (
      s.idleFrames >= WARMUP_MIN_IDLE_FRAMES ||
      elapsed >= WARMUP_HARD_CAP_MS
    ) {
      s.done = true;
      onComplete();
    }
  });

  return null;
}
const REQUIRED_WORLD_GLBS = [
  "/assets/3d/city/Streets.glb",
  "/assets/3d/resident.glb",
] as const;

function TimedGasScene() {
  const time = useDayCycleStore((state) => state.phaseName);
  return <GasScene time={time} />;
}

function TimedInterior({
  visit,
}: {
  visit: ComponentProps<typeof Interior>["visit"];
}) {
  const time = useDayCycleStore((state) => state.phaseName);
  return <Interior visit={visit} time={time} />;
}

function TimedCounty(props: Omit<ComponentProps<typeof County>, "night">) {
  const night = useDayCycleStore((state) => state.lightsOn);
  return <County {...props} night={night} />;
}

export default function WorldApp({
  worldEnter,
}: {
  worldEnter: WorldEnterDto;
}) {
  const visit = usePortal((s) => s.visit);
  const outdoorNpcs = usePortal((s) => s.outdoorNpcs);
  const npcError = usePortal((s) => s.npcError);
  const prompt = usePortal((s) => s.prompt);
  const loading = usePortal((s) => s.loading);
  const cafeReady = usePortal((s) => s.cafeReady);
  const error = usePortal((s) => s.error);
  const talking = usePortal((s) => s.talking);
  const talkTarget = usePortal((s) => s.talkTarget);
  const inspectingId = usePortal((s) => s.inspectingId);
  const seated = usePortal((s) => s.seated);
  const cafeNotice = useCafeSim((s) => s.notice);
  const playerOrderPhase = useCafeSim((s) => s.playerOrderPhase);
  const playerDrinkName = useCafeSim((s) => s.playerDrinkName);
  const playerLidOpen = useCafeSim((s) => s.playerLidOpen);
  const playerSipsLeft = useCafeSim((s) => s.playerSipsLeft);
  const pagerNumber = useCafeSim((s) => s.pagerNumber);
  const queuePosition = useCafeSim((s) => s.queuePosition);
  const pagerRinging = useCafeSim((s) => s.pagerRinging);
  const { word, setWord } = useGame();
  const bootstrapSettings = useAuthStore((s) => s.bootstrap?.settings);
  const bootstrapProfile = useAuthStore((s) => s.bootstrap?.profile);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const cafeLocale =
    bootstrapProfile?.preferredLanguage || navigator.language || "en-US";
  const [selectedCefrLevel, setSelectedCefrLevel] = useState<CefrLevel>(
    bootstrapProfile?.englishLevel ?? "A1",
  );
  const leaveWorld = useAuthStore((s) => s.leaveWorld);
  const logout = useAuthStore((s) => s.logout);
  const logoutStatus = useAuthStore((s) => s.logoutStatus);
  const logoutError = useAuthStore((s) => s.logoutError);

  const [ready, setReady] = useState(false);
  const [worldEntered, setWorldEntered] = useState(false);
  const countyMountedRef = useRef(false);
  const trafficMountedRef = useRef(false);
  const [loadingStatus, setLoadingStatus] = useState(
    "Preparing streets, environment, and your character…",
  );
  const [sceneError, setSceneError] = useState<string | null>(null);
  const [attemptKey, setAttemptKey] = useState(0);
  const syncServerWorldTime = useDayCycleStore((s) => s.syncServerWorldTime);
  const [lofiOn, setLofiOn] = useState(() => isCafeLofiEnabled());

  useEffect(() => {
    if (bootstrapProfile?.englishLevel) {
      setSelectedCefrLevel(bootstrapProfile.englishLevel);
    }
  }, [bootstrapProfile?.englishLevel]);

  const handleChangeCefrLevel = useCallback(
    (level: CefrLevel) => {
      setSelectedCefrLevel(level);
      void updateProfile({ englishLevel: level }).catch(() => {
        // Keep local CEFR selection active even if background profile sync fails.
      });
    },
    [updateProfile],
  );
  const [quality, setQuality] = useState(
    () => loadDeviceGraphicsSettings().quality,
  );
  const [renderScale, setRenderScale] = useState(1);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [characterStudioOpen, setCharacterStudioOpen] = useState(false);

  useLayoutEffect(() => {
    if (characterStudioOpen) {
      document.body.classList.remove("world-app-active");
    } else {
      document.body.classList.add("world-app-active");
    }
    return () => {
      document.body.classList.remove("world-app-active");
    };
  }, [characterStudioOpen]);

  // Sync indoor flag immediately so kept-mounted outdoor useFrame loops pause while inside a shop.
  localPlayerRuntime.indoor = Boolean(visit);

  const handleWorldReady = useCallback((isReady: boolean) => {
    setReady(isReady);
    if (isReady) {
      setSceneError(null);
    } else {
      countyMountedRef.current = false;
      trafficMountedRef.current = false;
      setWorldEntered(false);
      setLoadingStatus("Preparing streets, environment, and your character…");
    }
  }, []);

  const handleCountyMounted = useCallback(() => {
    countyMountedRef.current = true;
  }, []);

  const handleTrafficMounted = useCallback(() => {
    trafficMountedRef.current = true;
  }, []);

  const handleWarmupComplete = useCallback(() => {
    setWorldEntered(true);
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
    if (!ready || worldEntered || !visit) return;
    const waitingForCafe = visit.building.id === "cafe" && !cafeReady;
    if (loading || waitingForCafe) {
      setLoadingStatus(`Entering ${visit.building.name}…`);
      const timer = window.setTimeout(() => {
        setWorldEntered(true);
      }, WARMUP_HARD_CAP_MS);
      return () => window.clearTimeout(timer);
    }
    setWorldEntered(true);
  }, [ready, worldEntered, visit, loading, cafeReady]);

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

  useEffect(() => {
    if (
      typeof worldEnter.dayCycleEpochMs === "number" &&
      worldEnter.dayCycleEpochMs > 0
    ) {
      syncServerWorldTime({
        dayCycleEpochMs: worldEnter.dayCycleEpochMs,
        dayCycleDurationSeconds: worldEnter.dayCycleDurationSeconds ?? 300,
        serverTimeMs: worldEnter.serverTimeMs ?? Date.now(),
      });
    }
  }, [
    worldEnter.dayCycleEpochMs,
    worldEnter.dayCycleDurationSeconds,
    worldEnter.serverTimeMs,
    syncServerWorldTime,
  ]);

  const range = [54, 80, 111, 149][quality];
  const initialX = Number.isFinite(worldEnter.positionX)
    ? worldEnter.positionX
    : spawn[0];
  const initialZ = Number.isFinite(worldEnter.positionZ)
    ? worldEnter.positionZ
    : spawn[2];
  const [cell, setCell] = useState(() => quantizeWorldCell(initialX, initialZ));
  const [x, z] = cell.split(",").map(Number);

  const handlePlayerMove = useCallback((mx: number, mz: number) => {
    const next = quantizeWorldCell(mx, mz);
    setCell((prev) => (prev === next ? prev : next));
  }, []);

  if (!chunks.length) return <p>No map available.</p>;

  const showHud = worldEntered && !sceneError;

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
              powerPreference: "high-performance",
              toneMapping: ACESFilmicToneMapping,
              toneMappingExposure: 1.0,
            }}
            onCreated={({ gl }) => {
              // Skip synchronous gl.getProgramInfoLog() / gl.getShaderInfoLog() pipeline stalls
              // during shader compilation (opt back in via ?debugShaders=1 when debugging GLSL).
              const debugShaders =
                new URLSearchParams(window.location.search).get(
                  "debugShaders",
                ) === "1";
              gl.debug.checkShaderErrors = debugShaders;
            }}
            dpr={qualityDpr[quality] * (visit ? 1 : renderScale)}
            fallback={<p>WebGL required.</p>}
          >
            <DayNightRig indoor={Boolean(visit)} />
            <Portals
              worldReady={ready}
              worldEnter={worldEnter}
              loadInterior={loadInteriorLayout}
              loadNpcs={loadSceneNpcs}
              loadNpcsByCode={loadSceneNpcsByCode}
              loadCafeCatalog={loadJuniperCafeCatalog}
              cafeLocale={cafeLocale}
            />
            <CarriedItemLayer />
            <WorldCullingController quality={quality} />
            <WorldStreamingManager
              quality={quality}
              worldReady={ready}
              worldEntered={worldEntered}
              spawnX={initialX}
              spawnZ={initialZ}
            />
            <WorldEntryWarmup
              active={ready && !worldEntered && !visit}
              countyMountedRef={countyMountedRef}
              trafficMountedRef={trafficMountedRef}
              onStatus={setLoadingStatus}
              onComplete={handleWarmupComplete}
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

            {/* Active shop interior: mounted only while visiting */}
            {visit && (
              <OptionalAssetBoundary label={`interior:${visit.building.id}`}>
                <Suspense fallback={null}>
                  {visit.building.id === "cinema" ? (
                    <Theater />
                  ) : visit.building.id === "market" ? (
                    <StoreScene />
                  ) : visit.building.id === "pharmacy" ? (
                    <PharmacyScene />
                  ) : visit.building.id === "gas-station" ? (
                    <TimedGasScene />
                  ) : (
                    <TimedInterior visit={visit} />
                  )}
                  {visit.building.id !== "cafe" && visit.interior && (
                    <InteriorModels layout={visit.interior} />
                  )}
                </Suspense>
              </OptionalAssetBoundary>
            )}

            {/* Keep outdoor world mounted (hidden via visible={!visit}) so exiting
                any shop is instant without re-cloning GLBs, rebuilding procedural
                park/cathedral meshes, or re-running StaticMeshBatcher. */}
            <group name="OutdoorWorld" visible={!visit}>
              {ready && <WorldSnowfall />}
              {ready && (
                <OptionalAssetBoundary label="county">
                  <Suspense fallback={null}>
                    <TimedCounty x={x} z={z} onMounted={handleCountyMounted} />
                  </Suspense>
                </OptionalAssetBoundary>
              )}
              {ready && Math.hypot(x - 34, z + 6) < 40 && (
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
                    x={x}
                    z={z}
                    range={range}
                  />
                  {ready && <CityObjectHighlights />}
                </Suspense>
              </OptionalAssetBoundary>
              {ready && (
                <OptionalAssetBoundary label="outdoor-gas-delivery">
                  <Suspense fallback={null}>
                    <OutdoorGasDelivery playerX={x} playerZ={z} />
                  </Suspense>
                </OptionalAssetBoundary>
              )}
              {ready &&
                chunks.map(({ assetPath }) =>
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
                {ready && (
                  <OptionalAssetBoundary label="residents">
                    <Suspense fallback={null}>
                      <NpcResidents npcs={outdoorNpcs} />
                    </Suspense>
                  </OptionalAssetBoundary>
                )}
                {ready && (
                  <OptionalAssetBoundary label="traffic">
                    <Suspense fallback={null}>
                      <Traffic event={send} onMove={handlePlayerMove} />
                      <SuspenseMountSignal onMounted={handleTrafficMounted} />
                    </Suspense>
                  </OptionalAssetBoundary>
                )}
              </group>
            </group>
            <MapCaptureService active={!visit && ready} />
            <OptionalAssetBoundary label="remote-players">
              <Suspense fallback={null}>
                <RemotePlayers />
              </Suspense>
            </OptionalAssetBoundary>
          </Canvas>
        </RequiredSceneBoundary>
      )}

      {(!worldEntered || sceneError) && (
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
                <p>{loadingStatus}</p>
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
        (cafeNotice || playerOrderPhase !== "NONE" || Boolean(seated)) && (
          <div
            className={`orderHud${pagerRinging ? " pager-ringing" : ""}`}
            role="status"
            aria-live="polite"
          >
            <span>
              {cafeNotice ||
                (playerOrderPhase === "READY_AT_PICKUP"
                  ? `🔔 Pager #${pagerNumber ?? 1} ringing! Walk to PICK UP & press E (${playerDrinkName})`
                  : playerOrderPhase === "BREWING"
                    ? `📟 Pager #${pagerNumber ?? 1} · Queue #${Math.max(1, queuePosition)} · Leo is preparing ${playerDrinkName}…`
                    : playerOrderPhase === "HOLDING"
                      ? `☕ ${playerDrinkName} (${playerSipsLeft}/3 sips)`
                      : playerOrderPhase === "EMPTY_CUP"
                        ? "♻️ Empty cup · Toss at Trash Bin"
                        : seated
                          ? `🪑 Seated at ${seated.label}`
                          : "")}
            </span>
            {playerOrderPhase === "HOLDING" && !playerLidOpen && (
              <button
                type="button"
                className="orderHud-primary"
                onClick={() => togglePlayerCupLid()}
              >
                🔓 Open lid · O
              </button>
            )}
            {playerOrderPhase === "HOLDING" && playerLidOpen && (
              <>
                <button
                  type="button"
                  className="orderHud-primary"
                  onClick={() => sipPlayerDrink()}
                >
                  ☕ Sip ({playerSipsLeft}/3) · F
                </button>
                <button type="button" onClick={() => togglePlayerCupLid()}>
                  🔒 Close · O
                </button>
              </>
            )}
          </div>
        )}
      {visit &&
        talking &&
        (visit.building.id === "gas-station" ? (
          <GasPanel />
        ) : visit.building.id === "cafe" ? (
          <StaffConversation
            serveDrink={(item, size, total, orderNumber) => {
              const current = usePortal.getState();
              if (current.visit !== visit || !current.talking) return false;
              const displayName = size ? `${size} ${item.name}` : item.name;
              return servePracticeDrink(
                undefined,
                displayName,
                item.categoryCode,
                total,
                orderNumber,
              );
            }}
            catalog={visit.cafeCatalog ?? null}
            locale={cafeLocale}
            cefrLevel={selectedCefrLevel}
            onChangeCefrLevel={handleChangeCefrLevel}
            npc={visit.npcs.find(
              (npc) =>
                npc.roleCode ===
                (talkTarget === "server" ? "SERVER" : "BARISTA"),
            )}
            onClose={() => usePortal.setState({ talking: false })}
          />
        ) : (
          <Practice building={visit.building} />
        ))}
      {inspectingId &&
        (visit?.building.id === "gas-station" ? (
          <GasObjectVocabCard objectId={inspectingId} />
        ) : (
          <ObjectVocabCard
            objectId={inspectingId}
            sceneId={visit ? visit.sceneId : worldEnter.sceneId}
          />
        ))}
      {((visit && !talking) || (!visit && worldEntered)) && !inspectingId && (
        <CafeVocabularyHoverPreview
          sceneId={visit ? visit.sceneId : worldEnter.sceneId}
        />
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
            <WorldClockControl />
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
            <button type="button" onClick={() => setProfileOpen(true)}>
              Profile
            </button>
            <button type="button" onClick={() => setSettingsOpen(true)}>
              Settings
            </button>
            <button
              type="button"
              disabled={logoutStatus === "pending"}
              onClick={async () => {
                const ok = await logout();
                if (ok) {
                  worldSocket.disconnect(true);
                }
              }}
            >
              {logoutStatus === "pending"
                ? "Signing out…"
                : logoutStatus === "error"
                  ? "Retry sign out"
                  : "Sign out"}
            </button>
          </header>
          <output>
            {logoutError ||
              error ||
              [prompt ? "[E] " + prompt : "", npcError]
                .filter(Boolean)
                .join(" · ") ||
              (!visit && word) ||
              (seated
                ? "[E / Space / Esc] Stand Up      Drag · Look      [F] Sip"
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
      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        onCustomizeCharacter={() => {
          setProfileOpen(false);
          setCharacterStudioOpen(true);
        }}
      />
      {characterStudioOpen && (
        <Suspense fallback={null}>
          <CharacterStudio onClose={() => setCharacterStudioOpen(false)} />
        </Suspense>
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
