# TASK-009 — Visibility Ownership Registry (`VisibilityRegistry`)

## Task Metadata
- **Task ID**: TASK-009
- **Task Title**: Multi-Reason Visibility Ownership Registry
- **Phase**: Stage 3 — Rendering
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-001, TASK-004
- **Blocking Conditions**: Required by `TASK-010`, `TASK-011`, `TASK-013`, `TASK-016`.

## Objective
Implement `VisibilityRegistry` as the single authoritative owner of `Object3D.visible` for registered static world groups, combining `gameplayVisible`, `sceneVisible`, `distanceVisible`, `frustumVisible`, `shadowRequired`, and `minimapCaptureOverride` without ever overwriting gameplay visibility.

## Current State
- `Object3D.visible` is currently toggled ad-hoc across `Streets` (`CityScene.tsx` L266), `MapCaptureService.tsx` (L56–63), `Vehicles.tsx`, `Residents.tsx`, and `RemotePlayers.tsx`.
- No unified ownership model exists for static world groups.

## Technical Background
- **Algorithm**: Store a flat `Map<string, VisibilityEntry>` mapping `objectId` → `{ target: Object3D | null, gameplayVisible, sceneVisible, distanceVisible, frustumVisible, shadowRequired, effectiveVisible }`.
- Recompute `effectiveVisible` only when one of the flags changes:
  ```text
  nextVisible =
    entry.gameplayVisible
    && entry.sceneVisible
    && (minimapCaptureActive || (entry.distanceVisible && (entry.frustumVisible || entry.shadowRequired)))
  ```
- Only write `entry.target.visible = nextVisible` when `nextVisible !== entry.effectiveVisible` (avoids redundant property writes).
- **Complexity**: $O(1)$ per flag update; $O(N)$ only when `beginMinimapCapture()` / `endMinimapCapture()` toggles global override.
- **Failure cases**: Calling `beginMinimapCapture()` without a matching `endMinimapCapture()` (e.g., if `gl.render` throws) would leave culling permanently disabled — mitigated by `try { ... } finally { registry.endMinimapCapture(); }` and a reference-counted capture depth.

## Scope
- Implement `VisibilityRegistry` in `src/fe/src/engine/culling/VisibilityRegistry.ts`:
  - `attachObject(id, object3d, initialGameplayVisible?)` & `detachObject(id)`.
  - `setGameplayVisible(id, visible)` (strictly owned by gameplay/time-of-day, e.g. night-only lights).
  - `setSceneVisible(id, visible)`.
  - `setDistanceVisible(id, visible)`.
  - `setFrustumVisible(id, visible)`.
  - `setShadowRequired(id, required)`.
  - `beginMinimapCapture()` / `endMinimapCapture()` (re-entrant counter, always restores previous effective visibility).
  - `getSummary()` for debug metrics (`total`, `visible`, `distanceCulled`, `frustumCulled`, `shadowKept`).

## Out of Scope
- Modifying `MapCaptureService.tsx` (`TASK-016`) or `CityScene.tsx` (`TASK-011`).
- Managing dynamic NPC/vehicle visibility (`TASK-012`).

## Dependencies
- `TASK-001` (`DONE`), `TASK-004` (`DONE`).

## Files to Inspect
- `src/fe/src/engine/spatial/types.ts`
- `src/fe/src/engine/map/MapCaptureService.tsx`
- `src/fe/src/engine/CityScene.tsx`

## Expected Files to Create
- `src/fe/src/engine/culling/VisibilityRegistry.ts`
- `src/fe/tests/visibility-registry.mjs`

## Expected Files to Modify
- None.

## Implementation Plan
1. Create `VisibilityRegistry` accepting a minimal `{ visible: boolean }` target interface (works with both `THREE.Object3D` and lightweight test doubles in Node).
2. Implement each visibility setter with dirty-checked `applyEffectiveVisibility(entry)`.
3. Implement re-entrant `minimapCaptureDepth` counter for `beginMinimapCapture()` / `endMinimapCapture()`.
4. Ensure `gameplayVisible === false` is **never** overridden even during minimap capture (e.g., `Office_lights` during daytime stays hidden!).
5. Write unit tests in `src/fe/tests/visibility-registry.mjs`.

## Input and Output Contracts
- **Inputs**: Object ID, `{ visible: boolean }` target, reason-specific boolean setters.
- **Outputs**: Synchronized `target.visible` boolean + diagnostic summary counts.

## Performance Requirements
- $O(1)$ per flag update; zero allocations during culling ticks.

## Edge Cases
- Object hidden by gameplay (`gameplayVisible = false`) MUST remain hidden even when `distanceVisible = true`, `frustumVisible = true`, or `minimapCaptureOverride = true`.
- Object outside frustum (`frustumVisible = false`) but `shadowRequired = true` and `distanceVisible = true` remains visible so its shadow doesn't vanish on screen.
- Nested/error-thrown `beginMinimapCapture()` / `endMinimapCapture()` safely restores exact prior visibility.
- Detaching an object on unmount cleans up its entry without mutating disposed objects.

## Acceptance Criteria
- [ ] Culling flags never overwrite `gameplayVisible` or `sceneVisible`.
- [ ] `shadowRequired` preserves off-camera shadow casters within distance.
- [ ] `beginMinimapCapture()` / `endMinimapCapture()` restores exact pre-capture state even after exceptions.
- [ ] Unit tests, lint, format, and build pass.

## Testing Plan
- Unit tests (`node --test tests/visibility-registry.mjs`) verifying full truth table of all 6 visibility flags.

## Risks and Mitigations
- **Risk**: External code mutating `object.visible` directly behind `VisibilityRegistry`'s back. **Mitigation**: Document ownership rule in `ARCHITECTURE.md` and audit during `TASK-011` and `TASK-021`.

## Rollback Strategy
- Delete `src/fe/src/engine/culling/VisibilityRegistry.ts` and `tests/visibility-registry.mjs`.

## Definition of Done
- `VisibilityRegistry` implemented, truth-table unit-tested, build/lint/format green, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
