# Phase 01 — World Rendering Optimization (Spatial Hash Grid & Frustum Culling)

## Overview

This directory contains the complete **Spec-Driven Development** and **Task Decomposition** plan for optimizing frontend 3D world rendering in LifeLingo (`src/fe`).

### Goals
- Render static 3D world geometry (buildings, storefronts, street props, South District landmarks) **only within the player's active spatial radius and camera frustum**, using a static **Spatial Hash Grid** (`32m` default cell size) + **AABB distance culling with hysteresis** + **group-level camera frustum culling** inside a **single centralized `useFrame` loop**.
- Eliminate unnecessary per-meter React re-renders and redundant `InstancedMesh` matrix rebuilds.
- Preserve 100% of existing frontend building coordinates (`maple.json`, `city/index.json`, `rooms/index.json`, `buildings.ts`), collision logic, `E`-key portal interactions, NPCs, vehicles, multiplayer `RemotePlayers`, and top-down minimap capture.
- Keep all backend modules, database schemas, and building persistence **out of scope** for Phase 01.

### Directory Contents
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Current vs. proposed rendering & spatial architecture, lifecycles, visibility ownership, and diagrams.
- [TASK_TRACKER.md](./TASK_TRACKER.md) — Live progress table for all 21 tasks (`0/21` at planning completion).
- [DEPENDENCY_GRAPH.md](./DEPENDENCY_GRAPH.md) — Acyclic Mermaid dependency graph, critical path, parallel groups, and file-conflict locks.
- [PERFORMANCE_BASELINE.md](./PERFORMANCE_BASELINE.md) — Baseline measurement protocol and metric table (populated by `TASK-002`).
- [FINAL_REPORT.md](./FINAL_REPORT.md) — Final phase summary template (populated after `TASK-021`).
- `TASK-001-*.md` through `TASK-021-*.md` — Independently executable task specifications.

---

## Mandatory Future AI Execution Protocol

When an AI coding agent is assigned a single task ID (for example, `Execute TASK-005 only`), it **MUST** follow this exact 17-step protocol:

1. Read all applicable `AGENTS.md` files (`AGENTS.md`, `src/fe/AGENTS.md`).
2. Read `docs/tasks/phase-01-world-optimization/README.md` (this file).
3. Read `docs/tasks/phase-01-world-optimization/ARCHITECTURE.md`.
4. Read `docs/tasks/phase-01-world-optimization/TASK_TRACKER.md`.
5. Read `docs/tasks/phase-01-world-optimization/DEPENDENCY_GRAPH.md`.
6. Read the requested `TASK-XXX-*.md` specification file in full.
7. Verify all prerequisite tasks listed under `Dependencies` are marked `DONE` in `TASK_TRACKER.md` with recorded evidence.
8. **Stop and report immediately** if any prerequisite task is incomplete or blocked.
9. Inspect all files listed under `Files to Inspect` before writing any code.
10. Implement **only** the requested task within its `Scope` and file boundaries.
11. Run all required quality gates and tests (`npm run lint`, `npm run format`, `npm run build`, `npm test`, and any task-specific tests).
12. Verify every item in the task's `Acceptance Criteria` checklist.
13. Update the `Implementation Log` section inside the `TASK-XXX-*.md` file with changed files, commands run, and observed results.
14. Update `TASK_TRACKER.md` with updated status, test status, and evidence.
15. Set task status to `REVIEW` or `BLOCKED` as appropriate.
16. Mark status `DONE` **only** after all required completion and review criteria are satisfied.
17. **Stop after completing the requested task** and wait for explicit user approval.

### Hard Rules
- **Do not** automatically execute the next task.
- **Do not** modify unrelated modules or backend files (`src/be/**`).
- **Do not** change existing frontend building coordinates or JSON world data.
- **Do not** silently expand scope (no full asset streaming, no occlusion culling, no new physics engines, no new npm dependencies without approval).
- **Do not** skip required tests or fabricate performance measurements.
- **Do not** commit or push changes without explicit user authorization.
