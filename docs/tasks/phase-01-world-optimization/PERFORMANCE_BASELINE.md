# Phase 01 — Performance Baseline

> **Status**: `NOT_MEASURED` — Measurements must be collected during **TASK-002** before any rendering optimization code is merged into `WorldApp.tsx`, `CityScene.tsx`, or `County.tsx`. Never fabricate numbers.

---

## 1. Benchmark Environment

| Field | Value |
|---|---|
| Operating System | `NOT_MEASURED` |
| CPU | `NOT_MEASURED` |
| GPU / WebGL Renderer | `NOT_MEASURED` |
| System RAM | `NOT_MEASURED` |
| Browser & Version | `NOT_MEASURED` |
| Viewport Resolution | `NOT_MEASURED` (Target: `1280×720` and `1920×1080`) |
| Device Pixel Ratio (`window.devicePixelRatio`) | `NOT_MEASURED` |
| Graphics Preset Tested | `NOT_MEASURED` (Test `Low`, `Medium` [default], `High`, `Ultra`) |
| Git Commit SHA | `NOT_MEASURED` |

---

## 2. Repeatable Benchmark Procedure (For TASK-002)

1. Prefer the production build and preview. Record the exact commands, build mode, OS, CPU, GPU/WebGL renderer, RAM, browser version, viewport, device DPR, effective renderer DPR, quality, render scale, shadow settings and source revision. Record uncommitted changes or a source fingerprint as well as the Git SHA. Use the same environment and settings for the matching post-optimization run.
2. Enter the same authenticated outdoor world and spawn at `(-4.356, -3.65)` in X/Z. Record camera mode, initial yaw and world time. North is -Z and yaw 0 faces north (`src/fe/src/engine/map/MapCoordinateService.ts:94–110`).
3. Complete the camera sweep and wait for assets, shaders and the initial map capture to settle, then allow at least 10 seconds of warm-up. A fixed delay alone does not prove loading has finished.
4. Use a recorded, repeatable 30-second route covering Maple Street, Food/Market and South Boulevard/Park. The original segment A endpoint is a direction target. At the source walking speed of 3.6 m/s, 10 seconds covers at most 36 m, while the straight-line distance to X=45 is about 49 m. Before collecting the baseline, record actual reachable waypoints, timing, yaw, movement keys/speed, turns and camera sweep. Route around collision geometry and replay the same inputs or recorded path for comparison. Do not treat the earlier endpoint as an observed location.
5. Collect per-frame deltas for average, P95 and P99 frame times. Record sampling method, sample count, renderer counters and the point in the frame at which counters are read. Record React render and animation-rig metrics only when measured. Mark unavailable values `NOT_MEASURED` with a reason.
6. Run each quality level under the same conditions. Log actual range, DPR, shadow and render-scale changes. `Meter` can adjust render scale during a run (`src/fe/src/engine/CityScene.tsx:225–246`), so equal preset names alone do not establish comparable resolution. Record intended preset changes introduced by optimization and any uncontrolled differences. Repeat Medium and report variation.

This protocol was clarified during the TASK-001 source audit. No benchmark has been run and the metrics below remain `NOT_MEASURED`.

---

## 3. Baseline Metrics Table (Before Optimization)

| Metric | Low | Medium (Default) | High | Ultra |
|---|---|---|---|---|
| Average FPS | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` |
| Average Frame Time (ms) | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` |
| P95 Frame Time (ms) | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` |
| P99 Frame Time (ms) | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` |
| Draw Calls (`gl.info.render.calls`) | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` |
| Triangles (`gl.info.render.triangles`) | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` |
| Geometry Count (`gl.info.memory.geometries`) | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` |
| Texture Count (`gl.info.memory.textures`) | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` |
| React Render Frequency (renders/sec during walk) | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` |
| Active Animation Mixers / Procedural Rigs | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` |
| CPU Frame Script Time (ms, Chrome DevTools) | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` |
| GPU Time (ms, if available) | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` | `NOT_MEASURED` |

---

## 4. Notes & Observations (To Be Filled in TASK-002)

- `NOT_MEASURED`
