# TASK-020 — Before/After Performance Benchmark

## Task Metadata
- **Task ID**: TASK-020
- **Task Title**: Measure Post-Optimization Performance & Compare Against Baseline
- **Phase**: Stage 6 — Quality Assurance
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-002, TASK-019
- **Blocking Conditions**: Requires `TASK-002` baseline and `TASK-019` passing integration tests. Blocks `TASK-021`.

## Objective
Run the exact same repeatable `10s` warm-up + `30s` camera path benchmark established in `TASK-002` on the same hardware, browser, viewport, and presets (`Low`, `Medium`, `High`, `Ultra`), compare before vs. after metrics honestly, and record real measured deltas.

## Current State
- `PERFORMANCE_BASELINE.md` contains the pre-optimization measurements recorded in `TASK-002`.
- `DevPerfOverlay` / `worldCullingRuntime` now expose FPS, Avg/P95/P99 frame times, draw calls, triangles, culling counts, spatial query duration, and culling update duration.

## Technical Background
- **Why needed**: Objective proof of draw-call reduction, triangle reduction, P95/P99 frame-time improvement, and React render reduction — without ever fabricating or extrapolating numbers.

## Scope
- Repeat the exact `TASK-002` benchmark procedure across `Low`, `Medium`, `High`, and `Ultra`.
- Record post-optimization metrics alongside `TASK-002` baseline metrics:
  - Average FPS, Average/P95/P99 frame time
  - Draw calls & triangles
  - Geometries & textures
  - React renders/sec during walk
  - Culling update duration (ms) & spatial query duration (ms)
  - Visible vs distance-culled vs frustum-culled object counts & active shadow casters
- Verify whether dynamic objects (`Vehicles` + `Residents`) show any bottleneck that would justify a Phase 2 dynamic spatial index.

## Out of Scope
- Implementing new optimizations during benchmarking (if a regression is found, file a fix or log honestly).
- Fabricating unavailable GPU metrics.

## Dependencies
- `TASK-002` (`DONE`), `TASK-019` (`DONE`).

## Files to Inspect
- `docs/tasks/phase-01-world-optimization/PERFORMANCE_BASELINE.md`
- `docs/tasks/phase-01-world-optimization/FINAL_REPORT.md`

## Expected Files to Create
- None.

## Expected Files to Modify
- `docs/tasks/phase-01-world-optimization/PERFORMANCE_BASELINE.md` (append Post-Optimization comparison section)
- `docs/tasks/phase-01-world-optimization/TASK_TRACKER.md`

## Implementation Plan
1. Confirm identical environment (OS, GPU, browser, viewport `1280×720`, production build `npm run build && npm run preview`).
2. Run warm-up (`10s`) + repeatable `30s` camera path for `Low`, `Medium`, `High`, and `Ultra`.
3. Compute exact deltas (absolute & percentage) vs. `TASK-002` baseline.
4. Document any remaining bottlenecks or unexpected regressions honestly.

## Input and Output Contracts
- **Inputs**: `TASK-002` baseline + production build after `TASK-019`.
- **Outputs**: Measured before/after comparison table with real numbers.

## Performance Requirements
- Measurable reduction in draw calls and/or frame time on `Low` and `Medium` presets compared to `TASK-002`, with culling CPU overhead `< 0.5ms/frame` and zero React render spikes during walking.

## Edge Cases
- Browser thermal throttling or power-saving mode skewing results — run plugged in and repeat `Medium` twice to verify stability.

## Acceptance Criteria
- [ ] Same hardware, browser, viewport, and camera path as `TASK-002`.
- [ ] All 4 presets measured and compared against `TASK-002` baseline.
- [ ] Zero fabricated numbers; any unavailable hardware metric explicitly marked `NOT_MEASURED`.
- [ ] `TASK_TRACKER.md` updated with benchmark evidence.

## Testing Plan
- Repeat `Medium` benchmark twice to confirm `< 10%` run-to-run variance.

## Risks and Mitigations
- **Risk**: Background OS processes distorting P99 frame times. **Mitigation**: Close unrelated heavy apps and note environment conditions.

## Rollback Strategy
- Documentation-only task; revert markdown edits if needed.

## Definition of Done
- Before/after benchmark recorded honestly and verified, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
