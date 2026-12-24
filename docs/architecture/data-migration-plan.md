# Existing 3D World Data Migration Plan

> Safe, idempotent, non-destructive migration of LifeLingo's 35 existing buildings, 4 districts, interiors, reusable object definitions, key interactive instances, and interactions from `src/fe` into PostgreSQL.

---

## 1. Migration Strategy & Principles

1. **Zero Data Loss & Zero Visual Regression**: Existing `src/fe/public/assets/3d/**` files and Three.js rendering code remain intact as fallback until API-driven rendering is fully verified.
2. **Code-First Schema + Idempotent Seed (`schema-extras.sql`)**:
   - Hibernate (`ddl-auto: update`) creates all `world` tables, constraints, and indexes from JPA entities.
   - `src/be/src/main/resources/db/schema-extras.sql` adds cross-module FKs (linking existing `npc_employees.building_id`, `npc_knowledge.building_id`, `npc_learning_scenarios.building_id` → `buildings.id`) and runs **idempotent `INSERT ... ON CONFLICT DO NOTHING`** statements so the seed can be executed repeatedly without creating duplicates.
3. **Stable Identifiers (`code`)**:
   - Every entity uses a deterministic, human-readable `code` (e.g., world `maple-city`, zones `zone-maple-street`, `zone-food`, `zone-market`, `zone-garden`, buildings matching existing frontend IDs `cafe`, `market`, `cinema`, `pharmacy`, `gas-station`, `hotel`, etc.).
   - **Critical Compatibility Rule**: `cafe` is seeded first with `id = 1` (or matched by `code = 'cafe'`) so existing `npc_employees.building_id = 1`, `npc_knowledge.building_id = 1`, and `npc_learning_scenarios.building_id = 1` remain 100% consistent.
4. **Coarse-Grained Asset Rule**:
   - Static architectural shells (`/assets/3d/buildings/*.glb`, `/assets/3d/previews/*-exterior.glb`, `/assets/3d/rooms/*.glb`) are registered as single `assets` rows referenced by `buildings.exterior_asset_id` and `scenes.shell_asset_id`.
   - Individual decorative sub-meshes inside GLBs are **not** exploded into database rows.
   - Interactive, inspectable, seatable, or learning-linked objects (e.g., Cafe's 14 vocabulary anchors + 3 seats, Gas Station's key interactive equipment, GS25/Pharmacy/Cinema key stations) are seeded as `object_definitions` + `object_components` + `object_instances` + `object_interactions`.

---

## 2. Step-by-Step Rollout Phases

| Phase | Action | Verification |
|---|---|---|
| **1. Schema Creation** | Deploy JPA entities in `com.lingolife.backend.world.entity`; Hibernate creates tables non-destructively. | `EntityInheritanceArchitectureTest`, `WorldArchitectureTest`, startup against PostgreSQL. |
| **2. Seed Reference Catalog** | Idempotent SQL in `schema-extras.sql` seeds `worlds`, 4 `world_zones`, `building_types`, `asset_categories`, `assets`, `object_categories`, reusable `object_definitions`, `object_components`, and `interaction_definitions`. | Re-run startup twice; verify row counts stay identical (`ON CONFLICT DO NOTHING`). |
| **3. Seed All 35 Buildings & Scenes** | Seed all 35 buildings with exact coordinates, `facing_side`, dimensions, exterior assets, ground floors, primary entrances, outdoor + interior scenes, spawn points, and entry/exit `scene_transitions`. | Compare exported API payload against `city/index.json` & `rooms/index.json` — zero coordinate drift. |
| **4. Seed Interactive Interior Objects** | Seed Cafe, Store, Cinema, Pharmacy, and Gas Station `scene_zones`, `object_instances` (including parent-child examples like Counter → POS Terminal / Espresso Machine), and `object_interactions` linked to `learning` vocabulary/scenarios. | Verify `GET /api/world/scenes/{code}/objects` returns exact positions and components. |
| **5. Frontend Dual-Mode Integration** | Frontend `worldApi` fetches world/zones/buildings/scenes lazily with TanStack Query caching, merging/hydrating over existing static config with graceful fallback when offline. | `tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`. |
| **6. Gradual Hardcode Removal (Future)** | Once API is verified in production across all 35 buildings, retire duplicate hardcoded layout tables one shop at a time. | Visual & Playwright regression checks. |

---

## 3. Rollback & Safety

- Because all new tables are additive and existing frontend static JSON/GLB files are untouched, rolling back requires zero destructive SQL and cannot break existing gameplay.
- Cross-module FK constraints in `schema-extras.sql` are guarded with `IF NOT EXISTS` and only applied after `cafe` (`id = 1`) is guaranteed present.
