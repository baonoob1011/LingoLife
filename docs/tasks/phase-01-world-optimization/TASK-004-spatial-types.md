# TASK-004 — Spatial Types & Contracts

## Task Metadata
- **Task ID**: TASK-004
- **Task Title**: Define Spatial Primitives, AABB, Cell & Registry Contracts
- **Phase**: Stage 2 — Spatial Foundation
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: S
- **Dependencies**: TASK-001
- **Blocking Conditions**: Required by `TASK-005` and `TASK-009`.

## Objective
Define clean, engine-internal TypeScript interfaces and pure math helpers for world-space AABBs (`WorldAabb`), spatial grid cells (`GridCellCoords`, `CellKey`), indexed static objects (`SpatialObjectRecord`), and visibility state (`VisibilityFlags`, `CullingMetrics`) so all spatial and culling modules share strict, zero-`any` contracts.

## Current State
- `src/fe/src/engine/` currently uses ad-hoc tuple types (`[minX, minZ, maxX, maxZ]` in `world.ts`, `[x, z, side, scale?]` in `CityScene.tsx`, `{ x, z, width, rear, side }` in `buildings.ts`).
- No shared spatial indexing or visibility contract types exist.

## Technical Background
- **Algorithm / Primitives**: Axis-Aligned Bounding Box (`minX, minY, minZ, maxX, maxY, maxZ`) in right-handed Y-up meters; squared point-to-AABB distance `distSqPointToAabb(px, py, pz, aabb)`; cell key formatting `${sceneId}:${cellX}:${cellZ}`.
- **Complexity**: O(1) time and O(1) space per helper; zero heap allocations for math helpers.
- **Trade-offs**: Using plain numeric fields (`minX..maxZ`) instead of `THREE.Box3` inside pure spatial data allows unit testing in Node (`node --test`) without WebGL/DOM overhead while converting cleanly to `THREE.Box3` only inside the frustum culler.
- **Failure cases**: Inverted AABB (`min > max`) or `NaN`/`Infinity` coordinates must be rejected at validation time.

## Scope
- Define types: `SceneKey`, `SpatialObjectCategory` (`"building" | "chunk" | "prop" | "shop-window" | "sign" | "landmark" | "foliage"`), `WorldAabb`, `GridCellCoords`, `SpatialObjectRecord`, `VisibilityReasons`, `CullingMetricsSnapshot`.
- Implement pure math helpers: `isValidAabb(aabb)`, `expandAabb(aabb, margin)`, `distanceSqPointToAabbXZ(px, pz, aabb)`, `distanceSqPointToAabb3D(px, py, pz, aabb)`, `formatCellKey(sceneId, cellX, cellZ)`.

## Out of Scope
- Implementing `WorldSpatialIndex` (`TASK-005`) or `VisibilityRegistry` (`TASK-009`).
- Modifying existing engine components.

## Dependencies
- `TASK-001` (`DONE`).

## Files to Inspect
- `src/fe/src/engine/world.ts`
- `src/fe/src/engine/buildings.ts`
- `src/fe/src/engine/CityScene.tsx`

## Expected Files to Create
- `src/fe/src/engine/spatial/types.ts`
- `src/fe/src/engine/spatial/aabbMath.ts`
- `src/fe/tests/spatial-aabb.mjs`

## Expected Files to Modify
- None.

## Implementation Plan
1. Create `src/fe/src/engine/spatial/types.ts` with all strict TypeScript interfaces and enums/union types (no `any`).
2. Create `src/fe/src/engine/spatial/aabbMath.ts` with zero-allocation point-to-AABB squared distance (2D XZ and 3D), AABB validation, and cell key formatting.
3. Add unit tests in `src/fe/tests/spatial-aabb.mjs` covering interior point (`distSq === 0`), edge/corner points, negative coordinates, and `NaN`/inverted AABB rejection.

## Input and Output Contracts
- **Input**: Numeric world coordinates (`x, y, z`) and `WorldAabb`.
- **Output**: Finite non-negative squared distances, boolean validation results, deterministic string `CellKey`.
- **Error Handling**: `isValidAabb` returns `false` on `NaN`, `±Infinity`, or `min > max`.

## Performance Requirements
- Zero object allocations in `distanceSqPointToAabbXZ` and `distanceSqPointToAabb3D`.

## Edge Cases
- Point strictly inside AABB returns `0`.
- Negative world coordinates (Maple Street spans `x ∈ [-23.8, 71.4], z ∈ [-48.495, 16.165]`).
- Zero-thickness planar objects (e.g., `<Sign>` plane) where `minZ === maxZ` must be valid (`min <= max`).

## Acceptance Criteria
- [ ] Strict TypeScript types compile with `tsc --noEmit` and zero `any`.
- [ ] `distanceSqPointToAabbXZ` and `distanceSqPointToAabb3D` return exact squared distances for inside, face, edge, and corner points.
- [ ] `isValidAabb` rejects `NaN`, `Infinity`, and `min > max`, while accepting degenerate planes (`min === max`).
- [ ] Unit tests, lint, format, and build pass.

## Testing Plan
- Unit tests (`node --test tests/spatial-aabb.mjs`).

## Risks and Mitigations
- **Risk**: Mixing 2D XZ vs 3D distance semantics inconsistently. **Mitigation**: Name helpers explicitly (`XZ` vs `3D`) and document usage in JSDoc.

## Rollback Strategy
- Delete `src/fe/src/engine/spatial/types.ts`, `aabbMath.ts`, and `tests/spatial-aabb.mjs`.

## Definition of Done
- Types & math helpers implemented, tested, linted, formatted, and `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
