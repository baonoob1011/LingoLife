import { useEffect, useState } from "react";
import { multiplayerMetrics } from "../../engine/multiplayerRuntime";
import { spatialCullingStats } from "../../engine/spatial/VisibilityRegistry";
import {
  streamingDebugFlags,
  streamingMetrics,
} from "../../engine/streaming/ChunkLifecycleManager";

/**
 * Development-only performance, streaming, culling, and multiplayer
 * diagnostics overlay (toggle with F3). Polls runtime stores at 350ms
 * only while visible so it never triggers scene re-renders.
 */
export function DevPerfOverlay() {
  const [visible, setVisible] = useState(false);
  const [snap, setSnap] = useState(() => ({
    mp: { ...multiplayerMetrics },
    stream: { ...streamingMetrics },
    cull: { ...spatialCullingStats },
    flags: { ...streamingDebugFlags },
  }));

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "F3") {
        e.preventDefault();
        setVisible((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV || !visible) return;
    const id = window.setInterval(() => {
      setSnap({
        mp: { ...multiplayerMetrics },
        stream: { ...streamingMetrics },
        cull: { ...spatialCullingStats },
        flags: { ...streamingDebugFlags },
      });
    }, 350);
    return () => window.clearInterval(id);
  }, [visible]);

  if (!import.meta.env.DEV || !visible) return null;

  const toggleFlag = (key: keyof typeof streamingDebugFlags) => {
    streamingDebugFlags[key] = !streamingDebugFlags[key];
    setSnap((prev) => ({
      ...prev,
      flags: { ...streamingDebugFlags },
    }));
  };

  const { mp, stream, cull, flags } = snap;
  const hitRatePct = Math.round(stream.cacheHitRate);

  return (
    <aside
      aria-label="Performance & Streaming Diagnostics"
      style={{
        position: "fixed",
        top: 56,
        left: 12,
        zIndex: 900,
        padding: "10px 12px",
        borderRadius: 10,
        background: "rgba(12, 18, 26, 0.88)",
        color: "#d9f2ff",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 11,
        lineHeight: 1.48,
        border: "1px solid rgba(120, 190, 230, 0.3)",
        pointerEvents: "none",
        minWidth: 268,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 4, color: "#ffd28f" }}>
        Perf & Streaming (F3) • {mp.connected ? "ONLINE" : "OFFLINE"}
      </div>
      <div>
        FPS: {mp.fps} ({mp.frameTimeMs} ms) • P95: {stream.frameTimeP95Ms} ms •
        P99: {stream.frameTimeP99Ms} ms
      </div>
      <div>
        Spikes (&gt;50ms): {stream.frameSpikeCount} • Draw: {mp.drawCalls} •
        Tris: {mp.triangles.toLocaleString()}
      </div>
      <div>
        Cull: {cull.visible}/{cull.totalStatic} vis (cand {cull.candidates},
        dist -{cull.distanceCulled}, frust -{cull.frustumCulled})
      </div>
      <div style={{ marginTop: 4, color: "#93c5fd", fontWeight: 600 }}>
        Streaming Chunks
      </div>
      <div>
        Active: {stream.activeChunks} • Vis: {stream.visibleChunks} • Preload:{" "}
        {stream.preloadingChunks} • Warm: {stream.warmingChunks} • Cache:{" "}
        {stream.cachedChunks}
      </div>
      <div>
        Assets: pending {stream.pendingAssets} • loading {stream.loadingAssets}{" "}
        • failed {stream.failedAssets}
      </div>
      <div>
        Cache hit: {hitRatePct}% ({stream.cacheHits}h/{stream.cacheMisses}m) •
        Warmup: {stream.lastWarmupMs}ms (tot {stream.totalWarmupMs}ms)
      </div>
      <div>
        Speed: {stream.speedMps} m/s
        {stream.jsHeapMb != null ? ` • Heap: ${stream.jsHeapMb} MB` : ""}
      </div>
      <div style={{ marginTop: 4, color: "#93c5fd", fontWeight: 600 }}>
        Multiplayer
      </div>
      <div>
        Remote: {mp.visibleRemotePlayers} vis • Rigs: {mp.activeAnimRigs} • RTT:{" "}
        {mp.rttMs} ms ({mp.snapshotRateHz} Hz)
      </div>
      <div>
        RX: {mp.bytesPerSec} B/s • Tick: {mp.serverTickDurationMs} ms • Online:{" "}
        {mp.onlinePlayers}
      </div>
      <div>
        AOI: {mp.aoiCandidates} • Cells: {mp.spatialCells} • Ckpt:{" "}
        {mp.checkpointWrites}
      </div>
      <div
        style={{
          marginTop: 6,
          display: "flex",
          gap: 6,
          pointerEvents: "auto",
        }}
      >
        {(
          [
            ["showGrid", "Grid"],
            ["showPrediction", "Pred"],
            ["showZones", "Zones"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => toggleFlag(key)}
            style={{
              padding: "2px 6px",
              fontSize: 10,
              borderRadius: 4,
              border: "1px solid rgba(147, 197, 253, 0.45)",
              background: flags[key]
                ? "rgba(56, 189, 248, 0.35)"
                : "rgba(30, 41, 59, 0.7)",
              color: "#e2f1ff",
              cursor: "pointer",
            }}
          >
            {label}: {flags[key] ? "ON" : "OFF"}
          </button>
        ))}
      </div>
    </aside>
  );
}
