# LifeLingo V5 → V6 migration guide

## Status

This is a migration plan, not an executable production migration. Do not apply it to a live database until the blocking decisions and target-DB tests below pass. The repository does not define Flyway; use a reviewed one-off SQL change/DBA deployment and then keep JPA/schema-extras aligned. Never use `ddl-auto=create` or `create-drop` against retained data.

## V6 scope

V6 retains the V5 model and adds:

- Five normalized catalog tables: `products`, `shop_catalogs`, `shop_catalog_items`, `product_modifier_groups`, `product_modifiers`.
- Three vocabulary tables: `vocabularies`, `vocabulary_senses`, `interaction_vocabulary_bindings`.
- `component_schemas`, a versioned immutable JSON Schema registry referenced by `object_components`.
- Four JPA tables already present in backend source but absent from the V5 DBML: `player_characters`, `character_appearances`, `character_equipment`, `cosmetic_items`.
- `building_entrances.world_id` plus composite FKs to the owning building and destination scene, and a partial unique index for at most one primary entrance per building.
- `version` for current JPA entities that inherit `BaseEntity.@Version` but whose V5 table definitions omit it.

No building, shop position, scene coordinate or runtime state is changed by the design. `V6_seed.sql` is test fixture data only. It references existing `cafe`, `market` (currently named GS25 in the building catalog) and `cinema` codes. Cafe and cinema sample items/prices match their SRS; the generic water fixture uses the convenience-store SRS example but does not establish approved GS25 content. Do not promote these fixtures to runtime seeds without the shop SRS process.

## Preflight and backup

1. Pick a disposable database created specifically for this test. Record PostgreSQL version, extensions, role membership, schema owner, and current schema checksum.
2. Take a verified backup and record row counts for all tables before any real migration.
3. Compare deployed DDL to V5 DBML and `LifeLingo_V5_constraints.sql`; do not infer production state from repository files.
4. Run orphan, duplicate, invalid enum, non-finite transform, cross-world, and duplicate-primary-entrance queries. Export conflicting rows for review; do not delete or normalize them automatically.
5. Confirm all Spring Boot services/entities using a changed table and all consumers of response DTOs. The current repository still has hardcoded FE scene models; V6 data design does not by itself make the backend authoritative for rendering.

## Ordered rollout

### 1. Resolve existing drift first

- Current `BaseEntity` maps inherited `id`, `created_at`, `updated_at`, and `@Version version`. V5 has version columns only on selected tables. Add/backfill `version = 0` and `NOT NULL` for each currently JPA-mapped table that is missing it, including the world/building/scene entities, before relying on `ddl-auto:update`. Keep `schema_version` on object component config separate from optimistic-lock `version`.
- V5 `player_profiles.avatar_asset_id` is documented as legacy while JPA selects `avatar_id`. Preserve both until a reviewed mapping/backfill proves each old asset reference can map to an `avatars.id`. Do not drop the legacy field as part of this V6 rollout.
- V5 DBML omits four existing character JPA tables. Check deployed rows/tables first; create only missing tables and preserve any existing content. Align the exact SQL types and FK actions with the V6 DBML.
- Existing building import is in `WorldBootstrapRunner`/`BuildingImportService`; confirm its upsert and transaction behavior against a disposable DB before changing catalog ownership.

### 2. Add additive structure

1. Add `building_entrances.world_id` nullable.
2. Backfill it from the owning building (`UPDATE ... FROM buildings`) and report rows whose target scene belongs to a different world. Resolve conflicts explicitly.
3. Add the unique referenced `(id, world_id)` indexes/constraints if absent; then add entrance composite FKs, validate them, and set `world_id NOT NULL`.
4. Add missing BaseEntity `version` columns with `DEFAULT 0`, backfill nulls, validate nonnegative values, then enforce `NOT NULL`.
5. Create new V6 tables and FKs in the order represented by V6 DBML. Keep product price columns `numeric(12,2)`; never convert them to float.
6. Apply `LifeLingo_V6_constraints.sql` after reviewing extension privilege, function owner, role grants and existing object names. Its V5 carry-forward grants are not a least-privilege production policy; see audit blockers.
7. Before adding/validating `fk_object_components_schema_version`, inventory every existing distinct `(component_type, schema_version)` in `object_components` and publish an approved immutable registry row for each pair. The test seed includes only COLLIDER, SEAT, LIGHT and INTERACTABLE v1; it is not a complete production schema registry. Do not insert a permissive catch-all schema for unknown component types. This is a cutover blocker until all existing component configs have reviewed schemas and backend validation tests. Backend validates JSON Schema; database checks structural and key invariants.

### 3. Data migration and cutover

- Backfill approved products/catalog items from authoritative shop SRS and current runtime data. Keep `V6_seed.sql` confined to the disposable test DB.
- Map `object_interactions.vocabulary_key` to `interaction_vocabulary_bindings` only where a vocabulary sense is identified. Keep the old key readable through a compatibility window; count unresolved keys and remove only after FE/BE consumers migrate.
- Never infer inventory, stock, seats, orders or prices from catalog rows. V6 does not add inventory/order/booking persistence.
- Deploy backend mappers/services/API contract after additive schema exists. FE should request bounded scene/zone DTOs, cache asset URLs by content hash, and keep culling/LOD local. Do not send per-frame transforms to PostgreSQL.
- Enable V6 catalog reads behind a backend feature switch after row counts and API contract checks pass. Roll back the switch first if errors occur.

## Validation gates

On a fresh disposable PostgreSQL instance: generate DDL from V6 DBML, apply V6 constraints, apply seed twice, apply validation SQL, and run C1–C7 from the concurrency plan in separate clients. Verify constraint/index validity and compare response data to FE source fixtures. Run `EXPLAIN (ANALYZE, BUFFERS)` for representative scene/catalog reads. Test JPA schema compatibility against the same PostgreSQL version with `mvn verify` and `ddl-auto=validate` in an isolated profile.

Current result: PostgreSQL creation/SQL execution and concurrency tests are `NOT RUN`; Docker Desktop daemon is unavailable and `psql` is not on PATH. No production database was connected.

## Rollback

Use feature-flag rollback to return reads to the prior contract. Preserve additive tables and columns until the rollback window closes. Do not drop new tables, old vocabulary keys, `avatar_asset_id`, or version columns while any deployed application can still read/write them. If a bad catalog row was added, disable/archive that row in the disposable or approved environment; do not delete purchase/learning history.
