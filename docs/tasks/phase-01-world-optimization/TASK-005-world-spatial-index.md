# TASK-005 — Static World Spatial Hash Grid (`WorldSpatialIndex`)

## Task Metadata
- **Task ID**: TASK-005
- **Task Title**: Implement Static World Spatial Hash Grid
- **Phase**: Stage 2 — Spatial Foundation
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-004
- **Blocking Conditions**: Required by `TASK-006`.

## Objective
Implement a reusable, scene-aware static Spatial Hash Grid (`WorldSpatialIndex`) with a configurable `32m` default cell size that indexes static world objects by world-space AABB, supports objects spanning multiple cells, deduplicates query results, and avoids full-world scans during normal movement.

## Current State
- `src/fe/src/engine/CityScene.tsx` currently scans 4 coarse cells (`47.6m × 32.33m`) and filters every prop/site linearly via `Math.hypot` every 8m.
- No reusable Spatial Hash Grid exists in `src/fe/src/engine/`.

## Technical Background
- **Algorithm**: Uniform 2D XZ Spatial Hash Grid partitioned by `sceneId`:
  - `cellX = Math.floor(x / cellSize)`, `cellZ = Math.floor(z / cellSize)` (`Math.floor` guarantees uniform cell width across negative coordinates).
  - Each static object with AABB `[minX, maxX] × [minZ, maxZ]` is inserted into every cell `(cx, cz)` for `cx ∈ [floor(minX/cellSize), floor(maxX/cellSize)]` and `cz ∈ [floor(minZ/cellSize), floor(maxZ/cellSize)]`.
  - Region queries iterate only intersecting cells `[minCellX..maxCellX] × [minCellZ..maxCellZ]` and deduplicate objects spanning multiple cells using a reusable `Set<string>` or stamp counter (`queryEpoch`).
- **Complexity**:
  - Single-cell lookup: Average $O(1)$.
  - Object registration/removal: $O(M)$ where $M$ is the number of cells intersected by the object's AABB.
  - Region query: $O(C + K)$ where $C$ is queried cell count and $K$ is candidate entries in those cells (independent of total world size $N$ when $C \ll \text{total cells}$).
  - Space: $O(\sum M_i)$ across indexed static objects.
- **Trade-offs**: Uniform grid excels for evenly distributed city blocks and props; very huge landmarks (e.g., `GrandCathedral` or `EuropeanRoyalPark`) span several cells, which is handled cleanly via deduplication.
- **Failure cases**: Using `Math.trunc` instead of `Math.floor` breaks negative coordinates (`[-32, 32)` collapses into cell 0). Failing to clean up empty cell buckets leaks memory on scene unload.

## Scope
- Implement `WorldSpatialIndex` class in `src/fe/src/engine/spatial/WorldSpatialIndex.ts`:
  - Configurable `cellSize` (default `32`).
  - `register(record: SpatialObjectRecord)` (validates AABB, inserts into all covered cells, tracks object's cell list for O(M) removal).
  - `unregister(id: string)` (removes from all covered cells and deletes empty cell buckets).
  - `clearScene(sceneId: SceneKey)` and `clearAll()`.
  - `queryAabb(sceneId: SceneKey, minX: number, minZ: number, maxX: number, maxZ: number, out?: SpatialObjectRecord[]): SpatialObjectRecord[]` (deduplicated via monotonic query epoch or reusable `Set`).
  - `worldToCell(x: number, z: number): GridCellCoords`.
  - Diagnostic counters: `getIndexedCount(sceneId?)`, `getCellCount(sceneId?)`.

## Out of Scope
- Registering actual `CityScene` / `County` objects (`TASK-006`).
- Broad-phase candidate refresh triggers (`TASK-007`).
- Distance/frustum culling (`TASK-008`, `TASK-010`).
- Dynamic vehicle/NPC indexing (`TASK-012`).

## Dependencies
- `TASK-004` (`DONE`).

## Files to Inspect
- `src/fe/src/engine/spatial/types.ts`
- `src/fe/src/engine/spatial/aabbMath.ts`

## Expected Files to Create
- `src/fe/src/engine/spatial/WorldSpatialIndex.ts`
- `src/fe/tests/world-spatial-index.mjs`

## Expected Files to Modify
- None.

## Implementation Plan
1. Create `WorldSpatialIndex` storing `Map<CellKey, Set<SpatialObjectRecord>>`, `Map<string, { record: SpatialObjectRecord; cells: CellKey[] }>`, and per-scene tracking.
2. Implement `worldToCell` using `Math.floor(coord / cellSize)`.
3. Implement `register` (reject invalid AABB, replace cleanly if duplicate ID re-registered).
4. Implement `queryAabb` supporting an optional pre-allocated output array `out` to avoid per-query GC allocations, deduplicating multi-cell objects via a monotonic `queryEpoch` or reusable `Set`.
5. Implement `unregister`, `clearScene`, `clearAll` with empty-bucket pruning.
6. Write thorough unit tests in `src/fe/tests/world-spatial-index.mjs`.

## Input and Output Contracts
- **Inputs**: `SpatialObjectRecord` with valid `WorldAabb`, `sceneId`, unique `id`.
- **Outputs**: Deduplicated array of `SpatialObjectRecord` intersecting the query AABB in the requested scene.
- **Error Handling**: Throws descriptive error on invalid `cellSize <= 0` or invalid AABB (`NaN`/`Infinity`/`min > max`).

## Performance Requirements
- `queryAabb` with a caller-provided `out` array must perform zero per-object allocations.
- Must not scan objects in unrelated scenes or cells outside `[minCellX..maxCellX] × [minCellZ..maxCellZ]`.

## Edge Cases
- Negative coordinates (`-0.01`, `-32.0`, `-48.495`).
- Large building/park spanning 4–9 cells returned **exactly once**.
- Object lying exactly on cell boundary (`x = 32.0` or `x = -32.0`).
- Re-registering an existing `id` updates cells without leaving stale references.
- Unregistering non-existent `id` is a safe no-op.
- Scene isolation: objects in `"cafe"` never returned when querying `"maple-street"`.

## Acceptance Criteria
- [ ] Default `cellSize` is `32` meters and configurable.
- [ ] Negative coordinates map accurately via `Math.floor`.
- [ ] Large multi-cell AABBs register in all covered cells and query results contain zero duplicates.
- [ ] `unregister` and `clearScene` remove empty cell buckets cleanly.
- [ ] Scene isolation is strictly enforced.
- [ ] Unit tests, lint, format, and build pass.

## Testing Plan
- Unit tests (`node --test tests/world-spatial-index.mjs`) covering all edge cases above plus a 1,000-object grid query correctness test comparing against brute-force AABB intersection.

## Risks and Mitigations
- **Risk**: Returning a shared internal array that callers accidentally mutate. **Mitigation**: Either write into caller-owned `out` array or return a fresh array when `out` is omitted.

## Rollback Strategy
- Delete `src/fe/src/engine/spatial/WorldSpatialIndex.ts` and `src/fe/tests/world-spatial-index.mjs`.

## Definition of Done
- `WorldSpatialIndex` implemented, 100% unit-tested, build/lint/format green, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
