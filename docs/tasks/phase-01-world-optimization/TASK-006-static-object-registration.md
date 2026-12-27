# TASK-006 — Static World Object Registration

## Task Metadata
- **Task ID**: TASK-006
- **Task Title**: Register Static World Objects (Buildings, Chunks, Props, Landmarks)
- **Phase**: Stage 2 — Spatial Foundation
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-005
- **Blocking Conditions**: Required by `TASK-007`.

## Objective
Build a deterministic static world registration builder that populates `WorldSpatialIndex` for the outdoor `"maple-street"` scene from existing frontend metadata (`buildings.ts`, `world.ts` / `maple.json`, `city/index.json`, and South District bounds in `southExtension.ts`) **without modifying any existing building coordinates** and without duplicating legacy Maple buildings.

## Current State
- `src/fe/src/engine/buildings.ts`: defines `registry` (35 buildings with `x, z, width, rear, side`).
- `src/fe/src/engine/world.ts:3–6` retains 12 Maple chunks after filtering vehicles. `WorldApp.tsx:234–239` skips six `/interiors/` entries, leaving six exterior chunks with declared bounding boxes.
- `src/fe/src/engine/city.ts` (`city/index.json`): defines 4 `cells` containing 29 `lots` (`Shop0..Shop28`) and 25 `props` (`16 Light`, `8 Bench`, `1 BusStop`), plus 29 `sites` (for `<Sign>`).
- `src/fe/src/engine/County.tsx:197–247,380–397` always mounts `OpenedSouthGate` outdoors. The church group and park use separate distance hysteresis.

## Technical Background
- **Algorithm**: Compute conservative world-space AABBs once at scene initialization from existing FE coordinate data (no per-frame `Box3.setFromObject` traversal!), assign stable deterministic IDs (`building:<id>`, `chunk:<locationId>`, `prop:<cell>:<index>`, `sign:<siteId>`, `landmark:<name>`), and register each into `WorldSpatialIndex`.
- **Complexity**: $O(N \cdot \bar{M})$ once on startup/scene load; record count and timing depend on registration granularity and remain unmeasured.
- **Trade-offs**: Footprints and collision rectangles are available in source. They do not establish mesh extents or safe height padding. Verify transformed geometry bounds before relying on conservative boxes for culling.
- **Failure cases**: Missing height bounds (`minY/maxY`) causing tall buildings (`GrandCathedral`, `Hilton`) to be frustum-culled while their roof is still visible.

## Scope
- Create a pure registration module `registerOutdoorStaticWorld(index: WorldSpatialIndex)` that indexes:
  1. All 29 `city/index.json` building lots (from `buildings.ts` footprint `x ± width/2`, `min(z, rear)..max(z, rear)` + conservative height).
  2. All 6 Maple Street legacy outdoor `chunks` (using `maple.json` `boundingBox`).
  3. All 25 street props (`Light`, `Bench`, `BusStop`) with conservative AABBs.
  4. Non-branded `<Sign>` entries and `<ShopWindow>` entries.
  5. South District procedural landmarks (`OpenedSouthGate`, `ChurchPrecinctFence`, `CathedralChristmasAlley`, `GrandCathedral`, `EuropeanRoyalPark`) using the region and collision definitions in `southExtension.ts` as starting points. These are not exact rendered mesh bounds; see the TASK-001 audit.
- Keep all existing coordinates untouched.

## Out of Scope
- Modifying `CityScene.tsx` or `County.tsx` rendering visibility yet (`TASK-011`).
- Indexing dynamic vehicles, NPCs, or remote players (`TASK-012`).
- Moving building coordinates to backend.

## Dependencies
- `TASK-005` (`DONE`).

## Files to Inspect
- `src/fe/src/engine/buildings.ts`
- `src/fe/src/engine/world.ts`
- `src/fe/src/engine/city.ts`
- `src/fe/src/engine/southExtension.ts`
- `src/fe/src/engine/CityScene.tsx`
- `src/fe/src/engine/County.tsx`

## Expected Files to Create
- `src/fe/src/engine/spatial/staticWorldRegistration.ts`
- `src/fe/tests/static-world-registration.mjs`

## Expected Files to Modify
- None.

## Implementation Plan
1. Extract pure AABB computation helpers for building footprints (`x, z, width, rear`), Maple chunks (`boundingBox`), props, signs, and South District landmarks.
2. Implement `buildOutdoorStaticRecords()` and `registerOutdoorStaticWorld(index)` with unique deterministic IDs and conservative vertical bounds (`maxY` tuned for tall landmarks like `GrandCathedral`).
3. Verify zero duplicate IDs and valid finite AABBs for every registered record.
4. Add unit tests verifying all 29 lots + 6 Maple chunks + 25 props + South District landmarks are indexed and retrievable at their real coordinates.

## Input and Output Contracts
- **Input**: `WorldSpatialIndex` instance.
- **Output**: Count and list of registered `SpatialObjectRecord`s for scene `"maple-street"`.
- **Data Ownership**: Read-only consumer of `buildings.ts`, `world.ts`, `city.ts`, `southExtension.ts`.

## Performance Requirements
- Full registration completes in `< 5ms` once at startup; never runs per frame.

## Edge Cases
- Buildings where `rear < z` vs `rear > z` (depending on `side = ±1`) must normalize `minZ = Math.min(z, rear)`, `maxZ = Math.max(z, rear)`.
- Tall landmarks (`GrandCathedral`, `Hilton`) must have conservative `maxY` (e.g., `28m–35m`) so spires/roofs aren't frustum-culled when looking up.

## Acceptance Criteria
- [ ] All 29 city lots, 6 Maple outdoor chunks, 25 street props, and South District landmarks register cleanly with valid finite AABBs.
- [ ] Zero duplicate IDs; no legacy Maple building is double-counted.
- [ ] Existing frontend JSON and coordinate files remain 100% unmodified.
- [ ] Unit tests, lint, format, and build pass.

## Testing Plan
- Unit tests (`node --test tests/static-world-registration.mjs`): verify counts, AABB validity, lookup around default spawn `(-4.356, -3.65)` and South Cathedral coordinates, and zero duplicates.

## Risks and Mitigations
- **Risk**: Underestimated AABB height for tall custom buildings. **Mitigation**: Use conservative vertical padding and verify visually during `TASK-011`/`TASK-019`.

## Rollback Strategy
- Delete `src/fe/src/engine/spatial/staticWorldRegistration.ts` and `src/fe/tests/static-world-registration.mjs`.

## Definition of Done
- Registration builder implemented, verified against real FE world data, tested, and `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
