# TASK-015 — Portal & E-Key Interaction Safety

## Task Metadata
- **Task ID**: TASK-015
- **Task Title**: Verify & Guard Portal, Building Entrance & E-Key Interaction Safety
- **Phase**: Stage 4 — World Integration
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: S
- **Dependencies**: TASK-011
- **Blocking Conditions**: None (can run in parallel with `TASK-014`, `TASK-016`).

## Objective
Guarantee that static spatial culling and frustum culling never break building entrances (`entrance(x, z)`), `[E]` prompt resolution, indoor/outdoor scene transitions, NPC interactions, or multiplayer `SCENE_TRANSITION_REQUEST` syncing.

## Current State
- `src/fe/src/engine/Portals.tsx` resolves actions via pure coordinate checks (`entrance(x, z)`, `room.exit`, `room.talk`, `focusedCafeObject`, `focusedGasObject`).
- `src/fe/src/engine/LocalPlayerSync.tsx` observes `usePortal((s) => s.visit)` and sends `SCENE_TRANSITION_REQUEST` on enter/exit.
- `WorldApp.tsx` unmounts outdoor world and pauses `WorldCullingController` when `visit` is truthy.

## Technical Background
- **Why needed**: Players frequently stand right at a doorway (sometimes looking sideways or slightly away), press `E` to enter, and later exit back to `visit.back`. Culling must never suppress the doorway prompt or leave outdoor buildings invisible for even 1 frame upon exiting an interior!
- **Failure cases**: Exiting a building restores `camera.position` to `visit.back` — if `WorldCullingController` doesn't force-refresh candidates on the first outdoor frame after `visit` clears, nearby buildings could be hidden until the player moves.

## Scope
- Verify `Portals.tsx` has zero dependency on `Object3D.visible` or `VisibilityRegistry`.
- Verify that transitioning `visit: building -> undefined` immediately triggers a forced candidate + distance + frustum refresh on the first frame back outdoors (in `WorldCullingController`, if needed).
- Add automated regression tests for portal detection across all 35 buildings regardless of `VisibilityRegistry` state.

## Out of Scope
- Modifying backend `SceneTransition` or `WorldBootstrapRunner`.
- Changing doorway coordinates or trigger radii.

## Dependencies
- `TASK-011` (`DONE`).

## Files to Inspect
- `src/fe/src/engine/Portals.tsx`
- `src/fe/src/engine/buildings.ts`
- `src/fe/src/engine/LocalPlayerSync.tsx`
- `src/fe/src/engine/culling/WorldCullingController.tsx`

## Expected Files to Create
- `src/fe/tests/portal-culling-safety.mjs`

## Expected Files to Modify
- `src/fe/src/engine/culling/WorldCullingController.tsx` (only if `active` false → true transition needs explicit `candidateSelector.invalidate()`).

## Implementation Plan
1. Audit `Portals.tsx` for any mesh-visibility dependencies.
2. Confirm `WorldCullingController` calls `candidateSelector.invalidate()` whenever `active` transitions from `false` (interior) to `true` (outdoor).
3. Write `src/fe/tests/portal-culling-safety.mjs` testing `entrance(x, z)` for all 35 portals while `VisibilityRegistry` has objects culled.
4. Manually verify entering & exiting `cafe`, `cinema`, `market`, `pharmacy`, `gas-station`, and `fast-food` with `E`.

## Input and Output Contracts
- **Inputs**: All 35 building entrance portals + `visit` state transitions.
- **Outputs**: Guaranteed `[E]` prompt availability and immediate outdoor visibility restoration on interior exit.

## Performance Requirements
- Single candidate refresh on interior→outdoor return (`< 0.5ms`).

## Edge Cases
- Entering a building while looking sideways at the door (building group partially off-frustum).
- Exiting a building back to `visit.back` in a different spatial cell than where culling last ran.

## Acceptance Criteria
- [ ] All 35 building entrances resolve accurately regardless of `VisibilityRegistry` state.
- [ ] Returning outdoors from any interior immediately renders surrounding buildings on frame 1 (no 1-frame blank street).
- [ ] NPC conversation prompts and `LocalPlayerSync` `SCENE_TRANSITION_REQUEST` work identically.
- [ ] `tests/portal-culling-safety.mjs`, `npm run build`, `npm run lint`, and `npm run format` pass.

## Testing Plan
- Automated tests: `node --test tests/portal-culling-safety.mjs`.
- Manual browser test: enter/exit Juniper Coffee, CGV Cinema, Market, Pharmacy, Gas Station via `E`.

## Risks and Mitigations
- **Risk**: 1-frame flash of un-culled or hidden buildings on interior exit. **Mitigation**: Run forced synchronous visibility evaluation in `useLayoutEffect` or priority `-1`/`0` when `active` flips to `true`.

## Rollback Strategy
- Delete `src/fe/tests/portal-culling-safety.mjs` and revert any `WorldCullingController.tsx` guard edit.

## Definition of Done
- Portal & E-key safety verified by automated and manual tests, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
