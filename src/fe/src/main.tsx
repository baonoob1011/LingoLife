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
const times = [
  ["Morning", "#ffe6bc", 1.6],
  ["Noon", "#abdfff", 2.3],
  ["Sunset", "#ffb684", 1.1],
  ["Night", "#152343", 0.24],
] as const;
function App() {
  const { visit, prompt, loading, error, talking } = usePortal();
  const { word, setWord } = useGame();
  const [ready, setReady] = useState(false);
  const [hour, setHour] = useState(0);
  const [quality, setQuality] = useState(1);
  const range = [54, 80, 111, 149][quality];
  const [time, sky, power] = times[hour];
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
            far: range + 36,
          }}
          dpr={[0.8, 1, 1.25, 1.5][quality]}
          fallback={<p>WebGL required.</p>}
        >
          <color attach="background" args={[sky]} />
          <fog attach="fog" args={[sky, range * 0.58, range + 10]} />
          <Portals />{" "}
          <Suspense fallback={null}>
            {visit ? (
              <Interior visit={visit} />
            ) : (
              <>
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
                  position={[13, 25, 10]}
                  intensity={power}
                  color="#fff1d5"
                />
                {Math.hypot(x, z) < range + 33 &&
                  chunks.map(({ assetPath }) =>
                    assetPath.includes("/interiors/") ? null : (
                      <Model key={assetPath} path={assetPath} />
                    ),
                  )}
                <DebugPaths />
                <Residents />
                <Traffic
                  event={send}
                  onMove={(x, z) =>
                    setCell(Math.round(x) + "," + Math.round(z))
                  }
                />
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
