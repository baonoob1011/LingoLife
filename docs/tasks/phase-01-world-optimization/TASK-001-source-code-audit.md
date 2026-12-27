# TASK-001 — Source Code Audit

## Task Metadata
- **Task ID**: TASK-001
- **Task Title**: Source Code Audit & Static/Dynamic Inventory Verification
- **Phase**: Stage 1 — Analysis
- **Priority**: P0
- **Status**: REVIEW
- **Estimated Complexity**: S
- **Dependencies**: None
- **Blocking Conditions**: User review and approval required before further work.

## Objective
Verify the outdoor world inventory, coordinate sources, visibility ownership and frame order before rendering changes.

## Scope
Read the frontend source and world metadata. Record source-declared bounds and identify missing geometry evidence. Update planning documents where the audit contradicts them.

## Out of Scope
- Rendering optimization, frontend production changes, backend or database changes, and world coordinate edits.
- Runtime profiling or performance benchmarks, including TASK-002.
- Restoring deleted files, commits or pushes.

## Evidence
The source paths, symbols, line references, 35 footprint entries, 25 prop positions, six declared Maple boxes, South District regions, frame subscriptions and visibility owners are recorded in [ARCHITECTURE.md](./ARCHITECTURE.md).

## Acceptance Criteria
- [x] Account for 35 building footprints, six Maple exterior chunks, 25 street props and South District landmarks with source coordinate references.
- [x] Document all engine `useFrame` priorities and explicit `userData.mapExclude` sites.
- [x] No source files modified by this task.
- [x] Update `TASK_TRACKER.md` with evidence.

The source-only audit verifies the declared footprint and region coordinates. Exact transformed mesh AABBs for city assets and procedural landmarks are not established by these sources. This remains a risk for future registration.

## Testing Plan
Static source and metadata inspection only. No runtime tests or performance measurements were run.

## Risks and Mitigations
- Treat gameplay rectangles and batch bounding spheres as different from complete world-space mesh AABBs. Verify transformed geometry before using bounds for culling.
- Preserve shared visibility ownership, collision and portal checks. Account for the logical avatar, camera writers, map capture and off-camera shadow casters.
- Record actual benchmark settings and paths before comparison. See [PERFORMANCE_BASELINE.md](./PERFORMANCE_BASELINE.md).

## Implementation Log

### 2026-12-26 — Source audit complete, review pending

- Inspected the applicable repository instructions and all phase planning documents. Audited frontend source and the city, Maple, county, preview and room JSON metadata. Source references and findings are in [ARCHITECTURE.md](./ARCHITECTURE.md).
- Cross-checked all 35 footprint IDs against 29 city lots and six Maple exterior chunks. The 12 Maple metadata entries include six interior assets. City lot X/Z, width and side match their footprints. The 25 prop records comprise 16 lights, eight benches and one bus stop.
- Counted 596 county tree records. The church and park exclusion predicates remove 17 and 29 respectively, leaving 550 before distance filtering. The actual number of rendered instances depends on position.
- Verified that the logical player anchor and outdoor minimap pose come from `Walk`, while third-person camera position is separately smoothed. Reconciliation and vehicle/portal transitions can update position after the map pose copy.
- Enumerated engine frame subscriptions using the installed TypeScript parser. Walk uses priority -1; the other inspected calls use default priority 0. The installed Fiber code sorts by priority. Equal-priority camera writers need explicit coordination.
- Recorded the existing distributed visibility and shadow ownership, live minimap capture exclusions, and potential React and instance-matrix rebuild costs. These are source-level risks. No performance impact was measured.
- Compared benchmark instructions with the source walking speed and documented missing route, environment and effective-DPR controls. Baseline metrics remain `NOT_MEASURED`.
- Updated `ARCHITECTURE.md`, `PERFORMANCE_BASELINE.md`, `TASK_TRACKER.md` and factual notes in TASK-006, TASK-010, TASK-011, TASK-016, TASK-018 and TASK-021. Those tasks remain unexecuted.
- Inspection used `rg -n`, numbered source reads, Python JSON comparisons and TypeScript AST enumeration. Git HEAD was `272e114d432278300c7595f4e4fbf465dd8683be` with pre-existing working-tree changes. Source files also changed during the audit outside this task. The line references describe the latest inspected working tree and should be rechecked if it changes.
- No rendering, backend, database or coordinate edits were made by this task. No benchmark, build, commit, push or TASK-002 execution occurred.

### Source fingerprints

These SHA-256 values identify the inspected working-tree versions of key files.

| File | SHA-256 |
|---|---|
| `src/fe/src/WorldApp.tsx` | `4db6563ee0e8d7e3c48f38e654a088a050a475cff3128bcccef31f2286fb17ea` |
| `src/fe/src/engine/Walk.tsx` | `94dddfe06a8db0d295d1408ddd6099bf3d1c38a0e723d187b6723913bd3bd26a` |
| `src/fe/src/engine/LocalPlayerSync.tsx` | `f818351f31710b6a6839a759020a627d67580a18d2fe2a089573456eaca8b000` |
| `src/fe/src/engine/CityScene.tsx` | `80fa3cbfa0171539962d3e34358059ccb17b126e51a1d1ebc9192b1e3f720ce9` |
| `src/fe/src/engine/County.tsx` | `d660abc23e3120cb5f0734ee19ab3e4a04bd874b610d777984610fa97f5931fc` |

## Review Results
Pending user review. Exact transformed geometry bounds, capture completeness, shadow correctness and runtime cost remain unverified.
