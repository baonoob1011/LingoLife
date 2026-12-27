# TASK-016 — Minimap Capture Compatibility

## Task Metadata
- **Task ID**: TASK-016
- **Task Title**: Preserve Complete Top-Down Minimap Capture with Culling Override
- **Phase**: Stage 4 — World Integration
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-011
- **Blocking Conditions**: None (can run in parallel with `TASK-014`, `TASK-015`).

## Objective
Integrate `MapCaptureService.tsx` with `VisibilityRegistry` (`beginMinimapCapture()` / `endMinimapCapture()`) so the offscreen top-down `OrthographicCamera` minimap and WorldMap capture renders 100% of static city buildings and landmarks cleanly regardless of the player's current position, camera yaw, or graphics preset, while guaranteeing restoration even if WebGL capture throws an error.

## Current State
- `src/fe/src/engine/map/MapCaptureService.tsx` (L39–147):
  - Captures the live `scene` using an `OrthographicCamera` at `(centerX, 180, centerZ)`. The initial 2400ms timer is scheduled when no cached capture exists or world bounds changed. Explicit `requestMapRecapture()` is debounced at 120ms.
  - Temporarily hides `obj.userData?.mapExclude` objects and restores them in `finally`.
  - **Gap**: The live scene already mounts only nearby lots, Maple chunks and some landmarks. A visibility override cannot restore objects that are unmounted or never loaded. See the source audit in [ARCHITECTURE.md](./ARCHITECTURE.md).

## Technical Background
- **Algorithm**:
  - Inside `MapCaptureService.tsx` capture function:
    ```text
    visibilityRegistry.beginMinimapCapture()
    try {
      // existing mapExclude hiding + neutral lighting + gl.render(scene, ortho) + readRenderTargetPixels
    } finally {
      // existing mapExclude + fog + background restore
      visibilityRegistry.endMinimapCapture()
    }
    ```
  - Before claiming a complete capture, establish how all required static assets will be available for capture, including distance-gated components. A registry alone cannot reveal unmounted objects. Preserve intentional gameplay and map exclusions.
  - `beginMinimapCapture()` temporarily forces `effectiveVisible = true` for all registered static objects where `gameplayVisible && sceneVisible` (respecting `userData.mapExclude`, which `MapCaptureService` hides immediately after).
  - `endMinimapCapture()` restores exact pre-capture distance/frustum visibility state before the next frame draws to the screen.
- **Complexity**: $O(N_{static})$ once per map capture (only runs once at startup and when user clicks `Refresh 3D` — zero per-frame cost!).
- **Failure cases**: If `MapCaptureService` hides `mapExclude` *before* `beginMinimapCapture()`, `beginMinimapCapture()` could re-show an excluded object — **order matters**: call `beginMinimapCapture()` FIRST, then apply `mapExclude` hiding, and restore `mapExclude` before `endMinimapCapture()`!

## Scope
- Update `src/fe/src/engine/map/MapCaptureService.tsx` to wrap offscreen capture with `visibilityRegistry.beginMinimapCapture()` / `endMinimapCapture()` in `try / finally`.
- Ensure `Low` graphics preset (`renderDistance = 45m`) still produces a complete full-city minimap and WorldMap texture.
- Add unit tests verifying capture order and guaranteed restore on thrown error.

## Out of Scope
- Changing minimap UI (`MiniMap.tsx`), `WorldMap.tsx` layout, or capture resolution (`1536×1536`).
- Capturing dynamic vehicles/NPCs/remote players (intentionally excluded via `mapExclude`).

## Dependencies
- `TASK-011` (`DONE`).

## Files to Inspect
- `src/fe/src/engine/map/MapCaptureService.tsx`
- `src/fe/src/engine/culling/VisibilityRegistry.ts`
- `src/fe/src/engine/culling/worldCullingRuntime.ts`

## Expected Files to Create
- `src/fe/tests/minimap-culling-compat.mjs`

## Expected Files to Modify
- `src/fe/src/engine/map/MapCaptureService.tsx`

## Implementation Plan
1. Import `worldCullingRuntime.visibilityRegistry` in `MapCaptureService.tsx`.
2. Call `visibilityRegistry.beginMinimapCapture()` at the start of capture (before `mapExclude` traversal).
3. Call `visibilityRegistry.endMinimapCapture()` inside the `finally` block so exceptions never leave culling stuck disabled.
4. Add unit test `src/fe/tests/minimap-culling-compat.mjs` simulating capture success and capture exception paths.
5. Manually verify minimap & `M` WorldMap capture at `Low` preset while facing away from downtown, and click `Refresh 3D`.

## Input and Output Contracts
- **Inputs**: Live `THREE.Scene` + `VisibilityRegistry`.
- **Outputs**: Complete top-down minimap/WorldMap texture with zero missing static buildings and zero post-capture visibility leaks.

## Performance Requirements
- Zero per-frame cost; override runs strictly during the one-shot offscreen capture.

## Edge Cases
- WebGL context loss or `readRenderTargetPixels` failure throws inside `try` → `finally` still restores `endMinimapCapture()`.
- `userData.mapExclude` objects (`Sky`, `Residents`, `Traffic`, `RemotePlayers`, `LocalPlayerSync`) remain excluded from the minimap.
- Nighttime `Office_lights` (hidden during daytime via `gameplayVisible = false`) remain hidden during daytime capture.

## Acceptance Criteria
- [ ] Minimap and WorldMap (`M`) show all 35 buildings and South District landmarks even on `Low` preset (`45m` render distance).
- [ ] Clicking `Refresh 3D` in `WorldMap` captures a complete map and immediately restores culling afterward.
- [ ] Throwing an error during capture still restores exact pre-capture visibility state.
- [ ] Unit tests, build, lint, and format pass.

## Testing Plan
- Unit tests (`node --test tests/minimap-culling-compat.mjs`).
- Manual browser verification on `Low` preset + `Refresh 3D`.

## Risks and Mitigations
- **Risk**: `CityScene` unmounted far `Batch` groups wouldn't exist in `scene` during capture. **Mitigation**: Because `TASK-011` uses `VisibilityRegistry` (`visible = false`) for static groups rather than unmounting them from React, all static geometry stays attached in the scene graph and is instantly visible during the `beginMinimapCapture()` pass!

## Rollback Strategy
- Revert `MapCaptureService.tsx` and delete `tests/minimap-culling-compat.mjs`.

## Definition of Done
- Minimap capture compatibility verified on `Low` preset and error path, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
