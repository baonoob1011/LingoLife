# LifeLingo 3D World Architecture — Entity Relationship Diagram (ERD)

> Designed for **PostgreSQL** with **code-first JPA** (`BaseEntity` with `Long` PK + `created_at` / `updated_at`), **composition over inheritance**, and clean cross-module boundaries with existing `npc`, `learning`, `conversation`, and `auth` modules.

---

## 1. Full Mermaid ERD

```mermaid
erDiagram
    worlds ||--o{ world_zones : "contains (1:N)"
    worlds ||--o{ buildings : "places (1:N)"
    worlds ||--o{ scenes : "contains (1:N)"

    world_zones ||--o{ buildings : "groups (1:N)"

    building_types ||--o{ buildings : "classifies (1:N)"
    assets ||--o{ buildings : "exteriorAsset (0..1:N)"

    buildings ||--o{ building_floors : "has floors (1:N)"
    buildings ||--o{ building_entrances : "has entrances (1:N)"
    buildings ||--o{ scenes : "has interiors (0..1:N)"
    building_floors ||--o{ building_entrances : "hosts (0..1:N)"
    building_floors ||--o{ scenes : "hosts (0..1:N)"

    asset_categories ||--o{ assets : "categorizes (1:N)"
    assets ||--o{ scenes : "shellAsset (0..1:N)"
    assets ||--o{ object_definitions : "modelAsset (0..1:N)"

    scenes ||--o{ scene_zones : "subdivides (1:N)"
    scenes ||--o{ spawn_points : "defines (1:N)"
    scenes ||--o{ scene_transitions : "fromScene (1:N)"
    scenes ||--o{ scene_transitions : "toScene (1:N)"
    spawn_points ||--o{ scene_transitions : "targetSpawn (0..1:N)"
    scenes ||--o{ object_instances : "contains (1:N)"
    scene_zones ||--o{ object_instances : "groups (0..1:N)"

    object_categories ||--o{ object_categories : "parentCategory (0..1:N)"
    object_categories ||--o{ object_definitions : "categorizes (1:N)"

    object_definitions ||--o{ object_components : "composedOf (1:N)"
    object_definitions ||--o{ object_instances : "instantiatedAs (1:N)"
    object_definitions ||--o{ object_interactions : "defaultActions (0..1:N)"

    object_instances ||--o{ object_instances : "parentInstance (0..1:N)"
    object_instances ||--o{ object_states : "hasState (1:N)"
    object_instances ||--o{ object_interactions : "instanceActions (0..1:N)"

    interaction_definitions ||--o{ object_interactions : "boundBy (1:N)"

    worlds {
        bigint id PK
        varchar code UK
        varchar name
        varchar coordinate_system
        double spawn_x
        double spawn_y
        double spawn_z
        double min_x
        double min_y
        double min_z
        double max_x
        double max_y
        double max_z
        varchar status
        jsonb metadata
    }

    world_zones {
        bigint id PK
        bigint world_id FK
        varchar code UK
        varchar name
        varchar zone_type
        int chunk_x
        int chunk_z
        double center_x
        double center_y
        double center_z
        double width
        double depth
        varchar status
    }

    building_types {
        bigint id PK
        varchar code UK
        varchar name
        varchar icon_key
        varchar learning_category
    }

    buildings {
        bigint id PK
        bigint world_id FK
        bigint zone_id FK
        bigint building_type_id FK
        bigint exterior_asset_id FK
        varchar code UK
        varchar display_name
        double pos_x
        double pos_y
        double pos_z
        double rot_x
        double rot_y
        double rot_z
        double scale_x
        double scale_y
        double scale_z
        int facing_side
        double width
        double height
        double depth
        double footprint_rear_z
        varchar status
        jsonb metadata
    }

    building_floors {
        bigint id PK
        bigint building_id FK
        int floor_number
        varchar code
        varchar name
        double elevation_y
        double ceiling_height
    }

    building_entrances {
        bigint id PK
        bigint building_id FK
        bigint floor_id FK
        varchar code
        varchar name
        double pos_x
        double pos_y
        double pos_z
        double trigger_radius
        double facing_yaw
        varchar target_scene_code
        varchar target_spawn_code
        boolean is_primary
    }

    asset_categories {
        bigint id PK
        varchar code UK
        varchar name
    }

    assets {
        bigint id PK
        bigint category_id FK
        varchar code UK
        varchar name
        varchar asset_type
        varchar uri
        varchar pivot_convention
        double default_scale_x
        double default_scale_y
        double default_scale_z
        varchar status
        jsonb metadata
    }

    scenes {
        bigint id PK
        bigint world_id FK
        bigint building_id FK
        bigint floor_id FK
        bigint shell_asset_id FK
        varchar code UK
        varchar name
        varchar scene_type
        double min_x
        double min_y
        double min_z
        double max_x
        double max_y
        double max_z
        varchar status
        jsonb ambient_config
    }

    scene_zones {
        bigint id PK
        bigint scene_id FK
        varchar code
        varchar name
        varchar zone_type
        double min_x
        double min_y
        double min_z
        double max_x
        double max_y
        double max_z
        boolean is_restricted
        jsonb metadata
    }

    spawn_points {
        bigint id PK
        bigint scene_id FK
        varchar code
        varchar spawn_type
        double pos_x
        double pos_y
        double pos_z
        double rot_x
        double rot_y
        double rot_z
        double scale_x
        double scale_y
        double scale_z
    }

    scene_transitions {
        bigint id PK
        bigint from_scene_id FK
        bigint to_scene_id FK
        bigint target_spawn_point_id FK
        varchar code UK
        varchar transition_type
        double trigger_x
        double trigger_y
        double trigger_z
        double trigger_radius
        varchar prompt_label
        jsonb conditions
        boolean is_active
    }

    object_categories {
        bigint id PK
        bigint parent_category_id FK
        varchar code UK
        varchar name
    }

    object_definitions {
        bigint id PK
        bigint category_id FK
        bigint asset_id FK
        varchar code UK
        varchar name
        text description
        int schema_version
        jsonb default_properties
        varchar status
    }

    object_components {
        bigint id PK
        bigint object_definition_id FK
        varchar component_type
        int schema_version
        jsonb config
        boolean is_enabled
    }

    object_instances {
        bigint id PK
        bigint scene_id FK
        bigint scene_zone_id FK
        bigint object_definition_id FK
        bigint parent_instance_id FK
        varchar code UK
        varchar name
        varchar coordinate_space
        double pos_x
        double pos_y
        double pos_z
        double rot_x
        double rot_y
        double rot_z
        double scale_x
        double scale_y
        double scale_z
        jsonb property_overrides
        varchar status
        bigint version
    }

    object_states {
        bigint id PK
        bigint object_instance_id FK
        varchar state_scope
        bigint player_id
        jsonb state_payload
        bigint version
    }

    interaction_definitions {
        bigint id PK
        varchar code UK
        varchar action_type
        varchar display_name
        double default_radius
        varchar animation_key
        varchar sound_key
        jsonb default_config
        boolean is_enabled
    }

    object_interactions {
        bigint id PK
        bigint object_definition_id FK
        bigint object_instance_id FK
        bigint interaction_definition_id FK
        varchar display_label_override
        double interaction_radius
        jsonb conditions
        jsonb config_override
        bigint learning_scenario_id
        varchar vocabulary_key
        int xp_reward
        boolean is_enabled
    }
```

---

## 2. Cross-Module Integration (Existing Modules Preserved)

The `world` module intentionally **does not duplicate** existing modules:
- **`npc` module** (`npc_employees`, `npc_roles`, `npc_routines`, `npc_waypoints`): Already references `buildings.id` via `npc_employees.building_id`. Companion FK `fk_npc_employees_building_id` is added idempotently in `schema-extras.sql`.
- **`conversation` module** (`npc_knowledge`): Already references `buildings.id` via `npc_knowledge.building_id`.
- **`learning` module** (`npc_learning_scenarios`): Already references `buildings.id` via `npc_learning_scenarios.building_id`; `object_interactions.learning_scenario_id` references `npc_learning_scenarios.id` by cross-module `Long` ID (no direct JPA coupling between modules).
- **`auth` module** (`users`): `object_states.player_id` references `users.id` by `Long` ID only for `PLAYER_SCOPED` states.

---

## 3. Cardinality, Ownership & Lifecycle Rules

| Relationship | Cardinality | Ownership & Lifecycle | Cascade Policy |
|---|---|---|---|
| `World → WorldZone` | `1 : N` | `World` owns zones/chunks. | No blind cascade delete; deactivate (`ARCHIVED`) instead. |
| `WorldZone → Building` | `1 : N` | Buildings belong to a world and a spatial zone/chunk. | Restrict delete while buildings reference the zone. |
| `Building → BuildingFloor / BuildingEntrance` | `1 : N` | Owned by `Building`. | Explicit repository management; never `CascadeType.REMOVE` on shared refs. |
| `Building → Scene` | `0..1 : N` | Outdoor city scene has `building_id = NULL`; interior scenes belong to a building (and optional floor). | Restrict delete. |
| `Scene → SceneZone / SpawnPoint / ObjectInstance` | `1 : N` | Owned by `Scene`; loaded lazily per scene (never EAGER). | Query by `scene_id` with indexed lookups. |
| `ObjectDefinition → ObjectComponent` | `1 : N` | Capabilities belong to the definition (`UNIQUE(object_definition_id, component_type)`). | Managed through definition service; validated on save. |
| `ObjectDefinition → ObjectInstance` | `1 : N` | 1 blueprint → N instances across any number of scenes. | Restrict deleting a definition still referenced by instances. |
| `ObjectInstance → ObjectInstance` (parent/child) | `0..1 : N` | Optional local transform hierarchy; cycle check enforced in service + DB `CHECK (parent_instance_id <> id)`. | Reparent or reject delete if children exist. |
| `ObjectInstance → ObjectState` | `1 : N` | Static layout stays in `object_instances`; mutable state lives in `object_states` with `@Version` optimistic locking. | Independent lifecycle; never written per frame. |
| `InteractionDefinition ↔ ObjectDefinition / ObjectInstance` | `N : M` (via `object_interactions`) | `object_interactions` binds a reusable `InteractionDefinition` to either a definition (inherited by all instances) or a specific instance override (`CHECK` ensures at least one owner). | Clean decoupling between interaction metadata and execution. |
