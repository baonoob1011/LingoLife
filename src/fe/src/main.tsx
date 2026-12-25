import { lazy } from "react";
const StoreScene = lazy(() => import("./engine/store/StoreScene"));
const StorePanel = lazy(() => import("./features/store"));
const PharmacyScene = lazy(() => import("./engine/pharmacy/PharmacyScene"));
const PharmacyPanel = lazy(() => import("./features/pharmacy"));
const GasScene = lazy(() =>
  import("./engine/gas/GasScene").then((m) => ({ default: m.GasScene })),
);

import { Marquee } from "./engine/cinema/Decor";
const Theater = lazy(() => import("./engine/cinema/Theater"));
const CinemaUI = lazy(() => import("./features/cinema"));

import { County, Sky, daylight as times } from "./engine/County";
import { Portals, Interior, usePortal } from "./engine/Portals";
import { isCafeLofiEnabled, setCafeLofiEnabled } from "./engine/lofi";
import {
  eatTableFood,
  sipPlayerDrink,
  sipTableDrink,
  useCafeSim,
} from "./engine/cafeSimulation";
import {
  AmbientListener,
  CafeMasteryHud,
  GreetingBanner,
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
import { DebugPaths } from "./engine/DebugPaths";
import { StreetTalk } from "./StreetTalk";
import { Residents } from "./engine/Residents";
import { memo, Component, Suspense, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useLoader } from "@react-three/fiber";
import { ACESFilmicToneMapping } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { create } from "zustand";
import { chunks, spawn } from "./engine/world";
import { Walk } from "./engine/Walk";
import { Traffic } from "./engine/Vehicles";
import { TaxiPanel, send } from "./features/taxi";
import { GrabBikePanel } from "./features/grabbike";
import { CityScene, Streets, qualityDpr } from "./engine/CityScene";
import { MapCaptureService } from "./engine/map/MapCaptureService";
import { CarriedItemLayer } from "./engine/CarriedItemLayer";
import { OutdoorGasDelivery } from "./engine/gas/OutdoorGasDelivery";
import {
  GasAmbientListener,
  GasExitSummary,
  GasGreetingBanner,
  GasHud,
  GasObjectVocabCard,
  GasPanel,
} from "./features/gas";
import "./style.css";
const useGame = create<{ word: string; setWord: (word: string) => void }>(
  (set) => ({ word: "", setWord: (word) => set({ word }) }),
);
const Model = memo(function Model({ path }: { path: string }) {
  const { scene } = useLoader(GLTFLoader, path);
  scene.traverse((child) => {
    child.castShadow = true;
    child.receiveShadow = true;
  });
  const asset = chunks.find((c) => c.assetPath === path)!;
  return (
    <group
      position-x={asset.position[0]}
      position-z={asset.position[2]}
      scale-x={asset.scale[0]}
    >
      <primitive object={scene} dispose={null} />
    </group>
  );
});
class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p>Map unavailable. Reload to retry.</p>
    ) : (
      this.props.children
    );
  }
}
function App() {
  const {
    visit,
    prompt,
    loading,
    error,
    talking,
    talkTarget,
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
  const [ready, setReady] = useState(false);
  const [hour, setHour] = useState(0);
  const [lofiOn, setLofiOn] = useState(() => isCafeLofiEnabled());
  const [ambientOn, setAmbientOn] = useState(true);
  const [quality, setQuality] = useState(1);
  const [renderScale, setRenderScale] = useState(1);
  const range = [54, 80, 111, 149][quality];
  const light = times[hour];
  const { time, horizon: sky, power } = light;
  const [cell, setCell] = useState(spawn[0] + "," + spawn[2]);
  const [x, z] = cell.split(",").map(Number);
  if (!chunks.length) return <p>No map available.</p>;
  return (
    <>
      <Boundary>
        <Canvas
          shadows={quality > 0}
          camera={{
            rotation: [0, 0, 0],
            position: [spawn[0], 1.62, spawn[2]],
            fov: 70,
            near: 0.08,
            far: 380,
          }}
          gl={{
            antialias: true,
            toneMapping: ACESFilmicToneMapping,
            toneMappingExposure: 1.0,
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
              <fog attach="fog" args={[sky, 31, 228]} />
            </>
          )}
          <Portals />
          <CarriedItemLayer />
          <Streets />
          <Suspense fallback={null}>
            {visit ? (
              visit.building.id === "cinema" ? (
                <Theater />
              ) : visit.building.id === "market" ? (
                <StoreScene />
              ) : visit.building.id === "pharmacy" ? (
                <PharmacyScene />
              ) : visit.building.id === "gas-station" ? (
                <GasScene time={time} />
              ) : (
                <Interior visit={visit} time={time} />
              )
            ) : (
              <>
                {Math.hypot(x - 34, z + 6) < 40 && <Marquee />}
                <County x={x} z={z} night={time === "Night"} />
                <CityScene
                  onScale={setRenderScale}
                  quality={quality}
                  night={time === "Night"}
                  x={x}
                  z={z}
                  range={range}
                />
                <OutdoorGasDelivery playerX={x} playerZ={z} />
                <hemisphereLight args={[sky, "#ffe3cb", power]} />
                <directionalLight
                  castShadow
                  shadow-mapSize={[1024, 1024]}
                  shadow-camera-left={-22}
                  shadow-camera-right={22}
                  shadow-camera-top={22}
                  shadow-camera-bottom={-22}
                  shadow-normalBias={0.025}
                  position={
                    light.sun.map((v, i) =>
                      i === 1 ? Math.max(0.69, v) * 36 : v * 36,
                    ) as [number, number, number]
                  }
                  intensity={power}
                  color={time === "Night" ? "#aabfff" : "#fff1d5"}
                />
                {Math.hypot(x, z) < range + 33 &&
                  chunks.map(({ assetPath }) =>
                    assetPath.includes("/interiors/") ? null : (
                      <Model key={assetPath} path={assetPath} />
                    ),
                  )}
                <group userData={{ mapExclude: true }}>
                  <DebugPaths />
                  <Residents />
                  <Traffic
                    event={send}
                    onMove={(x, z) =>
                      setCell(Math.round(x) + "," + Math.round(z))
                    }
                  />
                </group>
                <MapCaptureService active={!visit} />
              </>
            )}
            <Walk
              onReady={setReady}
              onWord={setWord}
              onMove={(x, z) => setCell(Math.round(x) + "," + Math.round(z))}
            />
          </Suspense>
        </Canvas>
      </Boundary>
      {!visit && (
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
      {visit &&
        visit.building.id !== "market" &&
        visit.building.id !== "pharmacy" &&
        visit.building.id !== "gas-station" &&
        !loading && (
          <GreetingBanner
            key={visit.building.id}
            buildingId={visit.building.id}
            time={time}
          />
        )}
      {visit?.building.id === "gas-station" && !loading && (
        <>
          <GasGreetingBanner time={time} />
          <GasAmbientListener enabled={ambientOn} />
        </>
      )}
      {visit?.building.id === "cafe" && !loading && (
        <AmbientListener enabled={ambientOn} />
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
          <Practice building={visit.building} target={talkTarget} />
        ))}
      {visit &&
        inspectingId &&
        (visit.building.id === "gas-station" ? (
          <GasObjectVocabCard objectId={inspectingId} />
        ) : (
          <ObjectVocabCard objectId={inspectingId} />
        ))}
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
      <CafeMasteryHud />
      <div className={"transition" + (loading ? " active" : "")}>
        {loading ? "Loading…" : ""}
      </div>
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
        {(visit?.building.id === "cafe" ||
          visit?.building.id === "gas-station") && (
          <>
            {visit.building.id === "cafe" && (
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
            <button
              type="button"
              aria-pressed={ambientOn}
              onClick={() => setAmbientOn((a) => !a)}
            >
              {ambientOn ? "🎧 Overhear" : "🎧 Off"}
            </button>
          </>
        )}
      </header>
      <output>
        {!ready
          ? "Loading Maple Street…"
          : error ||
            (prompt ? "[E] " + prompt : "") ||
            (!visit && word) ||
            (seated
              ? "[E] Order with Maya      Drag · Look      [Space / Esc] Stand Up"
              : visit?.building.id === "cafe"
                ? "W A S D · Walk    Drag · Look    [Q] Chỉ tay    [E] Inspect / Talk"
                : visit?.building.id === "gas-station"
                  ? "W A S D · Walk    Drag · Look    [E] Inspect / Talk"
                  : "W A S D · Walk    Drag / Double-click · Look    ← → · Turn")}
      </output>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
