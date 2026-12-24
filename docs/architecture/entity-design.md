# LifeLingo 3D World — Entity Design & Architectural Trade-offs

---

## 1. Design Principles

1. **Zero Brand/Shop-Specific Entities**: Never create `GS25Entity`, `StarbucksEntity`, `CoffeeMachineEntity`, or `RefrigeratorEntity`. Every building, room, prop, and action is modeled through reusable definitions, instances, and components.
2. **Composition over Inheritance**: Behavior is composed by attaching `ObjectComponent` rows to an `ObjectDefinition` instead of building deep JPA inheritance trees.
3. **Definition vs. Instance vs. State Separation**:
   - **Definition** (`ObjectDefinition`, `InteractionDefinition`, `BuildingType`, `Asset`): Reusable blueprint shared across thousands of instances.
   - **Instance** (`Building`, `Scene`, `ObjectInstance`): Concrete spatial placement with `Transform3D` and optional `propertyOverrides`.
   - **State** (`ObjectState`): Mutable persistent or runtime state (`PERSISTENT_WORLD`, `SHARED_RUNTIME`, `PLAYER_SCOPED`) with optimistic locking (`@Version`), completely separated from static world config.
4. **Relational Core + JSONB Extension**:
   - Relational columns for PKs, FKs, codes, types, spatial coordinates, chunk indexes, flags, and statuses.
   - PostgreSQL `jsonb` (`@JdbcTypeCode(SqlTypes.JSON)`) with `schema_version` ONLY for flexible metadata, component config, and object-specific properties (`temperature`, `supportedDrinks`, `storage`, etc.).
5. **Alignment with Existing Backend Architecture**:
   - Every entity extends `com.lingolife.backend.common.entity.BaseEntity` (`Long` IDENTITY PK + UTC `created_at` / `updated_at` + proxy-safe `equals`/`hashCode`).
   - All `@ManyToOne` associations use `FetchType.LAZY` to prevent N+1 and accidental eager graph loading.
   - Code-first JPA (`ddl-auto: update`) + idempotent `schema-extras.sql` (no Flyway, per `src/be/AGENTS.md`).
   - Cross-module references (`npc`, `learning`, `auth`) use `Long` IDs rather than direct entity imports to preserve module isolation enforced by ArchUnit.

---

## 2. Reusable JPA Embeddables (`com.lingolife.backend.world.entity`)

| Embeddable | Fields | Purpose |
|---|---|---|
| `Vector3` | `x`, `y`, `z` (`double`) | Reusable 3D point/vector (world spawn, trigger positions, zone centers). |
| `Transform3D` | `positionX/Y/Z`, `rotationX/Y/Z`, `scaleX/Y/Z` (`double`, default scale `1.0`) | Full Three.js-compatible transform (meters, radians). |
| `BoundingBox3D` | `minX/Y/Z`, `maxX/Y/Z` (`double`) | Axis-aligned bounding box (AABB) for world bounds, scene bounds, and zones. |

### Coordinate Space Rules (`CoordinateSpace` enum)
- `WORLD`: Global city coordinates in meters (`Y-up`, `+X` East, `+Z` South).
- `SCENE`: Local to the parent `Scene` origin (e.g., doorway `(0, 0, 0)` extending into `-Z`).
- `LOCAL`: Relative to `parentInstance` transform (e.g., a `Coffee Cup` placed at `(0.15, 0.76, 0.0)` relative to its parent `Dining Table`).

---

## 3. Entity-by-Entity Rationale

| Entity | Table | Rationale |
|---|---|---|
| `World` | `worlds` | Supports multiple cities/maps in the future (starting with `maple-city`). Stores global bounds, coordinate convention, and default player spawn. |
| `WorldZone` | `world_zones` | Combines district identity (`Food`, `Market`, `Maple Street`, `Garden`) with spatial chunk coordinates `(chunk_x, chunk_z)` for lazy chunk loading without introducing an unnecessary extra `WorldChunk` join table. |
| `BuildingType` | `building_types` | Classifies buildings (`COFFEE_SHOP`, `CONVENIENCE_STORE`, `CINEMA`, `PHARMACY`, `GAS_STATION`, `HOTEL`, `BANK`, etc.) and links default map icon + learning category. |
| `Building` | `buildings` | Stores each of the 35+ city buildings with exact transform, `facing_side`, footprint dimensions, exterior `Asset`, and optional JSONB metadata (brand colors, opening hours). `id = 1` is reserved for `cafe` to match existing `npc_employees.building_id = 1`. |
| `BuildingFloor` | `building_floors` | Supports single-floor and multi-floor buildings (`floor_number`, `elevation_y`, `ceiling_height`) cleanly. |
| `BuildingEntrance` | `building_entrances` | Supports buildings with multiple entrances/exits (e.g., front door, delivery bay, emergency exit) with trigger radius and target scene/spawn codes. |
| `AssetCategory` & `Asset` | `asset_categories`, `assets` | Centralizes GLB/GLTF models, PBR textures, HDRIs, audio, and `PROCEDURAL` asset keys so assets are cached and reused across scenes. |
| `Scene` | `scenes` | Represents outdoor city scenes, custom interiors, generic GLB interiors, and sub-rooms (e.g., Cinema Lobby + 3 Auditoriums). |
| `SceneZone` | `scene_zones` | Models functional interior zones (`Main Bar`, `Vitamins & Supplements`, `Z-STORE`, `Staff Only`) with AABB bounds and access restrictions. |
| `SpawnPoint` | `spawn_points` | Named spatial anchors (`PLAYER_ENTRY`, `PLAYER_EXIT`, `NPC_SPAWN`, `TALK_POINT`, `VEHICLE_SPAWN`) so transitions never hardcode coordinates. |
| `SceneTransition` | `scene_transitions` | Declarative portals connecting `fromScene → toScene` at `targetSpawnPoint` (building entry/exit, Cinema Lobby ↔ Auditorium). |
| `ObjectCategory` | `object_categories` | Self-referencing hierarchy of object types (`FURNITURE → SEATING`, `EQUIPMENT → BEVERAGE`, `MERCHANDISE → PHARMACY`). |
| `ObjectDefinition` | `object_definitions` | Reusable blueprint (`ESPRESSO_MACHINE`, `POS_TERMINAL`, `PRODUCT_SHELF`, `SEAT_CHAIR`, `GAS_CYLINDER_12KG`, etc.) with `schema_version` and `default_properties` JSONB. |
| `ObjectComponent` | `object_components` | Composition capability (`COLLIDER`, `INTERACTABLE`, `SEAT`, `PAYMENT`, `LEARNING`, etc.) with validated JSONB `config`. |
| `ObjectInstance` | `object_instances` | Concrete placed object in a `Scene`, optional `SceneZone`, optional `parentInstance` (cycle-checked), `Transform3D`, and `property_overrides` JSONB. |
| `ObjectState` | `object_states` | Separates mutable state (door open, cup filled, item picked up) from static layout; supports `PERSISTENT_WORLD`, `SHARED_RUNTIME`, and `PLAYER_SCOPED` with `@Version`. |
| `InteractionDefinition` | `interaction_definitions` | Reusable interaction catalog (`OPEN`, `BUY`, `SIT`, `TALK`, `INSPECT`, `USE`, `PAY`, `PICK_UP`, etc.) decoupled from execution code. |
| `ObjectInteraction` | `object_interactions` | Binds an `InteractionDefinition` to an `ObjectDefinition` (default) or `ObjectInstance` (override), with optional `learning_scenario_id`, `vocabulary_key`, and `xp_reward`. |

---

## 4. Key Trade-offs & Decisions

1. **Folding `WorldChunk` into `WorldZone`**: In LifeLingo's city grid, each cell (`0:0`, `0:-1`, `1:-1`, `1:0`) is both a district and a spatial chunk. Storing `chunk_x` and `chunk_z` with a unique index on `(world_id, chunk_x, chunk_z)` gives immediate chunk-based lazy loading without adding an empty indirection table. If a district later spans multiple chunks, `WorldZone` can be split cleanly with a nullable `parent_zone_id`.
2. **Coarse-grained Static GLBs vs. Interactive Objects**: Static decorative meshes baked inside `/assets/3d/rooms/*.glb` or `/assets/3d/previews/*.glb` are registered as a single `Asset` on `Scene.shellAsset` / `Building.exteriorAsset`. Only objects that need interaction, inspection, state, learning links, or independent placement are stored as `ObjectInstance` rows.
3. **JSONB with Schema Validation vs. EAV**: Using PostgreSQL `jsonb` with a `schema_version` column and Java component config validators avoids EAV join explosions while keeping queries fast and strongly typed at the application boundary.
4. **No Frame-by-Frame DB Writes**: Player movement, NPC patrol ticks, and camera gaze stay 100% in Three.js/Zustand client memory (or future WebSocket runtime). `object_states` is written only on discrete state transitions (e.g., completing an order, toggling a persistent world object).
