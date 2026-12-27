# TASK-013 — Shadow Casting Optimization

## Task Metadata
- **Task ID**: TASK-013
- **Task Title**: Distance-Bounded Shadow Optimization & Off-Camera Caster Safety
- **Phase**: Stage 4 — World Integration
- **Priority**: P1
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-011
- **Blocking Conditions**: Do NOT run concurrently with `TASK-012` (shared files: `Vehicles.tsx`, `Residents.tsx`).

## Objective
Optimize directional sun shadow rendering by driving `shadow-mapSize` from `GraphicsPreset`, caching shadow-casting mesh references once on registration (zero per-frame `scene.traverse`), disabling `castShadow` beyond `preset.shadowDistance`, and preserving off-camera objects that cast visible shadows into the camera frustum via `VisibilityRegistry.setShadowRequired`.

## Current State
- `src/fe/src/WorldApp.tsx` L218–233: `directionalLight` hardcodes `shadow-mapSize={[1024, 1024]}` and fixed frustum `[-22, 22]`.
- `src/fe/src/engine/CityScene.tsx`: `<Batch>` sets `castShadow = true` unconditionally on all multi-mesh buildings and `InstancedMesh` props; `Meter` throttles `shadowMap.needsUpdate` to 18Hz at `quality === 1`.
- `src/fe/src/engine/Vehicles.tsx` & `Residents.tsx`: set `castShadow = true` regardless of distance.

## Technical Background
- **Algorithm**:
  1. On object attach, cache `shadowCasters: Mesh[]` **once** (excluding glass meshes with `depthWrite === false` or `castShadow === false`).
  2. Per frame in `ShadowOptimizer.evaluate(playerX, playerZ, candidates, preset, sunDir, registry)`:
     - Precompute `shadowDistSq = preset.shadowDistance * preset.shadowDistance`.
     - If `preset.shadowDistance <= 0` or `shadows` disabled (`Low` if shadows off): set `castShadow = false` on cached casters.
     - Otherwise, for each candidate:
       - `withinShadow = distanceSqPointToAabbXZ(playerX, playerZ, obj.aabb) <= shadowDistSq`.
       - Toggle cached `mesh.castShadow = withinShadow` only when changed!
       - **Off-camera shadow safety**: if `withinShadow && !frustumVisible`, check if the object's AABB extruded along sun shadow projection direction (or conservative `shadowDistance` radius) could cast into view; if so, call `registry.setShadowRequired(obj.id, true)` so its shadow does not vanish!
  3. Apply `Math.min(preset.shadowMapSize, gl.capabilities.maxTextureSize)` to the outdoor `directionalLight` shadow map.
- **Complexity**: $O(K_{cand})$ for shadow distance checks + $O(\text{changed casters})$ mesh flag writes (zero `scene.traverse` per frame!).
- **Failure cases**: Disabling `visible = false` on a tall building just behind/beside the camera while its shadow stretches onto the street in front of the player causes jarring shadow pop-out.

## Scope
- Create `ShadowOptimizer` (`src/fe/src/engine/culling/ShadowOptimizer.ts`) with cached caster mesh arrays.
- Wire `ShadowOptimizer` into `WorldCullingController` (`TASK-011`).
- Drive `directionalLight` `shadow-mapSize` from `GraphicsPreset` in `WorldApp.tsx` (clamped to WebGL `maxTextureSize`).
- Toggle `castShadow` on `Vehicles` and `Residents` using `preset.shadowDistance` (cached mesh refs, zero per-frame traverse).
- Report `activeShadowCasters` count to `cullingMetrics`.

## Out of Scope
- Cascaded Shadow Maps (CSM) or real-time point light shadows.
- Rewriting `StreetLampLighting.tsx`.

## Dependencies
- `TASK-011` (`DONE`).

## Files to Inspect
- `src/fe/src/WorldApp.tsx`
- `src/fe/src/engine/CityScene.tsx`
- `src/fe/src/engine/Vehicles.tsx`
- `src/fe/src/engine/Residents.tsx`
- `src/fe/src/engine/culling/VisibilityRegistry.ts`
- `src/fe/src/engine/culling/WorldCullingController.tsx`

## Expected Files to Create
- `src/fe/src/engine/culling/ShadowOptimizer.ts`
- `src/fe/tests/shadow-optimizer.mjs`

## Expected Files to Modify
- `src/fe/src/WorldApp.tsx` (preset-driven `shadow-mapSize`)
- `src/fe/src/engine/culling/WorldCullingController.tsx` (invoke `ShadowOptimizer`)
- `src/fe/src/engine/Vehicles.tsx` (distance-gated cached `castShadow`)
- `src/fe/src/engine/Residents.tsx` (distance-gated `mesh.castShadow`)

## Implementation Plan
1. Implement `ShadowOptimizer` with `registerCasters(id, meshes)`, `unregisterCasters(id)`, and `evaluate(...)` (dirty-checked flag updates, off-camera shadow preservation via `setShadowRequired`).
2. Wire into `WorldCullingController` and `WorldApp.tsx` sun `directionalLight`.
3. Update `Vehicles.tsx` and `Residents.tsx` to gate `castShadow` on `distance <= preset.shadowDistance`.
4. Add unit tests in `src/fe/tests/shadow-optimizer.mjs`.

## Input and Output Contracts
- **Inputs**: Cached caster meshes, `GraphicsPreset`, player `(x, z)`, `VisibilityRegistry`.
- **Outputs**: Distance-gated `castShadow` flags, `shadowRequired` flags for off-camera casters, and `activeShadowCasters` metric.

## Performance Requirements
- Zero `Object3D.traverse` calls per frame; zero per-frame allocations.

## Edge Cases
- Branded glass materials (`castShadow = false` by design) must never be forced to `castShadow = true`.
- `TAXI_BRAND.stationRendering.receiveShadow = false` must remain respected.
- Night time (`time === "Night"`): low sun intensity — shadow optimization still behaves safely.

## Acceptance Criteria
- [ ] `shadow-mapSize` matches active `GraphicsPreset` (`512` / `1024` / `2048`) clamped to GPU capability.
- [ ] Shadow caster meshes are cached once; zero per-frame `scene.traverse`.
- [ ] Objects beyond `preset.shadowDistance` have `castShadow = false`.
- [ ] Off-camera nearby buildings casting shadows into the camera view remain shadow-active (`shadowRequired = true`).
- [ ] Unit tests, build, lint, and format pass.

## Testing Plan
- Unit tests (`node --test tests/shadow-optimizer.mjs`) testing distance cutoff, off-camera shadow preservation, glass exclusion, and dirty-check no-ops.
- Manual visual check in Day/Morning lighting along Maple Street.

## Risks and Mitigations
- **Risk**: Changing `shadow-mapSize` dynamically requires disposing the old `directionalLight.shadow.map`. **Mitigation**: Dispose `light.shadow.map?.dispose(); light.shadow.map = null;` inside `useEffect` when `shadowMapSize` changes.

## Rollback Strategy
- Delete `ShadowOptimizer.ts` and revert edits in `WorldApp.tsx`, `WorldCullingController.tsx`, `Vehicles.tsx`, `Residents.tsx`.

## Definition of Done
- `ShadowOptimizer` implemented, tested, visually verified, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
