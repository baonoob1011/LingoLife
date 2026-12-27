# TASK-018 — Culling & Performance Debug Overlay

## Task Metadata
- **Task ID**: TASK-018
- **Task Title**: Throttled World Culling & Frame-Time (P95/P99) Debug Overlay
- **Phase**: Stage 5 — Settings & Monitoring
- **Priority**: P1
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-002, TASK-011, TASK-012, TASK-013
- **Blocking Conditions**: Do NOT run concurrently with `TASK-017` on `WorldApp.tsx` / `WorldMap.tsx`.

## Objective
Extend the development-only debug overlay (`DevPerfOverlay.tsx`) with throttled, zero-GC world-culling diagnostics — including FPS, average/P95/P99 frame time, draw calls, triangles, live player `(x, y, z)` & `yaw`, current grid cell `(cellX, cellZ)`, indexed/candidate/distance-culled/frustum-culled/visible counts, active shadow casters, spatial query duration, culling update duration, and active graphics preset — while resolving any hotkey overlap with `DebugPaths`.

## Current State
- `src/fe/src/features/multiplayer/DevPerfOverlay.tsx`: dev-only (`import.meta.env.DEV`), toggles on `F3`, polls `multiplayerMetrics` every `350ms` (FPS, frameTime, drawCalls, triangles, remote players, WS RTT, server metrics).
- `src/fe/src/features/city/Guide.tsx`: `.perf` overlay polls `CityScene.ts`'s `stats` every `900ms`, mentions `F3 paths` for `DebugPaths.tsx`.
- **Gap**: No P95/P99 frame time ring buffer, no live player coordinates/yaw/grid cell, and no spatial/culling/shadow timing metrics.

## Technical Background
- **Algorithm**:
  - Maintain a fixed-size circular `Float32Array(240)` ring buffer of recent frame durations (`ms`) inside `worldCullingRuntime` (zero heap allocations per frame).
  - Only when the overlay is **visible** and on the throttled timer (`350ms`), copy active samples into a single pre-allocated scratch `Float32Array`, sort, and read index `Math.floor(n * 0.95)` (P95) and `Math.floor(n * 0.99)` (P99).
  - Read the logical avatar pose (`localPlayerRuntime.avatarX/Y/Z`, `lookYaw`) and derive the cell from that position. `playerPose` is the outdoor minimap snapshot, with freshness limits during transitions. Third-person `camera.position.y` is the view height. Read metrics and preset in the throttled update.
- **Complexity**: $O(1)$ per frame to push sample; $O(W \log W)$ ($W = 240$, `< 0.05ms`) every `350ms` only when overlay is open.

## Scope
- Add fixed ring-buffer P95/P99 frame time tracker in `src/fe/src/engine/culling/frameTimeTracker.ts`.
- Expose all required metrics on `worldCullingRuntime.metrics`:
  - FPS, avg frame time, P95 frame time, P99 frame time
  - Draw calls, triangles
  - Player `(x, y, z)`, yaw (rad & deg), grid cell `(cellX, cellZ)`
  - Indexed objects, candidate objects, distance-culled, frustum-culled, visible objects, active shadow casters
  - Spatial query duration (ms), culling update duration (ms)
  - Active graphics quality preset
- Render them in `DevPerfOverlay.tsx` (dev-only, throttled at `350ms`, zero cost when hidden).
- Reconcile `F3` hotkey cleanly (e.g., `F3` toggles `DevPerfOverlay` and `Shift+F3` or existing key toggles `DebugPaths` — inspect `DebugPaths.tsx` first to avoid conflicts).

## Out of Scope
- Exposing server-internal metrics publicly in production builds (`import.meta.env.DEV` gate stays strict).
- Remote telemetry or analytics upload.

## Dependencies
- `TASK-002` (`DONE`), `TASK-011` (`DONE`), `TASK-012` (`DONE`), `TASK-013` (`DONE`).

## Files to Inspect
- `src/fe/src/features/multiplayer/DevPerfOverlay.tsx`
- `src/fe/src/engine/DebugPaths.tsx`
- `src/fe/src/features/city/Guide.tsx`
- `src/fe/src/engine/culling/worldCullingRuntime.ts`
- `src/fe/src/engine/map/mapRuntime.ts`

## Expected Files to Create
- `src/fe/src/engine/culling/frameTimeTracker.ts`
- `src/fe/tests/frame-time-tracker.mjs`

## Expected Files to Modify
- `src/fe/src/engine/culling/worldCullingRuntime.ts` (record frame deltas & player coords)
- `src/fe/src/features/multiplayer/DevPerfOverlay.tsx` (display all culling & coordinate metrics)
- `src/fe/src/engine/DebugPaths.tsx` (only if `F3` hotkey conflicts)

## Implementation Plan
1. Implement `FrameTimeTracker` using pre-allocated `Float32Array(240)` + scratch buffer for `getStats(): { avgMs, p95Ms, p99Ms, fps }`.
2. Record per-frame `delta * 1000` in `WorldCullingController` (`O(1)`).
3. Update `DevPerfOverlay.tsx` to display all 17 required metrics in clean grouped sections, polling every `350ms` only while visible.
4. Add unit tests for `FrameTimeTracker` (empty, partial fill, wrap-around, exact P95/P99 percentiles).

## Input and Output Contracts
- **Inputs**: Per-frame `delta` + `worldCullingRuntime.metrics` + `multiplayerMetrics`.
- **Outputs**: Throttled dev-only HUD panel with zero production bundle overhead.

## Performance Requirements
- When overlay is closed: `< 0.005ms/frame`, 0 React re-renders.
- When overlay is open: React updates strictly throttled to `<= 3 Hz` (`350ms` interval).

## Edge Cases
- Alt-tabbing away produces a huge `delta` spike (e.g., `5000ms`) — clamp recorded frame sample to `<= 250ms` or document spike handling consistently.
- Empty buffer (`0` frames) returns `{ avgMs: 0, p95Ms: 0, p99Ms: 0, fps: 0 }`.

## Acceptance Criteria
- [ ] All 17 required metrics render accurately in dev mode when toggled.
- [ ] Debug UI updates are throttled (`350ms`) and never fire on `useFrame`.
- [ ] Live player `(x, y, z)`, `yaw`, and `(cellX, cellZ)` update accurately for inspecting building coordinates.
- [ ] `FrameTimeTracker` unit tests, `npm run build`, `npm run lint`, and `npm run format` pass.

## Testing Plan
- Unit tests (`node --test tests/frame-time-tracker.mjs`).
- Manual browser verification: toggle overlay, walk across cell boundaries, spin camera 360°, confirm frustum-culled and draw-call counts respond immediately.

## Risks and Mitigations
- **Risk**: `F3` browser Find-Next default behavior. **Mitigation**: Existing `e.preventDefault()` in `DevPerfOverlay.tsx` already prevents browser find-next.

## Rollback Strategy
- Delete `frameTimeTracker.ts` + test and revert `DevPerfOverlay.tsx` and `worldCullingRuntime.ts`.

## Definition of Done
- Debug overlay complete, throttled, tested, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
