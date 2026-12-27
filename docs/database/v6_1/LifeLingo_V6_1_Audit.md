# LifeLingo Database V6.1 Final Architecture Audit

**Verdict: `REQUIRES TARGETED FIXES`**

V6.1 fixes the database integrity and atomic-write issues verified in this audit, but it is not ready to become the application's production persistence contract. Critical workflow functions are not called by Java services, component JSON Schema validation is not implemented in the backend, and the V6.1 database package is not wired into the code-first runtime. These are targeted integration gaps; no production database was contacted or changed.

## Scope and source of truth

Reviewed root `AGENTS.md`, `src/be/AGENTS.md`, `src/fe/AGENTS.md`, available V5 DBML/SQL, V6 DBML/SQL, all V6.1 artifacts, JPA entities and repositories, `BaseEntity`, world/bootstrap/import code, NPC seed/service/tests, and FE building/NPC/world consumers. The requested `docs/database/v5/` directory does not exist in this checkout; V5 files are at repository root (`LifeLingo_Database_V5.dbml`, `LifeLingo_V5_constraints.sql`). V6/V6.1 are design and validation packages; application runtime remains governed by JPA and `src/be/src/main/resources/db/schema-extras.sql`.

V5 declares 51 tables. V6 adds 13 tables (catalog, vocabulary, component schema registry, and character persistence) for 64. V6.1 retains those tables and corrects constraints, columns and workflow functions; it adds no domain table. Test catalog rows are disposable fixtures and do not authorize shop content changes under the SRS gate.

The 51 V5 tables cover auth/security (9), player (4), world/navigation (10), assets/objects (9), NPC (10), conversation/memory (4), and learning (5). V6's 13 additions are five catalog/modifier tables, three vocabulary/sense/binding tables, `component_schemas`, and four character/appearance/equipment/cosmetic tables.

## Findings by severity

### High — remaining release blockers

1. **Atomic SQL workflows have no Java call sites.** The new role denies direct message/progress/token/state writes, but source search found no caller for `append_npc_message`, `complete_learning_objective_and_award_xp`, `rotate_refresh_token`, `revoke_auth_session`, `initialize_learning_objective_progress`, or `update_object_state`. Existing repository flows have not been proven compatible with these grants. A backend service/repository adapter and service-level authorization tests are needed before applying the grants to a running application.
2. **Ownership checks still depend on backend authorization.** `update_object_state` accepts `p_player_id` and only compares it to a player-scoped row. A database caller can supply another ID. It is safe only when the service derives ownership from `CurrentUserService` and passes the authenticated identity; this path is not implemented or verified. Learning objective initialization has the same service-ownership requirement.
3. **Component registry is populated, but standards validation is not wired.** V6.1 seeds immutable active schema versions for all 17 supported component types, and PostgreSQL validates schema references plus collider/config structural constraints. No Java JSON Schema validator is connected to component writes, so arbitrary type-specific properties are not yet proven valid.
4. **The V6.1 package is not the live schema deployment path.** Root rules require JPA code-first with Hibernate `ddl-auto:update` and `schema-extras.sql`; the V6.1 SQL uses explicit workflow roles and function ownership and is not applied by Spring startup. No reviewed production rollout was executed. Keep it as a disposable design/test package until these boundaries are reconciled.

### Resolved in V6.1 with PostgreSQL evidence

- `@Version` parity: V6.1 declares inherited `version` columns for all applicable entities and includes `player_checkpoints.player_character_id`; fresh DBML-generated PostgreSQL 17.6 schema passes Hibernate `ddl-auto=validate`.
- NPC and scene ownership: scene-child triggers lock the scene row `FOR UPDATE`. The two-connection C9 race left no NPC/scene building mismatch.
- Hierarchy cycles and duplicate state: advisory-locked ancestry validation rejected one inverse-edge write; partial unique indexes and compare-and-swap allowed one state writer.
- Message concurrency and token replay: message idempotency returned one row for concurrent retries; refresh race produced one rotation and one replay revocation.
- App-role bypass: direct message/progress/token/object-state writes, profile XP writes and audit updates are denied; the app role can call the granted workflow functions. The function owner is a non-login role and functions use a fixed `search_path`.
- NPC schedule race: the initial true race exposed a GiST deadlock. V6.1 now takes a per-NPC/day advisory transaction lock before the exclusion constraint; rerun produced one accepted schedule and one rejected overlap.

### Medium and scope limitations

- Product, inventory, stock, orders, refunds and seat reservations are not represented. C8 is blocked, not passed. Do not infer stock from `shop_catalog_items.is_available`.
- FE still has authored building/render metadata and models. V6.1 DB design does not prove FE is fully data-driven or that database query latency improves rendering FPS.
- The EXPLAIN fixture is small: 35 buildings, 3 active catalogs, 3 returned catalog items. It is a plan smoke check, not a representative data-volume benchmark.
- `building_entrances.world_id` is intentionally duplicated to express a composite same-world FK. Existing production backfill/conflict review is not performed.
- The current NPC JSON catalog has 80 unique codes, but one code (`market_CUSTOMER_02`) uses mixed case while the rest are uppercase. It works with exact code matching today; normalize only with a deliberate compatibility/seed migration because the bootstrap is add-only.
- The validation and concurrency scripts leave uniquely named rows in the disposable database; recreate that database between repeated long-running suites if fixture growth matters.

## Model and architecture review

| Area | V6.1 evidence and remaining boundary |
| --- | --- |
| World/building | `worlds`, `world_zones`, `buildings`, floors, scenes, entrances, spawn points and transitions use stable codes and composite world relationships. Java now maps and populates entrance `world_id`. Coordinate and collider data remain in source/runtime contracts; no coordinate was changed by this audit. |
| NPC | `npcs` has stable `npc_code`, required scene/role, optional building and spawn point. Child trigger enforces nullable building-to-scene pairing. Java seed is add-only/idempotent and protected by a transaction advisory lock. PostgreSQL test seeded 80 NPC rows and two readers received the same 24 NPCs for `maple-street`; no per-frame position write was added. |
| Interiors/assets | Definitions/components are reusable; components reference `(component_type, schema_version)`. Registry supports 17 component types. Multi-collider arrays are accepted by SQL structural checks. Full JSON Schema enforcement and GLB asset content validation remain service/deployment tasks. |
| Catalog/learning | Products, catalogs, exact decimal prices, modifiers, vocabularies, senses and interaction bindings are normalized. Test fixture seed is idempotent and not production shop content. Price/XP authority must remain server-side. |
| Object state | Partial unique scope indexes prevent duplicate shared/player rows. `update_object_state` uses expected-version CAS. Player ownership remains a Java service obligation and no Java function adapter exists. |
| Security | `lifelingo_workflow_executor` is `NOLOGIN NOINHERIT`, owns privileged functions, receives column/table grants, and has no schema CREATE. `lifelingo_app` direct DML is narrowed on sensitive tables. Permission tests passed on PostgreSQL. Row ownership cannot be inferred from an arbitrary function parameter. |
| Concurrency | C1–C7 and C9 were run with two separate `psql` processes; C8 is blocked because its domain tables do not exist. The JDBC seed test raced two bootstrap callers and compared two scene reads. No 10–20-player stress test was run. |

## Scorecard

Equal weighting: `overall = sum(criterion score) / 12`. Scores are architecture judgments on a 0–10 scale. `PASS` means the checked database-level criterion passed its named evidence; `FAIL` means an implementation or product boundary remains; `NOT RUN` means no suitable measurement was performed. A NOT RUN item contributes its conservative score, but is never represented as a passing test.

| Criterion | V6 | V6.1 | Status | Evidence / test | Residual risk | Condition for 10/10 |
| --- | ---: | ---: | --- | --- | --- | --- |
| Flexibility | 8.0 | 8.0 | FAIL | `LifeLingo_Database_V6_1.dbml:485,715,740,1589`; FE authored metadata at `src/fe/src/engine/buildingCatalog.ts:44-84`. | Runtime contract is not end-to-end data-driven. | BE/FE share versioned contracts; authoring, compatibility and fallback are tested. |
| Extensibility | 8.0 | 8.5 | FAIL | Catalog/modifier/vocabulary tables at DBML `1404,1425,1471,1518,1546`; schema seed at `LifeLingo_V6_1_seed.sql:124-171`. | No production catalog service or Java component validator. | Add approved SRS data through versioned service/API and prove migrations/compatibility. |
| Scalability | 7.0 | 6.5 | NOT RUN | Lookup indexes at constraints `:75-141`; fixtures were 35 buildings/80 NPC rows. | No 10–20 client load/latency test or production-sized dataset. | Measure p50/p95/p99 under representative row and client counts with pool/cache behavior. |
| Normalization | 8.0 | 8.0 | PASS | Catalog and modifier tables DBML `:1404-1517`; lexical senses `:1518-1587`; duplicate lexical regression `validation.sql:129-143`. | Legacy vocabulary key and entrance world duplication need a deployment backfill policy. | Migrate all legacy values, document intentional duplication, validate after cutover. |
| Data integrity | 8.0 | 9.0 | PASS | `player_checkpoints` DBML `:286-308`; constraints `:93-131,231-278,874-944`; collider/entrance tests `validation.sql:145-200`, NULL pairing checks `:217-249`; two-session C4/C5/C9 runner `:206-298`. | SQL package and live code-first schema are not one release path. | Run schema parity and migration/rollback on a production-like snapshot, preserving all rows. |
| Performance | 7.0 | 6.5 | NOT RUN | `validation.sql:254-285` EXPLAIN returned 3 rows, execution 0.137 ms, planning 3.130 ms, 35 buildings, warm local PostgreSQL. | Tiny fixture does not represent production or FE FPS. | Repeat at representative scale and report database p95 separately from browser FPS. |
| Maintainability | 7.0 | 7.0 | FAIL | V6.1 DBML/SQL/validation/concurrency/runner/guide are present; runner setup at `LifeLingo_V6_1_run_concurrency.py:25-85`. | No CI job applies these artifacts; migration ownership is unresolved. | Reproducible CI gate for generated DDL, JPA parity, roles, repeatability and rollback. |
| Reusability | 8.0 | 8.0 | FAIL | Shared object definitions/components DBML `:715-779`; reusable product/catalog DBML `:1404-1470`. | Multi-building reuse is not covered by a runtime API test. | Prove shared product/object definition across multiple shops with independent catalog terms. |
| Modularity | 7.0 | 7.0 | PASS | NPC service interface/implementation `NpcCatalogService.java:8-10` and `NpcCatalogServiceImpl.java:31-45`; world entities remain in world module. | SQL helper ownership is not reflected in a Java service abstraction yet. | Add explicit module-level data contracts and architecture checks for every workflow. |
| Security | 6.0 | 8.0 | FAIL | Restricted owner and grants at constraints `:1344-1406`; permission test at runner `:300-313`. | Functions are unwired; `p_player_id` cannot establish caller identity. | Wire services using current-user identity, test unauthorized calls and least privilege end-to-end. |
| Concurrency | 7.0 | 8.5 | PASS | C1–C7/C9 independent sessions at runner `:167-298`; schedule lock at constraints `:93-131`; C8 is explicitly blocked at runner `:311`. | No seat/order/stock semantics; no broad concurrent load. | Approve and test each real mutable workflow, including retries, failures and reconnect. |
| Business coverage | 8.0 | 8.5 | FAIL | Catalog seed `LifeLingo_V6_1_seed.sql:8-171`; NPC seed count/assertion `NpcWorldSeedPostgresIntegrationTest.java:54-91`. | Seating, stock, purchase and refund are not modeled or approved. | Cover approved MVP business flows without speculative persistence; verify each SRS AC. |

**Equal-weight totals:** V6 `89 / 12 = 7.42 / 10`; V6.1 `93.5 / 12 = 7.79 / 10`. V6.1's higher score reflects corrected constraints and executed database tests, not production readiness. No criterion is scored 10.

## Verification ledger

| Check | Result | Evidence and limit |
| --- | --- | --- |
| V5/V6/V6.1 source inventory | PASS | V5 has 51 declared tables; V6 and V6.1 have 64. V6.1 adds no domain table. |
| V6.1 DBML → PostgreSQL SQL generation | PASS | `@dbml/cli` generated SQL from `LifeLingo_Database_V6_1.dbml` on 2026-12-27. |
| Fresh PostgreSQL DDL + V6.1 constraints | PASS | PostgreSQL 17.6 disposable DB `lifelingo_v61_test_fresh`, generated from final DBML; constraints applied. |
| Constraints re-apply | PASS | Full V6.1 constraints script applied twice to disposable DB without error. |
| V6.1 seed twice | PASS | Two executions completed; unique catalog/lexical/schema fixture rows did not duplicate. |
| Validation SQL | PASS | Negative constraints, collider shape, primary entrance and append idempotency ran; transaction rolled back. EXPLAIN smoke returned 3 rows. |
| Hibernate schema validation | PASS | `NpcWorldSeedPostgresIntegrationTest`, PostgreSQL 17.6, `ddl-auto=validate`, 1 test / 0 failures. |
| Concurrent NPC seed and two readers | PASS | Same test: two seed calls synchronized by barrier, seed count remained 80; both scene readers got equal 24-row lists. |
| Concurrent PostgreSQL runner | PASS | C1, C2, C3, C4, C5, C6, C7, C9 and P1 passed with separate psql processes. C8 is blocked/not applicable. |
| Full backend `mvn verify` | PASS | 69 tests, 0 failures, 0 errors, 1 PostgreSQL-only test skipped without its system property; Spotless and Checkstyle passed. The PostgreSQL test ran separately and passed. |
| Production database connection/write | NOT RUN | No production credentials or endpoint used. |
| 10–20-player load test / production-sized EXPLAIN | NOT RUN | Environment and representative workload not provisioned. |

## Remaining implementation order

1. Add Spring service adapters for the workflow functions and use `CurrentUserService` for owner checks; update service/API tests to run under the restricted application role.
2. Add and test backend JSON Schema validation for `(component_type, schema_version)` before writes. Keep PostgreSQL schema FK/structural checks as a second boundary.
3. Reconcile code-first Hibernate/runtime schema management with V6.1 workflow roles and constraints, then add an isolated CI PostgreSQL gate. Do not run production changes from this audit.
4. Only after the above, rehearse additive rollout/backfill/rollback on a production-like copy. Review shop fixture rows against the SRS before any runtime content import.
5. If approved products require bookings or inventory, define their lifecycle and concurrency contract first; current C8 remains blocked.
