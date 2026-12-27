# LifeLingo V6 → V6.1 Database Validation and Rollout Guide

## Status

This guide describes the V6.1 design package and disposable PostgreSQL validation. It is **not** a production migration script or approval to change a retained database. No production endpoint was used. The repository's current runtime rule is code-first JPA plus idempotent `db/schema-extras.sql`; V6.1's workflow role/function DDL is not wired into Spring startup. Reconcile that path before production rollout. Do not add Flyway or use `ddl-auto=create` / `create-drop` against retained data.

## V6.1 changes

V6.1 keeps V6's 64 tables and adds no domain table. It corrects the composite uniqueness required by the building-entrance target-scene FK, maps `building_entrances.world_id` in JPA/import, includes the optional `player_checkpoints.player_character_id`, aligns `version` columns with `BaseEntity`, seeds schema-version 1 for all 17 component types, and tightens concurrent/security-sensitive writes. SQL adds scoped app-role revokes, a non-login `lifelingo_workflow_executor`, fixed-search-path atomic functions, NPC/scene pairing locks, hierarchy guards, and a per-NPC/day schedule write lock before the GiST exclusion constraint.

The catalog seed in this folder is disposable validation data for existing `cafe`, `market` and `cinema` codes. It is not approved runtime shop content. No building coordinate, world geometry or FE scene is moved by V6.1.

## Disposable PostgreSQL validation

Use only a database whose name starts with `lifelingo_v61_test`. The concurrency runner refuses other names. Record the PostgreSQL version and do not reuse production credentials.

1. Generate PostgreSQL DDL from `LifeLingo_Database_V6_1.dbml` using `@dbml/cli`.
2. Create an empty disposable database, apply generated DDL, then apply `LifeLingo_V6_1_constraints.sql`.
3. Run `NpcWorldSeedPostgresIntegrationTest` with `ddl-auto=validate` and bootstrap enabled. This creates the baseline world/building/scene rows and seeds static NPCs.
4. Apply `LifeLingo_V6_1_seed.sql` twice. It uses upserts/unique conflict handling and is safe for repeated test runs.
5. Run `LifeLingo_V6_1_validation.sql`. It creates transaction-local negative fixtures and rolls them back. Review the EXPLAIN plan as a small smoke test only.
6. Run real multi-connection scenarios:

   ```powershell
   python docs/database/v6_1/LifeLingo_V6_1_run_concurrency.py `
     --database lifelingo_v61_test_fresh `
     --host 127.0.0.1 --port 55439 `
     --psql 'C:\Program Files\PostgreSQL\17\bin\psql.exe'
   ```

   Pass credentials through the PostgreSQL environment when needed. The script uses Python standard library and `psql`; each run writes uniquely named fixtures to the disposable database. Recreate the database to get a clean fixture state.

7. Run the full backend Maven verification suite and record exact results. The PostgreSQL integration test is conditional and must be run separately with:

   ```powershell
   mvn "-Dlifelingo.v61.pg.url=jdbc:postgresql://127.0.0.1:55439/lifelingo_v61_test_fresh" `
     "-Dlifelingo.v61.pg.username=lifelingo_v61_login" `
     "-Dtest=NpcWorldSeedPostgresIntegrationTest" test
   ```

The current local validation completed on PostgreSQL 17.6. The runner reports C1–C7, C9 and P1 PASS; C8 is blocked because the schema contains no seats, orders, inventory or stock. This result is correctness testing, not a concurrent-user load test.

## Production preflight — not yet cleared

Before a future reviewed rollout:

- Inspect deployed DDL and role membership; do not infer it from repository files.
- Back up and verify restore, record row counts and schema checksums.
- Compare deployed schema to V5 root DBML/constraints and this V6.1 package. The requested `docs/database/v5/` folder is absent; V5 sources are currently at repository root.
- Inventory/backfill `building_entrances.world_id`; report cross-world rows before setting constraints.
- Backfill missing `version` columns to zero and validate all rows before enabling optimistic locking.
- Inventory every existing `(component_type, schema_version)` and author a reviewed JSON Schema for each before enforcing registry FKs. The 17 fixture schemas are not proof that existing production configs match.
- Implement Java service adapters for atomic SQL functions. Derive player ownership from the authenticated service context; never trust a client-supplied player ID. Verify the app role cannot bypass message, progress, token, XP, state, or audit workflows.
- Confirm schema initialization and role grants are applied in a controlled environment consistent with the repository's code-first rules.
- Run PG/JPA validation, permissions, negative constraints, race tests, representative-volume EXPLAIN and restore/rollback rehearsal on a production-like copy.
- Review catalog rows against `docs/LINGOLIFE_SHOPS_SRS.md`, `docs/shops/README.md`, and each target shop SRS before importing runtime data.

Until those gates pass, status remains `REQUIRES TARGETED FIXES`.

## Rollback guidance

No production change was made in this task, so no production rollback is required. For a future additive rollout, first disable the feature/read switch and route traffic to the prior application contract. Preserve new nullable/additive columns and rows during the rollback window. Do not drop `version`, `player_character_id`, registry schemas or legacy vocabulary keys while any application can read/write them. Revert a code-first schema deployment only after confirming no retained data depends on the new structures; use a reviewed data-preserving rollback plan, not `ddl-auto=create` or a destructive drop.
