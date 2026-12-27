# TASK-014 — Collision Safety Verification

## Task Metadata
- **Task ID**: TASK-014
- **Task Title**: Verify & Guard Collision Independence from Rendering Visibility
- **Phase**: Stage 4 — World Integration
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: S
- **Dependencies**: TASK-011
- **Blocking Conditions**: None (can run in parallel with `TASK-015`, `TASK-016`).

## Objective
Verify and lock down with automated regression tests that hiding or culling any 3D mesh/group via `VisibilityRegistry` or `WorldCullingController` **never** affects player movement, gravity, jumping, outdoor building/wall/South-District collisions, or indoor `roomClear`/`passable` collisions.

## Current State
- `src/fe/src/engine/Walk.tsx` computes collisions purely from data modules:
  - Outdoors: `onMap`, `clear` (`world.ts` + `city.ts`), `outside` (`buildings.ts`), `southExtensionClear` & `europeanParkBridgeY` (`southExtension.ts`), `canStep` (`signals.ts`), `free` (`traffic.ts`).
  - Indoors: `roomClear` (`buildings.ts`), `passable` & `tier` (`cinema/layout.ts`).
- None of these functions inspect `Object3D.visible` or Three.js scene meshes.

## Technical Background
- **Why needed**: In 3D engines, a common regression when introducing aggressive culling is accidentally coupling collider registration to mounted React 3D components (so unmounted/hidden buildings become walkable).
- **Complexity**: $O(1)$ runtime overhead (pure verification + regression tests).

## Scope
- Audit `Walk.tsx`, `world.ts`, `city.ts`, `buildings.ts`, and `southExtension.ts` after `TASK-011` to confirm zero dependency on `VisibilityRegistry` or `Object3D.visible`.
- Add automated regression tests verifying that even when `VisibilityRegistry` hides all static objects (e.g., camera facing away or `Low` preset), `clear`, `outside`, `southExtensionClear`, and `roomClear` produce identical collision results at building walls, South Cathedral walls, and park bridges.

## Out of Scope
- Changing collision geometry or introducing a physics engine.
- Modifying building coordinates.

## Dependencies
- `TASK-011` (`DONE`).

## Files to Inspect
- `src/fe/src/engine/Walk.tsx`
- `src/fe/src/engine/world.ts`
- `src/fe/src/engine/city.ts`
- `src/fe/src/engine/buildings.ts`
- `src/fe/src/engine/southExtension.ts`
- `src/fe/src/engine/culling/VisibilityRegistry.ts`

## Expected Files to Create
- `src/fe/tests/collision-culling-safety.mjs`

## Expected Files to Modify
- Only if a regression is discovered during audit (none expected).

## Implementation Plan
1. Verify via static inspection that `Walk.tsx` and collision modules have zero imports from `engine/culling/`.
2. Write `src/fe/tests/collision-culling-safety.mjs` asserting collision results before and after hiding all objects in `VisibilityRegistry` (building facades, Maple Street walls, South Cathedral perimeter, European Park lake/bridge).
3. Run full existing collision & extension test suites (`tests/south-extension.mjs`, `tests/public-park.mjs`, `tests/rooms.mjs`, `tests/validation.mjs`).

## Input and Output Contracts
- **Inputs**: Test coordinates across Maple Street, South District, and interiors.
- **Outputs**: Passing regression test suite proving visibility-collision independence.

## Performance Requirements
- Zero runtime overhead added to `Walk.tsx`.

## Edge Cases
- Walking backward (`S` key) into a building behind the camera (frustum-culled!) must still collide solidly and never clip through walls.
- Jumping (`Space`) and walking over `europeanParkBridgeY` while looking away must preserve exact ground elevation.

## Acceptance Criteria
- [ ] Walking backward into frustum-culled buildings collides identically to visible buildings.
- [ ] Zero imports from `engine/culling/` inside collision modules.
- [ ] `tests/collision-culling-safety.mjs` and all existing map/collision tests pass.
- [ ] `npm run build`, `npm run lint`, and `npm run format` pass.

## Testing Plan
- Automated tests: `node --test tests/collision-culling-safety.mjs tests/south-extension.mjs tests/rooms.mjs tests/validation.mjs`.
- Manual browser test: turn camera away from Juniper Coffee & CGV Cinema and back into their walls.

## Risks and Mitigations
- **Risk**: Future developer moving collider registration into a culled `<Batch>` component. **Mitigation**: Automated regression test + explicit rule in `ARCHITECTURE.md`.

## Rollback Strategy
- Delete `src/fe/tests/collision-culling-safety.mjs`.

## Definition of Done
- Collision independence verified by automated and manual tests, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
