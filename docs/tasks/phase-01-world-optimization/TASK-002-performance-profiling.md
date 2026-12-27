# TASK-002 — Performance Profiling Baseline

## Task Metadata
- **Task ID**: TASK-002
- **Task Title**: Collect Pre-Optimization Performance Baseline
- **Phase**: Stage 1 — Analysis
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-001
- **Blocking Conditions**: Blocks `TASK-011` (no live culling integration before baseline is recorded) and `TASK-020`.

## Objective
Measure and record honest, repeatable pre-optimization rendering performance metrics across graphics presets (`Low`, `Medium`, `High`, `Ultra`) on the unmodified Maple Street 3D world so `TASK-020` can objectively compare before vs. after results.

## Current State
- `src/fe/src/engine/CityScene.tsx` (`Meter`, L195–258) tracks rolling `stats.{fps, ms, calls, triangles, geometries}` every `0.8s`.
- `src/fe/src/features/multiplayer/DevPerfOverlay.tsx` tracks `fps`, `frameTimeMs`, `drawCalls`, `triangles` in dev mode.
- `PERFORMANCE_BASELINE.md` currently marks all metrics `NOT_MEASURED`.

## Technical Background
- **Why needed**: Without a controlled baseline on a repeatable camera path, claims of FPS/draw-call improvement are unverifiable.
- **How it works**: Execute a fixed warm-up (`10s`) + scripted or repeatable `30s` camera path covering Maple Street, Food/Market district, and South Boulevard/Park; capture per-frame `delta` samples to compute Average, P95, and P99 frame times plus `gl.info.render` and `gl.info.memory` snapshots.
- **Complexity**: O(F) over `F` sampled frames (fixed ring buffer, e.g. 2000 floats = 8 KB).
- **Failure cases**: Measuring during shader compilation/asset load spikes, or mixing different viewport resolutions/DPRs between before and after runs.

## Scope
- Record hardware, OS, browser version, viewport resolution, DPR, and Git commit SHA in `PERFORMANCE_BASELINE.md`.
- Run the repeatable `30s` path for `Low`, `Medium`, `High`, `Ultra` presets.
- Record FPS, Avg/P95/P99 frame time, draw calls, triangles, geometries, textures, React renders/sec during walk, and active animation rigs.

## Out of Scope
- Implementing any culling or rendering optimizations.
- Modifying `WorldApp.tsx`, `CityScene.tsx`, or `County.tsx` production logic.
- Fabricating or estimating missing numbers.

## Dependencies
- `TASK-001` (`DONE`).

## Files to Inspect
- `docs/tasks/phase-01-world-optimization/PERFORMANCE_BASELINE.md`
- `src/fe/src/engine/CityScene.tsx` (`Meter`, `stats`)
- `src/fe/src/WorldApp.tsx`
- `src/fe/tests/browser.js` (existing Playwright harness reference)

## Expected Files to Create
- Optional: `src/fe/tests/perf-baseline.mjs` (Playwright measurement helper script if automated capture is used).

## Expected Files to Modify
- `docs/tasks/phase-01-world-optimization/PERFORMANCE_BASELINE.md`
- `docs/tasks/phase-01-world-optimization/TASK_TRACKER.md`

## Implementation Plan
1. Build production bundle (`npm run build`) and serve via `npm run preview` (or `npm run dev` consistently).
2. Capture environment metadata (OS, CPU, GPU/WebGL renderer string, browser version, viewport `1280×720`).
3. Run warm-up (`10s`) + repeatable `30s` path per preset (`Low`, `Medium`, `High`, `Ultra`).
4. Compute Average, P95, and P99 frame times from collected frame deltas.
5. Record all observed metrics in `PERFORMANCE_BASELINE.md` (mark any unavailable GPU timer metric as `NOT_MEASURED` with reason).

## Input and Output Contracts
- **Inputs**: Unmodified production build of `src/fe`.
- **Outputs**: Populated `PERFORMANCE_BASELINE.md` with reproducible benchmark parameters and measured numbers.

## Performance Requirements
- Measurement script itself must introduce negligible overhead (<0.2ms/frame) and never mutate scene visibility.

## Edge Cases
- `MapCaptureService` fires at `2400ms` after mount — warm-up of `10s` ensures capture completes before measurement starts.
- Dynamic `renderScale` in `Meter` may adjust DPR if FPS < 36 — log whether `renderScale` triggered during the run.

## Acceptance Criteria
- [ ] Environment metadata (OS, CPU, GPU, browser, viewport, commit SHA) recorded in `PERFORMANCE_BASELINE.md`.
- [ ] All 4 presets measured along the exact same repeatable camera path after `10s` warm-up.
- [ ] FPS, Avg/P95/P99 frame times, draw calls, triangles, geometries, textures, and React render rate recorded with zero fabricated values.
- [ ] No production source files altered.

## Testing Plan
- Re-run `Medium` preset twice to confirm variance is within ±10% on the same machine.

## Risks and Mitigations
- **Risk**: Auth screen blocks automated Playwright entry into world. **Mitigation**: Document local test account flow or run manual Chrome DevTools + console sampler on authenticated session.

## Rollback Strategy
- Revert `PERFORMANCE_BASELINE.md` and remove optional helper script if created.

## Definition of Done
- `PERFORMANCE_BASELINE.md` fully populated with verified measurements and `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
