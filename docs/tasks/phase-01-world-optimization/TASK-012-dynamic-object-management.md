# TASK-012 — Dynamic Object Management

## Task Metadata
- **Task ID**: TASK-012
- **Task Title**: Dynamic Object Culling Alignment (Vehicles, Residents, RemotePlayers)
- **Phase**: Stage 4 — World Integration
- **Priority**: P1
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-011
- **Blocking Conditions**: Do NOT run concurrently with `TASK-013` (shared files: `Vehicles.tsx`, `Residents.tsx`).

## Objective
Keep moving entities (`Vehicles`, `Residents`, `RemotePlayers`) cleanly separated from the static `WorldSpatialIndex`, reuse existing multiplayer AOI and `RemotePlayers` frustum/LOD optimization, and add lightweight reused-frustum + preset-aware distance culling to `Vehicles` and `Residents` without rebuilding any static spatial index.

## Current State
- `src/fe/src/engine/Vehicles.tsx`: mounts 1 `<Vehicle>` per `fleet` entry; hard distance cull at `41–45m`; VF3 3-tier LOD (`16m/30m/45m`); no camera frustum culling; always sets `castShadow = true`.
- `src/fe/src/engine/Residents.tsx`: mounts 24 `<Resident>` walkers; hard distance cull at `55m`, bone animation cull at `32m`; no camera frustum culling; always sets `castShadow = true`.
- `src/fe/src/engine/RemotePlayers.tsx`: already uses server AOI (`60m/75m`) + reused `Frustum`/`Matrix4` + LOD0/1/2 + shadow toggle.

## Technical Background
- **Algorithm**: Dynamic entities (~24 walkers + fleet vehicles + up to 20 remote players = ~60 objects) are small enough that $O(D)$ per-frame distance + shared-frustum testing against `FrustumCuller`'s already-computed `_frustum` costs `< 0.05ms` — a dynamic spatial hash grid is **unjustified** (YAGNI) unless profiling in `TASK-020` proves otherwise.
- **Complexity**: $O(D)$ time, $O(1)$ space (zero allocations; shares `Frustum` from `worldCullingRuntime`).
- **Failure cases**: Frustum-culling a taxi or GrabBike while the player is riding inside it (`cab.inside` or `rider === true`) would hide the player's own vehicle — must exempt active ridden vehicles/riders!

## Scope
- Expose read-only `isPointInFrustum(x, y, z, radius)` helper on `worldCullingRuntime` / `FrustumCuller`.
- Update `Vehicles.tsx` and `Residents.tsx` to:
  - Skip frustum culling for nearby radius (`< 5m`) or active player-ridden vehicles/riders.
  - Cull off-camera vehicles and walkers beyond `5m` using the shared frustum (and skip bone/wheel animation updates when culled).
  - Cap distance culling to `Math.min(existingMaxDist, preset.renderDistance)`.
  - Report dynamic visible/culled counts to `cullingMetrics`.
- Verify `RemotePlayers.tsx` stays completely decoupled from static `WorldSpatialIndex` and continues to use server AOI + LOD0/1/2.

## Out of Scope
- Building a dynamic Spatial Hash Grid (unjustified for ~60 entities).
- Modifying shadow caster caching (`TASK-013`).
- Changing vehicle traffic AI (`traffic.ts`) or NPC pathing (`people.ts`).

## Dependencies
- `TASK-011` (`DONE`).

## Files to Inspect
- `src/fe/src/engine/Vehicles.tsx`
- `src/fe/src/engine/Residents.tsx`
- `src/fe/src/engine/RemotePlayers.tsx`
- `src/fe/src/engine/culling/FrustumCuller.ts`
- `src/fe/src/engine/culling/worldCullingRuntime.ts`

## Expected Files to Create
- None.

## Expected Files to Modify
- `src/fe/src/engine/culling/FrustumCuller.ts` (add reused-sphere `isSphereInFrustum(x, y, z, radius)` helper)
- `src/fe/src/engine/Vehicles.tsx` (use shared frustum check + preset distance cap, preserving ridden taxi/bike)
- `src/fe/src/engine/Residents.tsx` (use shared frustum check + preset distance cap, preserving active `rider` & `conversation.person`)

## Implementation Plan
1. Add zero-allocation `isSphereInFrustum(x, y, z, radius)` using a reused `THREE.Sphere` in `FrustumCuller`.
2. In `Vehicles.tsx`, guard with `!isRidden && distance > 5` before frustum-culling; keep simulation (`Traffic` `step()`) independent of mesh visibility!
3. In `Residents.tsx`, guard with `!rider && !isTalking && distance > 4` before frustum-culling; skip bone damping when hidden.
4. Confirm `WorldSpatialIndex` revision never increments when vehicles, NPCs, or remote players move.

## Input and Output Contracts
- **Inputs**: Shared `FrustumCuller` + active `GraphicsPreset`.
- **Outputs**: Off-camera dynamic vehicles/walkers hidden and skipped for animation; simulation loops unaffected.

## Performance Requirements
- Zero per-frame allocations; zero static index rebuilds.

## Edge Cases
- Player riding inside taxi (`cab.inside`) or on GrabBike (`rider === true`) must never have their vehicle/rider culled.
- Active NPC conversation (`conversation.person === p`) must remain visible.
- Traffic simulation (`step()`) must keep running even when a vehicle is behind the camera so traffic lights and intersections never desync.

## Acceptance Criteria
- [ ] Static `WorldSpatialIndex` is never rebuilt or mutated when dynamic objects move.
- [ ] Off-camera vehicles and street NPCs beyond `5m` are hidden and skip bone/wheel animation.
- [ ] Ridden taxi/GrabBike and active conversation NPCs are never culled.
- [ ] `RemotePlayers` AOI + LOD0/1/2 remains intact.
- [ ] Existing traffic/ride tests (`tests/traffic.mjs`, `tests/signals.mjs`, `npm run build`, `npm run lint`) pass.

## Testing Plan
- Run `node --test tests/traffic.mjs tests/signals.mjs tests/vehicle-model.mjs`.
- Manual verification: spin camera away from busy Maple Street traffic/walkers, verify draw calls drop and traffic resumes smoothly when turning back.

## Risks and Mitigations
- **Risk**: Culled vehicle suddenly popping in when turning fast. **Mitigation**: Use generous bounding sphere radius (`3.5m` for cars, `6.5m` for VinBus, `1.5m` for walkers).

## Rollback Strategy
- Revert edits to `Vehicles.tsx`, `Residents.tsx`, and `FrustumCuller.ts`.

## Definition of Done
- Dynamic culling aligned, tests green, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
