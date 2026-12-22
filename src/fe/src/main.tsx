import { Component, Suspense, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { create } from "zustand";
import { chunks, spawn } from "./engine/world";
import { Walk } from "./engine/Walk";
import { Traffic } from "./engine/Vehicles";
import { TaxiPanel, send } from "./features/taxi";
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
  return <primitive object={scene} dispose={null} />;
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
  const { word, setWord } = useGame();
  const [ready, setReady] = useState(false);
  const [hour, setHour] = useState(0);
  const [time, sky, power] = times[hour];
  const [cell, setCell] = useState("0,-1");
  const [x, z] = cell.split(",").map(Number);
  if (!chunks.length) return <p>No map available.</p>;
  return (
    <>
      <Boundary>
        <Canvas
          shadows
          camera={{
            rotation: [0, 0, 0],
            position: [spawn[0], 1.62, spawn[2]],
            fov: 70,
            far: 80,
          }}
          dpr={[1, 1.5]}
          fallback={<p>WebGL required.</p>}
        >
          <color attach="background" args={[sky]} />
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
          <Suspense fallback={null}>
            {chunks.map(({ assetPath, boundingBox: [a, b] }) =>
              assetPath.includes("/interiors/") &&
              Math.hypot((a[0] + b[0]) / 2 - x, (a[2] + b[2]) / 2 - z) >
                16 ? null : (
                <Model key={assetPath} path={assetPath} />
              ),
            )}
            <Traffic
              event={send}
              onMove={(x, z) => setCell(Math.round(x) + "," + Math.round(z))}
            />
            <Walk
              onReady={setReady}
              onWord={setWord}
              onMove={(x, z) => setCell(Math.round(x) + "," + Math.round(z))}
            />
          </Suspense>
        </Canvas>
      </Boundary>
      <TaxiPanel />
      <header>
        <strong>Maple Street</strong>
        <button onClick={() => setHour((hour + 1) % times.length)}>
          {time}
        </button>
      </header>
      <output>
        {!ready
          ? "Loading Maple Street…"
          : word || "W A S D   ·   Walk      ← →   ·   Turn"}
      </output>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
