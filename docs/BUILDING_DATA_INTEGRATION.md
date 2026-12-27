# Building data backend integration

## Scope and source

The source of the imported city catalog is `src/fe/public/assets/3d/city/index.json` plus the existing room and brand configuration. It contains **35** distinct footprints in **4** cells. `src/be/scripts/export-building-catalog.mjs` writes the reviewable resource `src/be/src/main/resources/db/buildings.json`; rerun it after an intentional change to the frontend city layout or current brand. The generated resource contains 35 buildings, 35 primary entrances and 32 distinct type codes. The stable building code remains the existing footprint ID, including legacy IDs such as `pet-shop` for The Gioi Di Dong, `flower-shop` for Photoism, `public-park` for Bách Hóa Xanh, `gift-shop` for FPT Shop and `medical-clinic` for PNJ.

No new location or world coordinate was introduced. The exported X/Z, width, rear Z and facing side come directly from `footprints`; zone membership and size come from `cells`. The existing exterior transform in `CityScene.tsx` places the model at Y=0 with scale `[-side, 1, -side]`. The resource expresses the same transform as positive unit scale and rotation Y of 0 or π radians. Depth is the distance from front Z to rear Z. The primary entrance point is the `footprint.x/z` used by the current `E` portal check, not `site.entrance`, which differs for several shops. The stored radius is the bounding radius derived from the current 1.05 m horizontal and 1.15 m rear reach; the frontend retains the existing rectangular hit test for gameplay.

## Persistence and API

The world module uses `worlds`, `world_zones`, `building_types`, `buildings`, `building_entrances`, `scenes` and `spawn_points`. `WorldBootstrapRunner` imports the catalog inside a transaction after it locates the `maple-city` world, then links the nine existing interior scenes and their spawn points by building **code**. Existing numeric scene IDs are corrected to the matching persisted building ID; noncatalog buildings are not deleted. Unique codes and `(building_id, code)` enforce idempotent reruns. A zone with the same code in another world, or a building with the same code in another world, causes a transaction failure instead of cross-world reassignment. The four entities added for this slice all inherit `BaseEntity` and its `Long` primary key.

Authenticated players with `WORLD_ENTER` can call:

- `GET /api/worlds/{worldCode}/buildings` — active buildings with their entrances.
- `GET /api/buildings/{code}` — one active building.
- `GET /api/buildings/{code}/entrances` — its entrances.

All responses use `ApiResponse` and DTOs. The frontend reads the world list **once on world entry** through `apiFetch` (`VITE_API_BASE_URL`, `VITE_WORLD_CODE`) before mounting the 3D world. It applies the received building and primary entrance metadata to the existing model registry and city lots. It first validates every geometric value against the static collision map; a mismatch stops world loading and offers a retry, so an API layout update cannot silently detach 3D models from colliders. The `E` interaction reads the API-provided primary entrance point while keeping its existing distance rectangle. No API call occurs per frame and no duplicate building is created.

## Values intentionally unresolved

- `height` is null for all 35 records: the city source has no authoritative per-building height. No `building_floors` rows are seeded because floor number, elevation and ceiling height are not available per location.
- `exterior_asset_id` is null for newly imported rows. The frontend does have GLB URLs, but no validated `assets` catalog row/key links those URLs to a PostgreSQL asset ID. Existing non-null asset IDs are preserved on rerun.
- Runtime server-side distance validation for the local `E` interior transition does not exist in the inspected flow. The backend continues to enforce `WORLD_ENTER` for world entry and catalog reads. Adding an authoritative transition command requires separate gameplay/protocol design; this task did not invent one.
- Current FE names differ from some Wave 1 SRS names: for example FE `cafe` is “Starbucks Coffee” while the Coffee SRS names “Juniper Coffee”, and FE `fast-food` is “Jollibee” while its SRS names “Maple Burger Co.” The catalog reflects **current FE** as requested. No SRS business requirement or shop catalog was rewritten to conceal this discrepancy.
- No production PostgreSQL connection or schema change was executed. The new JPA entities are designed for the repository's code-first `ddl-auto: update` workflow. Existing databases with custom constraints or rows require a reviewed, data-preserving rollout. The optional `schema-extras.sql` cafe NPC seed now resolves the cafe by code rather than assuming numeric building ID 1.

## Reproduction and verification

From `src/be`, run `node scripts/export-building-catalog.mjs` and review the JSON diff before any deployment. Run `mvn verify`; the focused H2 integration test checks a repeated import, counts, world/zone links, all coordinates, the interior scene ID and all three API paths with authorization. From `src/fe`, run `npm test`, `npm run lint`, `npm run format`, `npm run build` and `npm run browser`. The frontend catalog test checks all 35 footprint/portal coordinates against the generated resource. Browser smoke results and final gate status are reported in the task handoff, not assumed here.
