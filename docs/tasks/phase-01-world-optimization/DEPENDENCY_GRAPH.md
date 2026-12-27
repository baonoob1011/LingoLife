# Phase 01 — Dependency Graph & Execution Order

## 1. Mermaid Dependency Graph

```mermaid
flowchart TD
  T001["TASK-001 Source Audit"]
  T002["TASK-002 Perf Baseline"]
  T003["TASK-003 Graphics Presets"]
  T004["TASK-004 Spatial Types"]
  T005["TASK-005 Spatial Index"]
  T006["TASK-006 Static Registration"]
  T007["TASK-007 Candidate Selection"]
  T008["TASK-008 Distance Culling"]
  T009["TASK-009 Visibility Registry"]
  T010["TASK-010 Frustum Culling"]
  T011["TASK-011 Central Culling Loop"]
  T012["TASK-012 Dynamic Objects"]
  T013["TASK-013 Shadow Optimization"]
  T014["TASK-014 Collision Safety"]
  T015["TASK-015 Portal Safety"]
  T016["TASK-016 Minimap Compatibility"]
  T017["TASK-017 Graphics Settings UI"]
  T018["TASK-018 Debug Overlay"]
  T019["TASK-019 Integration Testing"]
  T020["TASK-020 Perf Benchmark"]
  T021["TASK-021 Final Code Audit"]

  T001 --> T002
  T001 --> T003
  T001 --> T004
  T001 --> T009
  T004 --> T005
  T004 --> T009
  T005 --> T006
  T003 --> T007
  T006 --> T007
  T007 --> T008
  T007 --> T010
  T009 --> T010
  T002 --> T011
  T008 --> T011
  T010 --> T011
  T011 --> T012
  T011 --> T013
  T011 --> T014
  T011 --> T015
  T011 --> T016
  T003 --> T017
  T011 --> T017
  T013 --> T017
  T002 --> T018
  T011 --> T018
  T012 --> T018
  T013 --> T018
  T012 --> T019
  T013 --> T019
  T014 --> T019
  T015 --> T019
  T016 --> T019
  T017 --> T019
  T018 --> T019
  T002 --> T020
  T019 --> T020
  T020 --> T021
```

**Cycle Check**: Acyclic DAG verified (strict topological ordering `T001 < ... < T021`).

> **Baseline Gate**: `TASK-002` (Performance Baseline) is an explicit prerequisite of `TASK-011` (first live rendering loop integration) so that before-optimization measurements are recorded against unmodified rendering behavior before any culling alters live frame output.

---

## 2. Critical Path

`TASK-001` → `TASK-004` → `TASK-005` → `TASK-006` → `TASK-007` → `TASK-008` → `TASK-011` → `TASK-013` → `TASK-018` → `TASK-019` → `TASK-020` → `TASK-021` (12 sequential hops).

---

## 3. Recommended Execution Order & Parallelizable Waves

| Wave | Tasks | Parallelizable? | Shared-File Conflict Warning |
|---|---|---|---|
| Wave 1 | `TASK-001` | No | Docs-only audit |
| Wave 2 | `TASK-002`, `TASK-003`, `TASK-004` | Yes (separate new files) | No overlapping source files |
| Wave 3 | `TASK-005`, `TASK-009` | Yes (separate new files) | Both depend on `TASK-004` types only |
| Wave 4 | `TASK-006` | No | Reads `CityScene.tsx`, `County.tsx`, `buildings.ts`, `world.ts` |
| Wave 5 | `TASK-007` | No | Connects `TASK-003` + `TASK-006` |
| Wave 6 | `TASK-008`, `TASK-010` | Yes (separate new files) | `DistanceCuller` vs `FrustumCuller` |
| Wave 7 | `TASK-011` | No (Gate: `TASK-002` must be `DONE`) | Modifies `WorldApp.tsx`, `CityScene.tsx`, `County.tsx` |
| Wave 8 | `TASK-012`, `TASK-013`, `TASK-014`, `TASK-015`, `TASK-016` | Partially (`TASK-014`, `TASK-015`, `TASK-016` are disjoint) | **Do NOT run `TASK-012` and `TASK-013` concurrently** (both touch `Vehicles.tsx` & `Residents.tsx`) |
| Wave 9 | `TASK-017`, `TASK-018` | Partially | **Do NOT run `TASK-017` and `TASK-018` concurrently** if both touch `WorldApp.tsx` / `WorldMap.tsx` |
| Wave 10 | `TASK-019` | No | Requires Waves 8–9 complete |
| Wave 11 | `TASK-020` | No | Requires `TASK-002` + `TASK-019` |
| Wave 12 | `TASK-021` | No | Final audit & `FINAL_REPORT.md` |

---

## 4. File-Overlap Matrix (Do Not Modify Concurrently)

| Shared File | Tasks That Modify It |
|---|---|
| `src/fe/src/WorldApp.tsx` | `TASK-011`, `TASK-013`, `TASK-017`, `TASK-018` |
| `src/fe/src/engine/CityScene.tsx` | `TASK-006`, `TASK-011`, `TASK-013`, `TASK-018` |
| `src/fe/src/engine/County.tsx` | `TASK-006`, `TASK-011` |
| `src/fe/src/engine/Vehicles.tsx` | `TASK-012`, `TASK-013` |
| `src/fe/src/engine/Residents.tsx` | `TASK-012`, `TASK-013` |
| `src/fe/src/features/map/WorldMap.tsx` | `TASK-017`, `TASK-018` |
