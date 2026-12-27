# TASK-007 — Broad-Phase Candidate Selection

## Task Metadata
- **Task ID**: TASK-007
- **Task Title**: Cell-Driven Broad-Phase Candidate Selector
- **Phase**: Stage 2 — Spatial Foundation
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-003, TASK-006
- **Blocking Conditions**: Required by `TASK-008` and `TASK-010`.

## Objective
Implement `CandidateSelector` to maintain a cached broad-phase list of nearby static world objects, refreshing **only** when the player crosses a spatial cell boundary, graphics quality changes, active scene changes, or spatial index version changes — eliminating per-frame spatial grid queries.

## Current State
- `CityScene.tsx` recomputes `content` on an 8m quantized React render (`useMemo([gx, gz, range])`), scanning all 4 cells and props linearly.
- No cached broad-phase candidate list exists outside React state.

## Technical Background
- **Algorithm**:
  - Track `(lastSceneId, lastCellX, lastCellZ, lastQualityId, lastIndexRevision)`.
  - Compute the current player cell bounds `[cellMinX, cellMaxX] × [cellMinZ, cellMaxZ]` where `cellMinX = cellX * cellSize`, `cellMaxX = (cellX + 1) * cellSize` (same for Z).
  - **Critical invariant**: Do **not** assume the player is at the center of the cell! Expand the **entire cell rectangle** by `coverageRadius = Math.max(preset.preloadDistance, preset.renderDistance + preset.hysteresisMargin)` so that even when the player walks to any corner of their current cell, every object within the largest exit threshold is guaranteed to be inside the cached candidate set!
  - Query `worldSpatialIndex.queryAabb(sceneId, cellMinX - coverageRadius, cellMinZ - coverageRadius, cellMaxX + coverageRadius, cellMaxZ + coverageRadius, reusableBuffer)`.
- **Complexity**:
  - Steady-state frame (same cell): $O(1)$ cache hit, zero grid queries, zero allocations.
  - Cell-crossing frame: $O(C + K)$ spatial hash query once per 32m cell transition.
  - Space: $O(K)$ where $K$ is candidate count.
- **Failure cases**: Expanding from the player's instantaneous position instead of the full cell bounds causes objects near the far edge of the cell to be missed until the next cell transition.

## Scope
- Implement `CandidateSelector` in `src/fe/src/engine/spatial/CandidateSelector.ts`:
  - `update(sceneId, playerX, playerZ, preset, forceRefresh?)`: returns `{ candidates: readonly SpatialObjectRecord[], refreshed: boolean, cell: GridCellCoords, queryDurationMs: number }`.
  - Tracks `lastQueryDurationMs` and refresh count for debug metrics.
  - Invalidates cleanly on scene switch, quality preset switch, or `invalidate()`.

## Out of Scope
- Fine-grained distance culling (`TASK-008`) and frustum culling (`TASK-010`).
- Wiring into R3F `useFrame` (`TASK-011`).

## Dependencies
- `TASK-003` (`DONE`), `TASK-006` (`DONE`).

## Files to Inspect
- `src/fe/src/engine/spatial/graphicsPresets.ts`
- `src/fe/src/engine/spatial/WorldSpatialIndex.ts`
- `src/fe/src/engine/spatial/staticWorldRegistration.ts`

## Expected Files to Create
- `src/fe/src/engine/spatial/CandidateSelector.ts`
- `src/fe/tests/candidate-selector.mjs`

## Expected Files to Modify
- None.

## Implementation Plan
1. Implement `CandidateSelector` holding a pre-allocated `candidates: SpatialObjectRecord[]` buffer and cache keys `(sceneId, cellX, cellZ, qualityId, indexRevision)`.
2. Compute full-cell expanded AABB `[cellX*S - R, cellZ*S - R, (cellX+1)*S + R, (cellZ+1)*S + R]`.
3. Reuse `candidates` array (`candidates.length = 0`) when refreshing to avoid GC churn.
4. Add unit tests verifying corner-of-cell coverage, cache hit when staying inside the same cell, refresh on cell change, quality change, and scene change.

## Input and Output Contracts
- **Inputs**: `(sceneId, playerX, playerZ, preset)`.
- **Outputs**: Readonly candidate slice + `refreshed` boolean + current `GridCellCoords` + `queryDurationMs`.

## Performance Requirements
- Cache-hit frames: `< 0.01ms` and **0 heap allocations**.
- Refresh frames: `< 0.5ms` for Maple City (~100 static objects).

## Edge Cases
- Player walking to extreme corner `(cellX * 32 + 31.99, cellZ * 32 + 31.99)` must still have all objects within `renderDistance + hysteresisMargin` in `candidates`.
- Negative cell transitions (`0 -> -1`).
- Switching graphics quality while standing completely still must trigger refresh.

## Acceptance Criteria
- [ ] Refreshes ONLY on cell change, quality change, scene change, or explicit invalidation.
- [ ] Full-cell coverage invariant holds at all 4 cell corners for the largest exit threshold.
- [ ] Zero allocations on steady-state (non-refresh) frames.
- [ ] Unit tests, lint, format, and build pass.

## Testing Plan
- Unit tests (`node --test tests/candidate-selector.mjs`) testing corner coverage, cache hits, quality switch, scene switch, and negative coordinates.

## Risks and Mitigations
- **Risk**: Mutating `WorldSpatialIndex` after `CandidateSelector` cached results. **Mitigation**: Expose monotonic `revision` counter on `WorldSpatialIndex` so `CandidateSelector` auto-invalidates on index mutation.

## Rollback Strategy
- Delete `src/fe/src/engine/spatial/CandidateSelector.ts` and `tests/candidate-selector.mjs`.

## Definition of Done
- `CandidateSelector` implemented, tested, build/lint/format green, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
