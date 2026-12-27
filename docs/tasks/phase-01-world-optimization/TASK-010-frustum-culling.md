# TASK-010 — Group-Level Camera Frustum Culling

## Task Metadata
- **Task ID**: TASK-010
- **Task Title**: Zero-Allocation Group-Level Camera Frustum Culler
- **Phase**: Stage 3 — Rendering
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-007, TASK-009
- **Blocking Conditions**: Required by `TASK-011`.

## Objective
Implement `FrustumCuller` to perform conservative group-level camera frustum culling on distance-visible broad-phase candidates using reused `THREE.Frustum`, `THREE.Matrix4`, and `THREE.Box3` instances — cutting off-camera buildings, props, and landmarks at the Group level while preserving Three.js's native mesh-level `frustumCulled`.

## Current State
- `RemotePlayers.tsx` (L199–205) already demonstrates zero-allocation `Frustum` + `Matrix4` point culling for remote players.
- Static buildings, props, signs, and South District landmarks have **no** group-level frustum culling; Three.js only tests leaf meshes individually after traversing their parent groups.

## Technical Background
- **Algorithm**:
  1. Ensure camera matrices are current (`camera.updateMatrixWorld()` before building frustum).
  2. Compute `_projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)` and `_frustum.setFromProjectionMatrix(_projScreenMatrix)` **once per frame**.
  3. For each candidate where `distanceVisible === true`:
     - Populate reused `_box3.min.set(aabb.minX, aabb.minY, aabb.minZ)` and `_box3.max.set(aabb.maxX, aabb.maxY, aabb.maxZ)`.
     - Test `const inFrustum = _frustum.intersectsBox(_box3)`.
     - Update `visibilityRegistry.setFrustumVisible(obj.id, inFrustum)`.
- **Complexity**: $O(K_{dist})$ per frame where $K_{dist} \le K$ is the number of distance-visible candidates (6 plane tests per AABB). Space: $O(1)$ (reused `Frustum`, `Matrix4`, `Box3`).
- **Trade-offs**: Conservative AABB intersection (`intersectsBox`) guarantees zero false-negative culling when an object straddles the frustum edge, at the cost of occasionally rendering an object whose bounding box corner clips the frustum.
- **Failure cases**: Building the frustum before `Walk.tsx` updates `camera.rotation` causes 1-frame pop-in on fast mouse turns (run after all camera writers and call `camera.updateMatrixWorld()`; priority 0 follows Walk but shares ordering with other callbacks).

## Scope
- Implement `FrustumCuller` in `src/fe/src/engine/culling/FrustumCuller.ts`:
  - Reuses module/instance `_projScreenMatrix`, `_frustum`, `_box3` (zero per-frame allocations).
  - Exposes `updateFromCamera(camera)` and `evaluate(candidates, registry): FrustumCullStats`.
  - Preserves native `mesh.frustumCulled = true` on leaf meshes (never disables it except where already intentionally false like `Sky` / `Streets`).

## Out of Scope
- Integrating into `WorldApp.tsx` / `CityScene.tsx` `useFrame` (`TASK-011`).
- Shadow-caster off-camera preservation (`TASK-013` sets `shadowRequired` in `VisibilityRegistry`).

## Dependencies
- `TASK-007` (`DONE`), `TASK-009` (`DONE`).

## Files to Inspect
- `src/fe/src/engine/RemotePlayers.tsx` (reference frustum pattern)
- `src/fe/src/engine/culling/VisibilityRegistry.ts`
- `src/fe/src/engine/spatial/types.ts`

## Expected Files to Create
- `src/fe/src/engine/culling/FrustumCuller.ts`
- `src/fe/tests/frustum-culler.mjs`

## Expected Files to Modify
- None.

## Implementation Plan
1. Create `FrustumCuller` with pre-allocated `Frustum`, `Matrix4`, and `Box3` fields.
2. In `updateFromCamera(camera)`, call `camera.updateMatrixWorld()` and update `_frustum`.
3. In `evaluate(candidates, registry)`, skip candidates that are not `distanceVisible`, test `_frustum.intersectsBox(_box3)`, and call `registry.setFrustumVisible(record.id, visible)`.
4. Write unit tests using a real `THREE.PerspectiveCamera` (works in Node!) verifying objects in front, behind, far left/right, straddling frustum edge, and above/below near/far planes.

## Input and Output Contracts
- **Inputs**: `THREE.Camera`, `candidates: readonly SpatialObjectRecord[]`, `VisibilityRegistry`.
- **Outputs**: `{ testedCount, visibleCount, frustumCulledCount }`.

## Performance Requirements
- Zero heap allocations per frame.
- `< 0.15ms` per frame for 100 candidates.

## Edge Cases
- Camera looking straight up/down (pitch clamped `[-0.65, 0.65]` in `Walk.tsx`).
- Player standing inside a large building's conservative AABB (`intersectsBox` returns `true`!).
- Fast 180° camera snap must reflect immediately on the same frame.

## Acceptance Criteria
- [ ] Reuses `THREE.Frustum`, `THREE.Matrix4`, and `THREE.Box3` with zero per-frame allocations.
- [ ] Calls `camera.updateMatrixWorld()` so the frustum matches the final camera pose after all relevant writers.
- [ ] Objects behind the camera are marked `frustumVisible = false`; objects straddling the frustum edge stay `true`.
- [ ] Unit tests with real `THREE.PerspectiveCamera`, lint, format, and build pass.

## Testing Plan
- Unit tests (`node --test tests/frustum-culler.mjs`) using `THREE.PerspectiveCamera`.

## Risks and Mitigations
- **Risk**: Camera `near`/`far` mismatch. **Mitigation**: Frustum derives directly from live `camera.projectionMatrix` (`fov: 70, near: 0.08, far: 380`).

## Rollback Strategy
- Delete `src/fe/src/engine/culling/FrustumCuller.ts` and `tests/frustum-culler.mjs`.

## Definition of Done
- `FrustumCuller` implemented, unit-tested with real Three.js camera, build/lint/format green, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
