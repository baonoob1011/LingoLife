# LifeLingo Database V6 Architecture Audit

**Verdict: `REQUIRES TARGETED FIXES`**

V6 is a proposed design package, not a verified production schema. The V5 DBML and companion SQL are available in the repository; no V5 validation SQL file was found. Current Spring Boot source is readable, but no production or test database was connected. Docker Desktop's PostgreSQL engine was not running and `psql` was unavailable, so PostgreSQL DDL, `EXPLAIN ANALYZE`, repeated apply, and true concurrency tests are **NOT RUN**.

## Scope and evidence

Reviewed the 1,477-line V5 DBML (51 declared tables), V5 companion SQL, current `BaseEntity`, current JPA mappings, `WorldBootstrapRunner`, building import/controller/API code, existing FE building catalog integration, and shop SRS constraints. V6 retains V5 and adds 13 tables (9 catalog/vocabulary/component-schema + 4 character tables), for 64 tables total. The added shop data in `LifeLingo_V6_seed.sql` is disposable test fixture data. Cafe and cinema samples match their SRS; the market fixture uses the convenience-store water example but does not approve GS25 production content.

The current mapped table names include `users`, `roles`, `permissions`, `player_profiles`, `avatars`, `player_checkpoints`, `player_settings`, `worlds`, `world_zones`, `building_types`, `buildings`, `building_entrances`, `scenes`, `scene_transitions`, `spawn_points`, `player_characters`, `character_appearances`, `character_equipment`, and `cosmetic_items`. The last four are present in Java source but absent from V5 DBML. `BaseEntity` declares `@Version Long version`; several current world/building JPA table definitions in V5 omit that inherited column. V6 adds it for the current mappings. This is schema drift until tested against a real disposable PostgreSQL schema.

## V5 table inventory

| Area | Tables |
| --- | --- |
| Auth/security (9) | `users`, `auth_sessions`, `refresh_tokens`, `verification_tokens`, `roles`, `permissions`, `user_roles`, `role_permissions`, `security_audit_logs` |
| Player (4) | `player_profiles`, `avatars`, `player_checkpoints`, `player_settings` |
| World/navigation (10) | `worlds`, `world_zones`, `building_types`, `buildings`, `building_floors`, `scenes`, `scene_zones`, `spawn_points`, `building_entrances`, `scene_transitions` |
| Assets/objects (9) | `asset_categories`, `assets`, `object_categories`, `object_definitions`, `object_components`, `object_instances`, `interaction_definitions`, `object_interactions`, `object_states` |
| NPC (10) | `npc_roles`, `npcs`, `npc_actions`, `npc_knowledge`, `npc_animations`, `npc_waypoints`, `npc_routines`, `npc_routine_steps`, `npc_behaviors`, `npc_schedules` |
| Conversation/memory (4) | `npc_conversations`, `npc_messages`, `npc_player_relationships`, `npc_memories` |
| Learning (5) | `npc_learning_scenarios`, `npc_learning_objectives`, `npc_learning_sessions`, `npc_learning_feedback`, `npc_learning_objective_progress` |

V5 explicitly declares PKs, FKs, checks, uniqueness, indexes and `ON DELETE` / `ON UPDATE` for the tables above. The companion SQL additionally defines 7 partial unique indexes, 5 partial lookup indexes, one GiST schedule-overlap exclusion, 6 triggers, 9 functions (6 guards plus 3 helpers), and three `NOLOGIN` capability roles. These declarations do not prove a deployed database has those objects.

## Findings by severity

### High

1. **V5 role grants do not force critical workflows through their atomic helpers.** `lifelingo_app` receives `SELECT, INSERT, UPDATE, DELETE` on every table; only audit-log update/delete/truncate are revoked. It can directly insert messages, alter sequence counters, modify XP/progress or object state, bypassing `append_npc_message` and `complete_learning_objective_and_award_xp`. Repository search found no Java call sites for these SQL helpers. The functions are invoker-rights and do not solve this bypass. Define the Spring service transaction/locking contract and a narrow role/table grant design before production. Do not flip the functions to `SECURITY DEFINER` without fixed `search_path`, ownership review, execution grants, and caller authorization analysis.
2. **Inherited JPA version is not synchronized with V5 world table definitions.** Current `BaseEntity` has `@Version`, which Hibernate maps in all extending entities, while V5 lacks `version` on some currently mapped `worlds`/`world_zones`/building/scene tables. Existing records must be backfilled to zero and validated before optimistic locking can be trusted. `schema_version` on object components has a different purpose and must stay distinct.
3. **Nullable composite FK can let an NPC be detached from an interior building.** `npcs.building_id` is nullable and V5's composite `(scene_id, building_id)` FK uses default `MATCH SIMPLE`; a null building id makes that FK pass even when the scene belongs to a building. V5 has no check/trigger pairing NPC building to scene building. V6 proposes row-locking guard triggers for NPCs and waypoints and a scene-update guard, but the race behavior has not been run against PostgreSQL and must pass the two-session test before the invariant is claimed.
4. **No actual PostgreSQL validation evidence.** The repository has no `LifeLingo_V5_validation.sql`; V5 does not provide a runnable test result. Extensions, SQL syntax, object names, actual JPA compatibility, role grants and concurrency behavior remain unverified.

### Medium

1. V5 has no shop/product pricing model and stores interaction vocabulary as `object_interactions.vocabulary_key`; there is no normalized lexical sense/audio link. V6 adds normalized catalog, modifiers and vocabulary tables. Price uses exact `numeric(12,2)` and currency is carried by a building catalog.
2. V5 `object_components` has one row per `(object_definition_id, component_type)` and validates only a small subset of JSON keys. Its hard-coded collider SQL accepts one `shape`; it cannot represent multiple colliders cleanly. V6 keeps one component per type, allows a `shapes` array, adds immutable versioned `component_schemas`, and leaves complete JSON Schema validation to backend code. That backend validator and integration tests do not exist in this design package.
3. `building_entrances` has no unique constraint/index for a single primary entrance. V6 adds a partial unique index and composite world FKs. Existing `world_id` backfill and cross-world conflicts need audit before `NOT NULL`/FK enforcement.
4. Asset rows have URI, type, scale and pivot metadata but no explicit content hash or byte size. FE's GLB cache/performance and DB query latency are separate concerns; V6 does not claim an FPS gain from database indexes. Add hash/size only if asset deployment/cache invalidation uses them.
5. `object_states` scope/owner and scope-aware uniqueness are good, but the broad app grant lets callers mutate rows outside a service authorization check. Persistent/shared/player-scoped state needs a documented service ownership boundary.
6. `npc_learning_feedback` stores message/conversation/session references but no explicit player id; current FKs tie message to conversation and session to conversation where supplied. API/service must still check the current player's ownership. Existing SQL roles do not create row-level per-player authorization.
7. NPC memory has active/expiry/importance fields and cleanup indexes, but retention duration, deletion policy and audit/privacy policy are not specified. Security logs are immutable except FK anonymization, but retention, export, and partitioning are not specified.
8. V5 grants broad table rights to a `lifelingo_app` role; role memberships, default privileges for future objects, actual login roles and schema ownership are absent. The `readonly` column grants are an improvement but have not been verified as deployed.
9. Static world/building data is still partly authored in FE (`city.ts`/render registry). FE applies API metadata after checking it against hardcoded footprints; DB structure alone does not make the scene data-driven or remove those source dependencies.

### Low

1. Most static/reference rows inherit audit timestamps and versions through JPA in the current architecture. Confirm whether all are truly mutable entities; avoid adding a second schema-level `schema_version` concept to ordinary rows.
2. Catalog currency validates a 3-letter uppercase shape, not ISO 4217 membership. Backend should validate against a maintained ISO code set. No currencies table is added because one is not otherwise needed.
3. Catalog sample products/prices are test fixture values, not approvals for Wave 1 SRS changes or production content.

## Integrity and concurrency review

**DB-declared in V5**: world-zone/building world composite FK; scene/building/world and scene/floor/building composite FKs; entrance floor/building and target spawn/scene; transition target spawn/to-scene; object instance scene-zone and parent-scene; NPC spawn type guards; NPC schedule same-role/scene composite FKs; learning progress objective/session scenario composite FKs; exact-one target checks for object interactions and NPC behavior; state scope/player pairing; finite/range/enum checks; partial uniqueness for active conversation, token, messages, interactions and states; row-locked message sequence and XP helper functions.

**Requires application or additional DB work**: player ownership/authorization, price validation at purchase time, refund/idempotency contract, state mutation permissions, direct writes bypassing atomic functions, seat ownership, inventory/stock, NPC world membership with nullable composite key, complete JSON Schema validation, asset licensing/content verification, and live cache invalidation. `MAX(sequence)+1` is correctly avoided in the helper, but only if append callers use it. PostgreSQL FKs do not automatically create child-side indexes; inspect actual query plans and missing FK indexes against production-sized fixtures.

**Concurrency decisions**:

- Message append: conversation `FOR UPDATE`, idempotency key, unique sequence; valid only through helper/service path.
- Active conversation: partial unique `(player_id,npc_id)` arbitration plus service reread of winner.
- XP: progress then profile row lock and one-time award in helper; direct app DML presently bypasses it.
- Hierarchy: advisory transaction locks serialize category or per-scene parent changes; validate two-transaction opposing-edge race.
- NPC schedule: GiST exclusion rejects overlapping active ranges; test adjacent half-open ranges.
- Refresh token: partial uniqueness limits active token per session, but no complete atomic rotation/replay function or tested service transaction is present.
- Checkpoint: inherited `@Version` is intended, but exact SQL column parity is missing in V5 tables.
- Seats and player pose: no seat booking table or per-frame persistence should be introduced for 10–20 players; use authoritative runtime state. Inventory/order concurrency is blocked because V5 has no stock/order model or approved business contract.

## V6 model decisions

- One product may be listed in many building-specific catalogs; each catalog item owns exact decimal price and availability. Modifier groups/options are per catalog item, so store-specific price/customization remains representable without JSONB product blobs.
- A product may point to a reusable `object_definition`; no direct GLB URL is duplicated in product data.
- Vocabularies represent a lexical entry; senses carry Vietnamese meaning and example; interaction bindings connect an interaction to one or more senses. Legacy `vocabulary_key` remains until callers/data are migrated.
- `component_schemas` stores immutable component type/version JSON Schema. Object component rows reference a schema version. PostgreSQL checks structural shape and core safety; backend is responsible for full standards-compliant JSON Schema validation.
- Building entrance `world_id` makes owning-building and destination-scene same-world integrity expressible with composite FKs. This is deliberate denormalization for an invariant.
- NPC and NPC waypoint building-to-scene pairing is guarded by V6 triggers because nullable composite FK columns otherwise skip enforcement under `MATCH SIMPLE`; the trigger and scene-move race is still unverified.
- Existing character JPA tables are added because source evidence proves they exist; no assumed production rows are invented.
- No inventory, orders, reservations, film schedules, or multiplayer position tables are added because purchase/stock/seat contracts are not present in source and would exceed confirmed data needs.

## Scorecard

Equal weighting: each category contributes `score / 12` to the overall score. Scores assess design evidence only; V6 gets no “tested” bonus for unrun SQL.

| Criterion | V5 | V6 | Evidence / related check | Main risk | To reach 10/10 |
| --- | ---: | ---: | --- | --- | --- |
| Flexibility | 7 | 8 | Reusable scenes/definitions/components; catalogs and component schema registry added. | FE remains partly hard-coded. | Data-driven FE contract, compatibility and editor workflow verified. |
| Extensibility | 7 | 8 | Products, modifiers, senses and bindings are normalized. | No backend API/mappers or content migration yet. | Implement reusable services and shop-by-shop SRS content. |
| Scalability | 6 | 7 | Bounded scene concepts, indexes, static catalog; ephemeral positions excluded. | Query plans and realistic volume not measured. | Load test expected users/data and prove cache/query behavior. |
| Normalization | 6 | 8 | Price/currency per catalog; multiple senses and item modifiers. | Legacy vocabulary key and duplicated world integrity key require migration. | Backfill, duplicate review and post-migration constraints pass. |
| Data integrity | 7 | 8 | Existing composite FKs/checks plus entrance world and primary entrance fixes. | NPC nullable composite FK; SQL not executed. | Close all NULL loopholes and run PG negative/FK tests. |
| Performance | 7 | 7 | Existing query indexes; bounded scene/catalog proposal. | No `EXPLAIN ANALYZE`; DB indexes do not prove renderer FPS. | Measure query p95 and asset response, benchmark FE separately. |
| Maintainability | 6 | 7 | Component schema versioning, clean catalog tables and migration guide. | JPA/V5 drift and no validation test artifact. | Align every mapped field, add contract tests and CI PG service. |
| Reusability | 7 | 8 | Shared product/object definitions and reusable catalog rows. | No proven multi-building API/consumer. | Test one product in multiple shops and multiple menus per building. |
| Modularity | 7 | 7 | Feature-level world/entities and explicit service layers exist. | Current schema package ownership/role grants untested. | Verify module boundaries and stable public data contracts. |
| Security | 5 | 6 | RBAC, audit immutability, readonly column grants described. | Broad app DML bypasses atomic operations; row ownership remains app-level. | Least-privilege roles, authorization tests, secure function ownership/search path. |
| Concurrency | 7 | 7 | Locks, unique indexes, exclusion and `@Version` intent. | No concurrent runs; app can bypass helpers; refresh rotation incomplete. | Run two-session races and prove every write path is serialized/idempotent. |
| Business coverage | 6 | 8 | Shops, NPC learning, assets, catalog modifiers, vocabulary now represented. | Orders, inventory, seating lifecycle deliberately absent. | Approve and model only concrete next workflows with SRS and tests. |

**Overall**: V5 `6.50 / 10`; V6 proposal `7.42 / 10`. These are architecture-review scores, not runtime measurements or release certification.

## Verification ledger

| Check | Result | Evidence/limit |
| --- | --- | --- |
| V5 table and SQL object inventory | PASS (repository text inspection) | 51 DBML `Table` declarations; companion SQL object definitions reviewed. |
| Current JPA source mapping review | PARTIAL | `BaseEntity`, current world/profile/character mappings and bootstrap read; no live schema. |
| V5 validation SQL suite | NOT FOUND | No matching file exists in repository. |
| V6 DBML → PostgreSQL SQL generation | PASS | `npx --yes -p @dbml/cli dbml2sql docs/database/v6/LifeLingo_Database_V6.dbml --postgres -o <temporary file>` completed successfully. |
| PostgreSQL schema creation | NOT RUN | Docker daemon unavailable; no `psql` binary. |
| V6 constraints idempotent re-apply | NOT RUN | Requires disposable PostgreSQL. |
| V6 seed applied twice | NOT RUN | Requires disposable PostgreSQL and baseline world fixtures. |
| Constraint negative/FK/null cases | NOT RUN | Validation SQL created; not executed. |
| Two-session concurrency C1–C9 | NOT RUN | See concurrency file; no PostgreSQL test runtime. |
| EXPLAIN ANALYZE | NOT RUN | Query added to validation SQL; no DB or representative rows. |
| Production DB connection/write | NOT RUN | No production database connection was made. |

## Implementation order

1. Bring up disposable PostgreSQL in CI/local and validate V5 DDL + companion SQL before migration work.
2. Resolve high findings: inherited versions, NPC scene/building pairing, and app direct-DML bypass of atomic operations.
3. Reconcile current JPA schema with V5/V6 (character tables and avatar legacy mapping) and only then publish a reviewed migration.
4. Add V6 normalized tables and tests, then MapStruct/service/API contracts; migrate legacy vocabulary keys and authoritative SRS catalog data.
5. Connect FE catalog/scene loading incrementally, keep rendering culling local, and measure database query performance separately from FPS.
6. Run full PostgreSQL/JPA validation, concurrency suite, security role review, backup/rollback rehearsal, and update release status.

Until items 1–4 are completed, the design is **not production-ready**.
