# Reusable interior layouts

The [file list](interior-layouts-files.md) covers the implementation and tests.

## Source and schema audit

The reference is [V6.1 DBML](database/v6_1/LifeLingo_Database_V6_1.dbml).
Before this change, the backend had `Scene` and `SceneTransition` mappings and
world bootstrap data, while the café and market furniture lived in frontend
components. The floor, zone, definition, instance and asset tables existed in
the DBML without corresponding JPA entities. This change adds those mappings
using the existing `BaseEntity` key and audit fields. No additional table names
are required for the layouts.

| V6.1 table | Implementation |
| --- | --- |
| `building_floors` | `interior.entity.BuildingFloor` |
| `scene_zones` | `interior.entity.SceneZone` |
| `object_categories`, `object_definitions` | `interior.entity.ObjectCategory`, `ObjectDefinition` |
| `object_instances` | `interior.entity.ObjectInstance` |
| `asset_categories`, `assets` | `asset.entity.AssetCategory`, `Asset` |
| `scenes`, `scene_transitions` | Existing world entities and transition catalog |

The interior module uses the V6.1 table names `building_floors`, `scene_zones`,
`object_definitions` and `object_instances`. A scene belongs to a world and can
reference a building and one of its floors. Instance transforms are in meters,
Y-up, with XYZ Euler rotations in radians. Root instances use `SCENE` space
and children use `LOCAL` space. World-space instance rendering is not supported.

## Local setup

Use a local PostgreSQL database and the existing Hibernate `update` configuration.
To apply the PostgreSQL-only interior constraints, set
`SPRING_SQL_INIT_MODE=always`. The configured script is
`db/interior-schema-extras.sql` and runs after Hibernate. Review existing data
before enabling it on any existing database. The default is `never`.

Set `INTERIOR_SEED_ENABLED=true` to insert the café and existing `market`
scene layouts. The default is false. The seed requires the normal world
bootstrap and inserts missing codes without overwriting existing instances.
The `market` GS25 example is separate from the Wave 1
`convenience-store` SRS. No shop gameplay or catalog is seeded here.

## API

The Spring context path is `/api`.

| Method | Path | Permission |
| --- | --- | --- |
| GET | `/api/scenes/{sceneId}/interior` | `WORLD_ENTER` |
| GET | `/api/admin/interior/definitions` | `ADMIN_CONTENT_MANAGE` |
| POST | `/api/admin/scenes/{sceneId}/interior/objects` | `ADMIN_CONTENT_MANAGE` |
| PUT | `/api/admin/scenes/{sceneId}/interior/objects/{objectId}` | `ADMIN_CONTENT_MANAGE` |
| DELETE | `/api/admin/scenes/{sceneId}/interior/objects/{objectId}?version={version}` | `ADMIN_CONTENT_MANAGE` |

The read response uses the standard API envelope. Its `data` contains
`scene`, `floors`, `zones`, `definitions`, `instances` and `portals`.
This abbreviated example illustrates the response shape. IDs and timestamps
are assigned by the local database.

```json
{
  "success": true,
  "status": 200,
  "data": {
    "scene": { "id": 12, "code": "cafe", "worldId": 1, "buildingId": 8, "floorId": 1 },
    "floors": [{ "id": 1, "code": "ground", "floorNumber": 0 }],
    "zones": [],
    "definitions": [{ "id": 3, "code": "CAFE_TABLE", "defaultProperties": { "renderer": "cafe-table", "collider": { "halfX": 1, "halfZ": 0.5 } } }],
    "instances": [{ "id": 5, "code": "CAFE-TABLE-1", "definitionId": 3, "coordinateSpace": "SCENE", "status": "ACTIVE", "posX": 4, "posY": 0, "posZ": -2, "rotX": 0, "rotY": 0, "rotZ": 0, "scaleX": 1, "scaleY": 1, "scaleZ": 1, "version": 0 } }],
    "portals": []
  }
}
```

For example, an object update contains the following fields. IDs and version
must be taken from the current API response.

```json
{
  "code": "CAFE-TABLE-1",
  "name": "Table",
  "definitionId": 1,
  "zoneId": 1,
  "parentId": null,
  "coordinateSpace": "SCENE",
  "status": "ACTIVE",
  "posX": 4, "posY": 0, "posZ": -2,
  "rotX": 0, "rotY": 0, "rotZ": 0,
  "scaleX": 1, "scaleY": 1, "scaleZ": 1,
  "version": 0,
  "propertyOverrides": {}
}
```

Deletion deactivates the instance. A parent with active children cannot be
deactivated. Updates require the current version. Cross-scene parents and
zones, non-finite transforms and nonpositive scales are rejected.

## Adding a layout

1. Create or identify the building and its scene through the existing world
   catalog. Associate each scene with its building floor. A registered building
   can reference a local active GLB/GLTF through the scene's `shell_asset_id`.
   Its shell should contain walls and flooring, with movable furniture supplied
   as instances. Existing specialized café, market, pharmacy, gas and cinema
   scenes retain their current shell implementations.
2. Add zones and reusable object definitions. A definition's
   `defaultProperties` contains a `renderer` key and optional
   `collider: { "halfX": ..., "halfZ": ... }` in model-local units.
3. Link an active V6.1 `assets` row of type `GLB` or `GLTF` to the definition
   for a local `/assets/...` model. The renderer accepts local model paths
   without traversal. Existing procedural café and GS25 renderers and
   reusable model aliases are registered in
   `src/fe/src/engine/interior/assetRegistry.ts`. Add a renderer when an
   asset cannot be represented by the registered models.
4. Create instances through the admin API. Parent transforms are composed
   before rendering and collision. For GS25 shelves, set
   `propertyOverrides.catalogCategory` to an existing product category.
5. Re-enter the scene to refresh the client layout after an edit. The
   server invalidates its collision snapshot after the edit commits.

The two example layouts are in
`src/be/src/main/resources/db/interior-layouts.json`. The seed is opt-in.
Asset geometry and materials are shared by instanced GLB batches. Legacy
interiors remain available when a scene has no layout.

## Verification and performance

The browser benchmark compares the legacy café and the data-driven café in
the same build. It uses a mocked API and WebSocket, headless Chrome with a
900 × 540 viewport, and a four-second animation-frame sample after entry.
Each mode was measured once in sequence. Entry time includes the transition
and readiness wait. WebGL draw calls and triangles are counted across the
whole rendered frame. Memory is the browser's reported JavaScript heap,
which excludes GPU memory.

| Metric | Legacy | Layout |
| --- | ---: | ---: |
| Entry | 4,968 ms | 5,365 ms |
| FPS | 60.01 | 59.98 |
| Frame time P95 | 16.8 ms | 16.8 ms |
| Draw calls/frame | 409.3 | 401.3 |
| Triangles/frame | 267,001 | 287,985 |
| JS heap | 171.0 MiB | 163.9 MiB |

The layout reduced draw calls in this sample, while entry time and triangle
count increased. These measurements do not establish a performance gain or
guarantee 60 FPS on other hardware. Run `npm run build` in `src/fe`, then run
`npm run browser` with `INTERIOR_BENCHMARK=1` and
`INTERIOR_BENCHMARK_LEGACY=1` for the legacy mode or `0` for the layout mode.
Set `INTERIOR_BROWSER_MARKET=1` for the separate market entry/exit smoke test.
Add `INTERIOR_BROWSER_MARKET_WALK=1` to capture the scene after 90 frames of
W+D movement without relying on the portal exit loop.

The GS25 market renderer separates its floor tile tops from the base floor by
8 mm to prevent depth-buffer flicker while moving. Tiles meet edge-to-edge to
avoid thin grout gaps aliasing as the camera moves. Shelf crossbars and shelves
are inset 10 mm under each side panel so their outer faces do not overlap. The
black shelf base is inset 10 mm under the end panels to separate its front and
back faces. Shelf bases and side panels clear the tile surface by 8 mm to prevent
geometry from intersecting at the floor. These rendering fixes do not change
collision, object placement, or shop gameplay acceptance criteria.

Backend verification uses `mvn verify` in `src/be`. The opt-in PostgreSQL
test accepts `-Dlingolife.interior.pg.url=jdbc:postgresql://127.0.0.1:<port>/lingolife_interior_test`
for a disposable local database owned by the `postgres` test user. Other
existing PostgreSQL integration tests may also require `TEST_DATABASE_URL`.

## Boundaries

The API exposes floor, zone and portal metadata. Automatic stair traversal,
arbitrary portal interaction and a visual layout editor are not implemented.
New exterior buildings still require registration in the existing world and
frontend footprint catalog. Existing shop-specific NPC behavior and
interaction flows remain in their owning modules. Object collision is
server-authoritative for configured colliders; legacy walls and gameplay
anchors still use their existing implementations. Edits made directly in SQL
require a server restart to refresh the collision cache.
