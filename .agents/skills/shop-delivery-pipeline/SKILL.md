---
name: shop-delivery-pipeline
description: >-
  Enforces LingoLife's 5-stage SRS-first and scope-locked delivery workflow
  (Planner -> Developer -> Reviewer -> Tester -> Handoff Log). Use whenever
  planning, implementing, modifying, or reviewing any LingoLife shop, interior,
  NPC, catalog/menu, dialogue scenario, or learning feature.
---

# LingoLife Shop Delivery Pipeline (SRS & Scope Gate)

Execute work in five sequential stages so every contributor and AI agent reads
the SRS first, stays strictly inside approved scope, and verifies against
real Acceptance Criteria before finishing.

---

## Stage 1 — Planner (SRS Read & Scope Lock)

**Goal**: Understand the exact business contract and lock boundaries before editing any file.

1. Read project rules:
   - `AGENTS.md`
   - `src/fe/AGENTS.md` and/or `src/be/AGENTS.md` (for affected apps)
2. Read SRS source of truth:
   - `docs/shops/README.md` (confirm shop status, archetype, and active baseline)
   - `docs/LINGOLIFE_SHOPS_SRS.md` (shared pedagogy, CEFR, 3D anchor contract, data contract)
   - Target shop SRS (`docs/shops/XX-<shop>-srs.md` or `docs/COFFEE_SHOP_SRS.md`)
3. Inspect existing code for the target shop (`src/fe`, `src/be`, `city/index.json`, `Registry.java`) to preserve backward compatibility.
4. Output a concise **Scope Contract** before modifying code:
   - **Target**: Shop name, `buildingId`, SRS file, Archetype (`FNB_SHOP` / `RETAIL_SHOP` / `SERVICE_DESK`).
   - **In-Scope**: Exact `FR-*`, `BR-*`, and `AC-*` IDs covered in this task.
   - **Out-of-Scope**: Explicit exclusions copied from the SRS + untouched shops (`cafe`, `fast-food`, `cinema`, and Wave 2+ locations unless explicitly assigned).
   - **Planned Files**: Files expected to be created or edited.
   - **Blocking Gaps**: Any missing, contradictory, or ambiguous SRS requirement.
5. **SRS Change Control Gate (before writing code)**:
   - **Minor shop extensions (within assigned shop MVP)**: If extending reasonable details of the assigned shop (e.g., extra menu items, vocabulary, dialogue lines, or supporting `FR`/`AC`), update that shop's SRS **first** — bump minor version (`v1.0 -> v1.1`), update relevant sections (`Catalog`/`Vocab`/`FR`/`AC`), and add a `Changelog` entry stating why — before entering Stage 2.
   - **Hard-locked scope (stop & ask BA/owner)**: Never move/build items from SRS `Out of Scope`, never modify shared platform rules in `docs/LINGOLIFE_SHOPS_SRS.md`, never expand to Wave 2+ locations, and never alter unrelated shops without explicit BA/owner approval.
   - **Ambiguities**: If the SRS has a blocking ambiguity or conflict, stop and clarify with the BA/owner rather than guessing.
   - For multi-file or new-shop tasks, confirm the Scope Contract before entering Stage 2 when user alignment is needed.

---

## Stage 2 — Developer (Scope-Bound Implementation)

**Goal**: Implement the smallest clean vertical slice strictly matching the locked Scope Contract.

1. Build **only** what is in the Stage 1 Scope Contract:
   - Use exact catalog item IDs, prices, modifiers, NPC names, personas, and CEFR rules from the SRS. Never invent fake items, prices, or placeholder "done" buttons.
   - Reuse shared archetype structures and configuration-driven data rather than hardcoding everything into a single monolithic file.
   - Respect 3D art/code boundaries: implement functional zones, interactive anchors, colliders, and English copy without breaking lighting, camera, movement, auth, or minimap.
2. **Scope Guard**:
   - Do not refactor unrelated shops or shared core modules unless required by the locked Scope Contract.
   - If implementation reveals an unexpected out-of-scope requirement, pause and record it rather than silently expanding scope.

---

## Stage 3 — Reviewer (Independent Scope & Architecture Audit)

**Goal**: Catch missing requirements, scope creep, and architecture issues with fresh eyes.

1. Run an **independent read-only review** against `git diff` and the shop SRS:
   - When subagent delegation is available, invoke a separate read-only review subagent (e.g., `research` / Reviewer role) with the Scope Contract, target SRS path, and `git diff` file list.
   - If subagents are unavailable, perform a dedicated audit pass checking `git diff` line by line against the SRS.
2. Check four mandatory criteria:
   - **SRS Fidelity**: Every targeted `FR` / `BR` / `AC` is genuinely implemented, including error/recovery paths and real state transitions. If code deviates from the SRS, fix the code — never weaken or rewrite SRS requirements to match wrong code.
   - **Zero Unapproved Scope Creep**: Nothing from SRS `Out of Scope` was added; any minor shop extension was properly documented in the shop SRS (minor version bumped + `Changelog` entry); no changes to `docs/LINGOLIFE_SHOPS_SRS.md` or unrelated shops (`cafe`, `fast-food`, `cinema`, etc.) without approval.
   - **Architecture & Performance**: Follows `AGENTS.md`, `src/fe/AGENTS.md` (UI separated from 3D engine, Three.js GPU resource disposal, no `any`/dead code), and `src/be/AGENTS.md` (`Controller -> Service -> Repository`, DTOs, code-first JPA entities (no Flyway), no leaked secrets).
   - **Simplicity**: Flag duplicate code across shops or unnecessary abstractions.
3. Produce a clear verdict: **`APPROVED`** or **`CHANGES_REQUESTED`** (with exact file paths and issues). Fix all blocking findings before Stage 4.

---

## Stage 4 — Tester (Quality Gates & AC Verification)

**Goal**: Prove the implementation works with real checks—never disable gates or fake results.

Run all commands applicable to the modified applications:

- **Frontend (`src/fe`)**:
  ```bash
  npm run format
  npm run lint
  npm test
  npm run build
  ```
  *(Also verify interactively in the browser when changing 3D interiors, colliders, camera, or user-facing flows.)*

- **Backend (`src/be`)**:
  ```bash
  mvn verify
  ```
  *(Covers Spotless, Checkstyle, ArchUnit, unit and integration tests.)*

- **Shared FE + BE changes**: Run both suites.

Verify every targeted `AC (Given/When/Then)` from the shop SRS and record actual pass/fail evidence.

---

## Stage 5 — Handoff Log & Traceability Update

**Goal**: Leave a clean, auditable change summary for the BA, reviewers, and next developer.

1. **Mandatory Progress & Traceability Sync** (for both full shop deliveries and partial slices such as 3D-only, UI/Menu-only, or NPC-only work):
   - Append a concise entry to the **Changelog** at the bottom of the target shop SRS (`docs/shops/XX-*.md` or `docs/COFFEE_SHOP_SRS.md`) listing which `FR`/`AC` items are now `Done` and which remain `Pending` (plus any approved minor `v1.x` SRS extension).
   - Update the implementation status column in `docs/shops/README.md` (e.g., `In Progress: FE Menu/UI (FR-01..02)` or `Implemented MVP`) so the next contributor immediately knows current shop progress.
2. Return a structured **Delivery & Scope Report** to the user:
   - **SRS Reference**: Path and version of the shop SRS used (noting any minor `v1.x` SRS update made in Stage 1).
   - **AC Traceability Table**: Each targeted `FR`/`AC` marked `PASS`, `PARTIAL`, or `BLOCKED` (with reason if not `PASS`), plus remaining `Pending` `FR`/`AC` of the shop.
   - **Scope Compliance**: Confirm zero unapproved `Out of Scope` additions and list all modified files.
   - **Reviewer Verdict**: Summary of Stage 3 findings and fixes.
   - **Quality Gate Results**: Exact commands executed and pass/fail status.
   - **Remaining Risks / Next Steps**: Any unfinished items or follow-up decisions needed from the BA/owner.
