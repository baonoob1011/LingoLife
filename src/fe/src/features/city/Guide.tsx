import { useEffect, useState } from "react";
import { people } from "../../engine/people";
import { fleet } from "../../engine/traffic";
import { stats } from "../../engine/CityScene";
import {
  getCaptureBounds,
  subscribeCapturedMap,
  getCapturedMap,
  type CapturedMapTexture,
} from "../../engine/map/mapRuntime";
import { counter } from "../../infrastructure/visits";
import { MiniMap, WorldMap, useMapStore } from "../map";

export function Guide({
  x,
  z,
  quality,
  change,
}: {
  x: number;
  z: number;
  quality: number;
  change: (value: number) => void;
}) {
  const open = useMapStore((s) => s.open);
  const setOpen = useMapStore((s) => s.setOpen);
  const toggleOpen = useMapStore((s) => s.toggleOpen);
  const setVisited = useMapStore((s) => s.setVisited);
  const showStats = useMapStore((s) => s.showStats);

  const [captured, setCaptured] = useState<CapturedMapTexture | null>(
    getCapturedMap,
  );
  const [reading, setReading] = useState({ ...stats });

  useEffect(() => subscribeCapturedMap(setCaptured), []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code === "Escape") setOpen(false);
      if (
        e.code === "KeyM" &&
        !e.repeat &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        toggleOpen();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen, toggleOpen]);

  useEffect(() => {
    if (open) {
      counter()
        .then((v) => setVisited(v.visited))
        .catch(() => setVisited([]));
    }
  }, [open, setVisited]);

  useEffect(() => {
    if (!showStats) return;
    const timer = window.setInterval(() => setReading({ ...stats }), 900);
    return () => window.clearInterval(timer);
  }, [showStats]);

  const bounds = captured?.bounds ?? getCaptureBounds();

  return (
    <>
      <MiniMap x={x} z={z} captured={captured} bounds={bounds} />
      <WorldMap
        x={x}
        z={z}
        captured={captured}
        bounds={bounds}
        quality={quality}
        onQualityChange={change}
      />
      {showStats && (
        <div className="perf">
          {reading.fps.toFixed(1)} FPS · {reading.ms.toFixed(1)} ms ·{" "}
          {reading.calls} calls · {reading.triangles} tris · {reading.neighbors}{" "}
          cells · {reading.active} staff · {reading.vehicles}/{fleet.length}{" "}
          vehicles · {people.length} walkers · F3 paths
        </div>
      )}
    </>
  );
}
