# TASK-019 — End-to-End Integration Testing

## Task Metadata
- **Task ID**: TASK-019
- **Task Title**: Full Integration & Regression Testing Suite
- **Phase**: Stage 6 — Quality Assurance
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-012, TASK-013, TASK-014, TASK-015, TASK-016, TASK-017, TASK-018
- **Blocking Conditions**: Required before `TASK-020` (Performance Benchmark).

## Objective
Run and verify the complete automated and manual integration test suite across spatial indexing, culling, dynamic entities, shadows, collision safety, portal transitions, minimap capture, graphics presets, and multiplayer visibility to confirm zero regressions.

## Current State
- `src/fe/package.json` provides `npm run build`, `npm run lint`, `npm run format`, `npm test` (`node --test tests/*.mjs`), `npm run browser`, and `npm run ride`.
- Individual unit tests will exist from `TASK-003` through `TASK-018`.

## Technical Background
- **Why needed**: Verifying isolated unit modules is not enough — culling interacts across `Walk`, `CityScene`, `County`, `Portals`, `MapCaptureService`, `Vehicles`, `Residents`, `RemotePlayers`, and `SettingsModal` simultaneously.

## Scope
- Run all unit tests (`npm test`, including all new Phase 01 `.mjs` tests).
- Run `npm run lint`, `npm run format`, and `npm run build`.
- Execute an end-to-end browser verification checklist (Playwright or guided browser session):
  1. Login → Character Setup → Enter World at server checkpoint/spawn.
  2. Walk along Maple Street across multiple 32m cell boundaries; verify zero pop-in/flicker.
  3. Spin camera 360°; verify behind-camera culling reduces draw calls and turning back restores buildings immediately.
  4. Walk backward into culled building walls; verify collision holds.
  5. Enter & exit Juniper Coffee (`cafe`), CGV Cinema (`cinema`), Market (`market`), Pharmacy (`pharmacy`), Gas Station (`gas-station`) via `E`.
  6. Open Minimap & WorldMap (`M`) on `Low` preset; click `Refresh 3D`; confirm complete map with zero missing buildings.
  7. Switch graphics quality `Low → Medium → High → Ultra` in `SettingsModal` and `WorldMap`; reload and verify persistence.
  8. Toggle `F3` Debug Overlay; confirm all 17 metrics update cleanly.
  9. Verify multiplayer `RemotePlayers` still spawn, animate, and despawn normally.
- Document any pre-existing unrelated test failures separately (e.g., pre-existing `tests/gas.mjs` failures if still present) without masking new failures.

## Out of Scope
- Benchmarking before/after FPS numbers (`TASK-020`).
- Modifying backend code.

## Dependencies
- `TASK-012` through `TASK-018` all `DONE`.

## Files to Inspect
- `src/fe/package.json`
- All `src/fe/tests/*.mjs` files created in Phase 01
- `docs/tasks/phase-01-world-optimization/TASK_TRACKER.md`

## Expected Files to Create
- Optional: `src/fe/tests/world-culling-integration.mjs` (end-to-end pipeline test chaining `WorldSpatialIndex` → `CandidateSelector` → `DistanceCuller` → `FrustumCuller` → `ShadowOptimizer` → `VisibilityRegistry` → `MapCaptureService` override).

## Expected Files to Modify
- Only bug fixes strictly uncovered during integration testing (logged explicitly).

## Implementation Plan
1. Create `src/fe/tests/world-culling-integration.mjs` exercising the entire spatial/culling pipeline end-to-end across movement, camera rotation, teleport, preset downgrade, and minimap capture.
2. Run `npm run format`, `npm run lint`, `npm run build`, and `npm test`.
3. Execute the 9-point browser integration checklist and record pass/fail evidence.

## Input and Output Contracts
- **Inputs**: Completed Phase 01 implementation (`TASK-001`–`TASK-018`).
- **Outputs**: Verified integration test results and zero-regression confirmation.

## Performance Requirements
- Integration tests must complete cleanly with zero memory leaks or console errors.

## Edge Cases
- Rapid indoor/outdoor transitions (`E` enter → immediate `E` exit).
- Rapid quality switching while walking and rotating camera simultaneously.

## Acceptance Criteria
- [ ] `npm run format`, `npm run lint`, and `npm run build` pass with zero errors.
- [ ] All Phase 01 unit & integration tests pass 100%.
- [ ] All 9 manual browser integration checks pass with zero console errors or visual glitches.
- [ ] `TASK_TRACKER.md` updated with test evidence.

## Testing Plan
- Automated: `npm run format && npm run lint && npm run build && node --test tests/*.mjs`.
- Manual: 9-point browser walkthrough.

## Risks and Mitigations
- **Risk**: Flaky visual timing on `MapCaptureService` `2400ms` auto-capture. **Mitigation**: Test both initial auto-capture and manual `Refresh 3D`.

## Rollback Strategy
- Revert any integration test file or bug-fix commit if needed.

## Definition of Done
- Full integration & regression suite green with recorded evidence, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
