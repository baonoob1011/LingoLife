import { lazy } from "react";
import { Marquee } from "./engine/cinema/Decor";
const Theater = lazy(() => import("./engine/cinema/Theater"));
const CinemaUI = lazy(() => import("./features/cinema"));

import { County, Sky, daylight as times } from "./engine/County";
import { Portals, Interior, usePortal } from "./engine/Portals";
import { Practice } from "./features/city";
import { current } from "./engine/city";
import { DebugPaths } from "./engine/DebugPaths";
import { StreetTalk } from "./StreetTalk";
import { Residents } from "./engine/Residents";
import { Component, Suspense, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { create } from "zustand";
import { chunks, spawn } from "./engine/world";
import { Walk } from "./engine/Walk";
import { Traffic } from "./engine/Vehicles";
import { TaxiPanel, send } from "./features/taxi";
import { Guide } from "./features/city";
import { CityScene } from "./engine/CityScene";
import { MapCaptureService } from "./engine/map/MapCaptureService";
import "./style.css";
const useGame = create<{ word: string; setWord: (word: string) => void }>(
  (set) => ({ word: "", setWord: (word) => set({ word }) }),
);
function Model({ path }: { path: string }) {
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
}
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
  const { visit, prompt, loading, error, talking } = usePortal();
  const { word, setWord } = useGame();
  const [ready, setReady] = useState(false);
  const [hour, setHour] = useState(0);
  const [quality, setQuality] = useState(1);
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
          dpr={[0.8, 1, 1.25, 1.5][quality]}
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
          <Suspense fallback={null}>
            {visit ? (
              visit.building.id === "cinema" ? (
                <Theater />
              ) : (
                <Interior visit={visit} />
              )
            ) : (
              <>
                {Math.hypot(x - 34, z + 6) < 40 && <Marquee />}
                <County x={x} z={z} night={time === "Night"} />
                <CityScene night={time === "Night"} x={x} z={z} range={range} />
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
      {visit && talking && <Practice building={visit.building} />}
      <div className={"transition" + (loading ? " active" : "")}>
        {loading ? "Loading…" : ""}
      </div>
      <header>
        <strong>
          {visit?.building.name ?? current(x, z)?.district ?? "Main Street"}
        </strong>
        <button onClick={() => setHour((hour + 1) % times.length)}>
          {time}
        </button>
      </header>
      <output>
        {!ready
          ? "Loading Maple Street…"
          : error ||
            (prompt ? "[E] " + prompt : "") ||
            (!visit && word) ||
            "W A S D   ·   Walk      ← →   ·   Turn"}
      </output>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
