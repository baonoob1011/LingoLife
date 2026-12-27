# TASK-011 — Centralized Culling Loop & Static Scene Integration

## Task Metadata
- **Task ID**: TASK-011
- **Task Title**: Integrate Single Centralized Culling `useFrame` Loop into Outdoor World
- **Phase**: Stage 3 — Rendering
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: L
- **Dependencies**: TASK-002, TASK-008, TASK-010
- **Blocking Conditions**: **MUST NOT START until `TASK-002` (Performance Baseline) is `DONE`**. Blocks `TASK-012` through `TASK-018`.

## Objective
Wire `WorldSpatialIndex`, `CandidateSelector`, `DistanceCuller`, `FrustumCuller`, and `VisibilityRegistry` into a single centralized R3F `useFrame` controller (`WorldCullingController`) running immediately after `Walk` (`priority = 0`), attach static world groups (`CityScene`, legacy Maple `<Model>` chunks, and `County` South District landmarks) to `VisibilityRegistry`, and eliminate unnecessary per-1m React re-renders and render-body `scene.traverse` calls.

## Current State
- `src/fe/src/WorldApp.tsx`:
  - Rounds `onMove` X/Z to a 1 m cell string. A changed value can re-render the root. County and CityScene have 10 m and 8 m memo comparators respectively.
  - `<Model>` (L75–91) is memoized by path and traverses its scene on its own render. It does not traverse on every root render.
  - Hardcodes `range = [54, 80, 111, 149][quality]`.
- `src/fe/src/engine/CityScene.tsx`:
  - Re-filters 4 coarse cells every 8m and rebuilds `InstancedMesh` matrices in `<Batch>` `useLayoutEffect`.
- `src/fe/src/engine/County.tsx`:
  - Always mounts `OpenedSouthGate` outdoors. The church group and park use 18/32 m and 24/38 m enter/exit thresholds against their respective rectangles.

## Technical Background
- **Algorithm**:
  1. On outdoor mount, initialize singleton/context `WorldCullingRuntime` (`WorldSpatialIndex`, `CandidateSelector`, `DistanceCuller`, `FrustumCuller`, `VisibilityRegistry`, mutable `cullingMetrics` ref) and run `registerOutdoorStaticWorld(index)` once.
  2. Each static group (`<Model>` Maple chunk, multi-mesh building `<group>`, South District landmark `<group>`, `<Sign>`, `<ShopWindow>`) registers its `THREE.Group` ref with `VisibilityRegistry` via `useLayoutEffect` (attaching on mount, detaching on unmount — **zero** per-object `useFrame` callbacks!).
  3. One `<WorldCullingController quality={quality} active={!visit} />` runs a single `useFrame` after all camera/pose writers (priority 0 follows Walk at -1 but shares order with other callbacks):
     - Reads the logical avatar pose for distance and the camera for frustum tests. Resolve pose ownership during reconciliation and vehicle use; the third-person camera is offset.
     - Runs `CandidateSelector.update(...)` → `DistanceCuller.evaluate(...)` → `FrustumCuller.updateFromCamera(camera)` + `FrustumCuller.evaluate(...)`.
     - Updates mutable `cullingMetrics` ref with `spatialQueryMs`, `cullingUpdateMs`, `indexedCount`, `candidateCount`, `distanceCulledCount`, `frustumCulledCount`, `visibleCount`.
  4. Replace `WorldApp.tsx`'s `range` array with `getGraphicsPreset(quality).renderDistance`, sync `fog` far range smoothly with preset, and move `<Model>` shadow setup into `useLayoutEffect`.
- **Complexity**: $O(K)$ per frame in one tight loop; $O(1)$ React renders during normal movement.
- **Failure cases**: Mounting `<WorldCullingController>` while inside an interior (`visit` truthy) could cull interior meshes if not guarded by `active={!visit}`.

## Scope
- Create `WorldCullingRuntime` & `WorldCullingController` (`src/fe/src/engine/culling/WorldCullingController.tsx`).
- Attach outdoor static groups in `WorldApp.tsx` (6 Maple `<Model>` chunks), `CityScene.tsx` (multi-mesh building groups, `<ShopWindow>`, `<Sign>`), and `County.tsx` (South District landmark groups) to `VisibilityRegistry`.
- Fix `<Model>` render-body `scene.traverse` → `useLayoutEffect`.
- Reduce `WorldApp.tsx` React `onMove` re-renders (only update coarse UI district state when district/cell actually changes, not every 1m if unnecessary, while keeping `Guide`/`MiniMap` functional).
- Preserve all existing building coordinates and indoor `visit` behavior.

## Out of Scope
- Dynamic objects (`Vehicles`, `Residents`, `RemotePlayers` → `TASK-012`).
- Off-camera shadow caster optimization (`TASK-013`).
- `MapCaptureService` override (`TASK-016` — note: test minimap explicitly after `TASK-016`).
- Settings UI & Debug Overlay UI (`TASK-017`, `TASK-018`).

## Dependencies
- `TASK-002` (`DONE`), `TASK-008` (`DONE`), `TASK-010` (`DONE`).

## Files to Inspect
- `src/fe/src/WorldApp.tsx`
- `src/fe/src/engine/CityScene.tsx`
- `src/fe/src/engine/County.tsx`
- `src/fe/src/engine/Walk.tsx`
- `src/fe/src/engine/spatial/graphicsPresets.ts`
- `src/fe/src/engine/spatial/staticWorldRegistration.ts`
- `src/fe/src/engine/culling/DistanceCuller.ts`
- `src/fe/src/engine/culling/FrustumCuller.ts`
- `src/fe/src/engine/culling/VisibilityRegistry.ts`

## Expected Files to Create
- `src/fe/src/engine/culling/worldCullingRuntime.ts`
- `src/fe/src/engine/culling/WorldCullingController.tsx`

## Expected Files to Modify
- `src/fe/src/WorldApp.tsx` (mount `WorldCullingController`, use `getGraphicsPreset`, fix `<Model>` `useLayoutEffect`, attach Maple chunk refs)
- `src/fe/src/engine/CityScene.tsx` (attach static building/sign/window groups to `VisibilityRegistry`)
- `src/fe/src/engine/County.tsx` (wrap South District landmarks with `VisibilityRegistry` refs)

## Implementation Plan
1. Create `worldCullingRuntime.ts` exporting the shared runtime singleton (index, selector, distanceCuller, frustumCuller, visibilityRegistry, mutable metrics).
2. Create `WorldCullingController.tsx` with a single `useFrame` (priority `0`) guarded by `active`.
3. Update `WorldApp.tsx` `<Model>` to configure shadows in `useLayoutEffect` and register its `<group>` ref with `VisibilityRegistry`.
4. Update `CityScene.tsx` and `County.tsx` static groups to register/unregister their `<group>` refs in `useLayoutEffect`.
5. Verify zero React `setState` calls inside `useFrame`, zero per-static-object `useFrame` hooks, and smooth indoor/outdoor transitions.

## Input and Output Contracts
- **Inputs**: Active `quality` preset, `active: boolean` (`!visit`), R3F `camera`.
- **Outputs**: Synchronized `Object3D.visible` across all registered static world groups + live `cullingMetrics` ref.

## Performance Requirements
- Centralized culling update `< 0.5ms/frame` on `Medium` preset.
- Zero per-frame React re-renders and zero per-frame object allocations inside `WorldCullingController`.

## Edge Cases
- Entering/exiting a building (`visit` toggles) must cleanly pause culling indoors and force candidate refresh on returning outdoors.
- `Streets` and `Sky` remain exempt from frustum culling (`frustumCulled={false}`).
- `Office_lights` night-only gameplay visibility in `County.tsx` must be controlled via `gameplayVisible` or remain untouched by culling.

## Acceptance Criteria
- [ ] Single centralized `useFrame` loop updates candidate selection, distance culling, and frustum culling after `Walk`.
- [ ] Turning the camera 180° hides behind-camera buildings/landmarks and measurably reduces `gl.info.render.calls`.
- [ ] Zero React `setState` calls inside the culling loop.
- [ ] `<Model>` no longer calls `scene.traverse` in render body.
- [ ] Entering and exiting buildings works with zero visual artifacts.
- [ ] `npm run build`, `npm run lint`, `npm run format`, and existing tests pass.

## Testing Plan
- Unit tests for `worldCullingRuntime` lifecycle (init, outdoor tick, indoor pause, quality switch).
- Manual browser verification: walk along Maple Street, spin camera 360°, enter/exit Juniper Coffee and CGV Cinema, confirm no missing buildings in view.

## Risks and Mitigations
- **Risk**: Multi-mesh `Batch` reusing the same GLB `scene` object if `items.length > 1`. **Mitigation**: Attach visibility to the outer `<group>` wrapper per unique building lot ID.
- **Risk**: Minimap capture missing culled buildings until `TASK-016` lands. **Mitigation**: `TASK-016` runs immediately in the next wave; track explicitly in `TASK_TRACKER.md`.

## Rollback Strategy
- Revert edits to `WorldApp.tsx`, `CityScene.tsx`, `County.tsx` and delete `worldCullingRuntime.ts` + `WorldCullingController.tsx`.

## Definition of Done
- Centralized loop live, verified in browser, tests/lint/format/build green, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
