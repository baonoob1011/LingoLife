# TASK-008 — AABB Distance Culling & Hysteresis

## Task Metadata
- **Task ID**: TASK-008
- **Task Title**: Squared AABB Distance Culling with Enter/Exit Hysteresis
- **Phase**: Stage 2 — Spatial Foundation
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-007
- **Blocking Conditions**: Required by `TASK-011`.

## Objective
Implement `DistanceCuller` using squared point-to-AABB distance (`distanceSqPointToAabbXZ`) with separate `enterDistance` and `exitDistance` thresholds (hysteresis) so large buildings never pop in/out late due to center-point distance and never flicker when the player oscillates near the visibility boundary.

## Current State
- `CityScene.tsx` currently checks point-center distance `Math.hypot(gx - px, gz - pz) < range` with zero hysteresis and no AABB awareness.

## Technical Background
- **Algorithm**:
  - `enterDist = preset.renderDistance`, `exitDist = preset.renderDistance + preset.hysteresisMargin`.
  - Precompute `enterDistSq = enterDist * enterDist` and `exitDistSq = exitDist * exitDist`.
  - For each candidate `obj`:
    - `dSq = distanceSqPointToAabbXZ(playerX, playerZ, obj.aabb)` (zero `Math.sqrt`, zero allocations).
    - If currently `distanceVisible === false`: transition to `true` iff `dSq <= enterDistSq`.
    - If currently `distanceVisible === true`: transition to `false` iff `dSq > exitDistSq`.
  - Any previously visible object that fell out of the broad-phase candidate set is cleanly transitioned to `distanceVisible = false`.
- **Complexity**: $O(K)$ per update over broad-phase candidates $K$; $O(1)$ space overhead (reuses boolean state in registry/map).
- **Trade-offs**: Using AABB distance instead of center distance ensures a 30m-wide landmark (`GrandCathedral`, `EuropeanRoyalPark`) becomes visible as soon as its nearest edge enters `renderDistance`.
- **Failure cases**: Forgetting to mark objects outside the new candidate list as `distanceVisible = false` leaves stale visible objects behind after teleporting.

## Scope
- Implement `DistanceCuller` in `src/fe/src/engine/culling/DistanceCuller.ts`:
  - `evaluate(playerX, playerZ, candidates, preset, getCurrentState, setDistanceVisible): DistanceCullStats`.
  - Handles objects leaving the candidate set cleanly (e.g., on teleport or scene transition).
  - Uses squared AABB distances exclusively.

## Out of Scope
- Camera frustum culling (`TASK-010`).
- Direct mutation of Three.js `Object3D.visible` (`TASK-009` owns `Object3D.visible`).

## Dependencies
- `TASK-007` (`DONE`).

## Files to Inspect
- `src/fe/src/engine/spatial/aabbMath.ts`
- `src/fe/src/engine/spatial/graphicsPresets.ts`
- `src/fe/src/engine/spatial/CandidateSelector.ts`

## Expected Files to Create
- `src/fe/src/engine/culling/DistanceCuller.ts`
- `src/fe/tests/distance-culler.mjs`

## Expected Files to Modify
- None.

## Implementation Plan
1. Implement `DistanceCuller` with precomputed `enterDistSq` and `exitDistSq`.
2. Track `activeVisibleIds: Set<string>` to detect and hide objects that dropped out of `candidates` (e.g., teleporting across town or lowering graphics preset).
3. Avoid allocating intermediate arrays or objects inside `evaluate`.
4. Write unit tests verifying AABB edge distance, hysteresis band (no flicker between `enter` and `exit`), preset downgrade hiding, and teleport cleanup.

## Input and Output Contracts
- **Inputs**: Player `(x, z)`, broad-phase `candidates`, active `GraphicsPreset`, visibility callbacks.
- **Outputs**: `{ evaluatedCount, visibleCount, culledCount }`.

## Performance Requirements
- Zero per-frame object/array allocations in `evaluate`.
- `< 0.1ms` for 100 candidates.

## Edge Cases
- Object AABB larger than `renderDistance` (e.g., `EuropeanRoyalPark`) has `dSq = 0` when player is inside it → always visible.
- Player oscillating across `renderDistance ± 1m` stays stable (no flicker).
- Instant teleport from Maple Street to South Park hides old visible objects on the very next evaluation.

## Acceptance Criteria
- [ ] Uses squared point-to-AABB distance (`distanceSqPointToAabbXZ`), not object-center distance.
- [ ] Hysteresis band (`enterDistance` vs `exitDistance`) prevents boundary flickering.
- [ ] Teleporting or dropping graphics quality hides objects that leave the candidate list.
- [ ] Zero per-frame heap allocations.
- [ ] Unit tests, lint, format, and build pass.

## Testing Plan
- Unit tests (`node --test tests/distance-culler.mjs`).

## Risks and Mitigations
- **Risk**: Hysteresis margin exceeding `CandidateSelector` coverage margin. **Mitigation**: `CandidateSelector` (`TASK-007`) always includes `preset.hysteresisMargin` in its coverage radius.

## Rollback Strategy
- Delete `src/fe/src/engine/culling/DistanceCuller.ts` and `tests/distance-culler.mjs`.

## Definition of Done
- `DistanceCuller` implemented, unit-tested, build/lint/format green, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
