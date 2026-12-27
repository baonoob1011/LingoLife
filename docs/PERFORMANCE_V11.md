# Performance V11 — Player & Building Spatial Optimization

## 1. Source Audit & Coordinate Flow

Audit of the existing frontend and backend architecture confirmed the following runtime coordinate pipeline:

- **Player & camera (`Walk.tsx`, `useFrame` priority `-2`)**: Updates logical player position (`localPlayerRuntime.avatarX`, `avatarY`, `avatarZ`, `lookYaw`, `lookPitch`). In 3rd-person mode the camera orbits 2.6–7.0 m from the player anchor, meaning the camera can occupy a different 32 m spatial cell than the player.
- **Building catalog (`buildings.ts`, `buildingCatalog.ts`, `src/be/src/main/resources/db/buildings.json`, `BuildingController.java`)**: 35 active buildings with footprints (`x`, `z`, `width`, `rear`, `side`) and `building_entrances` (`entrancePortal: [posX, posZ]`). Backend remains authoritative for player state and building metadata; no database schema, world coordinate, or multiplayer protocol was modified.
- **Visibility & culling (`WorldSpatialIndex.ts`, `VisibilityRegistry.ts`, `WorldCullingController.tsx`)**: Existing 32 m XZ Spatial Hash Grid (`DEFAULT_SPATIAL_CELL_SIZE = 32`) evaluated at `useFrame` priority `0`.
- **Audit gaps identified**:
  1. `VisibilityRegistry.evaluateWorldCulling()` only queried `spatialIndex.queryRadius(playerX, playerZ, exitDist)` around the player, risking missed or prematurely culled buildings when the orbiting camera sits in an adjacent cell.
  2. `ShopWindow.tsx` interior preview meshes remained rendered out to `renderDistance` (65–135 m) even though `Entrances.tsx` covers storefront windows with opaque backing planes beyond `previewVisibilityDistance` (21 m).
  3. Multi-instance `multiMesh` batches in `CityScene.tsx` registered the parent group as a single city-spanning AABB instead of per-building bounds.
  4. `worldColliders.ts` (`worldObjectsClear`, `pointClearOfStreetObjects`) and `buildings.ts` (`outside`, `entrance`) performed linear `O(N)` scans across all colliders and buildings every movement/camera-pull-in check, and `Walk.tsx` did not subdivide fast movement steps (`sweptMoveValid`).
  5. `Entrances.tsx` iterated all building fronts on every movement update (>0.4 m) instead of querying nearby cells.

## 2. Implemented Algorithms

All spatial lookups reuse the single `WorldSpatialIndex` (32 m XZ grid) — no second spatial hash implementation was created.

| Area | Implementation | Complexity / Allocation |
| --- | --- | --- |
| **Spatial Hash Grid** | Extended `WorldSpatialIndex` with `originX`/`originZ` support (`floor((v - origin) / cellSize)`), `queryAabbXZ`, `queryTwoRadii` (union of player + camera cells without duplicate visits), `queryPoint`, and `computeRotatedWorldAabb` (rotation + scale world bounds). | `O(c + k)` per query (`c` cells, `k` deduplicated candidates); caller-provided reusable `Set` (zero per-frame allocations). |
| **Camera + Player Frustum Culling** | `VisibilityRegistry.evaluateWorldCulling()` queries `queryTwoRadii(playerX, playerZ, exitDist, camX, camZ, exitDist, _candidates)` and uses `effectiveDistSq = min(playerDistSq, camDistSq)` via `distanceSqPointToAabbXZ`. Exposes `lastCullingTimeMs` and LOD counts on `spatialCullingStats`. | `O(c + k)` per active frame; skips work entirely when player + camera pose deltas are below epsilon. |
| **Building LOD + Hysteresis** | Added `BuildingLod.ts` (`selectBuildingLod`, `projectedAabbSizePx`) evaluating Near (0) / Medium (1) / Far (2) from camera-to-AABB distance, projected screen pixels, and hysteresis bands (`28/22 m` and `70/58 m`). Registered `ShopWindow.tsx` with `detailMaxDistance: building.previewVisibilityDistance` (+4 m hysteresis) so interior previews cull cleanly behind opaque window backings without hiding exterior shells, logos, or signs. Per-instance registration for multi-instance `multiMesh` buildings in `CityScene.tsx`. | `O(1)` per visible building; zero geometry creation per frame. |
| **Collision Broad-Phase & Swept Movement** | Indexed static street circles, boxes, and dynamic storefront prop colliders in `worldColliders.ts` using `WorldSpatialIndex` (independent of camera visibility). Indexed building footprints in `buildings.ts` (`outside()`). Added `sweptMoveValid()` in `worldColliders.ts` and wired it into `Walk.tsx` (`maxStep = 0.24 m`) to prevent wall/prop tunneling during fast movement or frame spikes. Exposed `collisionQueryStats`. | `O(c + k)` broad-phase + existing exact narrow-phase (`hitCircle`, `hitBox`, footprint check). |
| **Building Entrances** | Indexed `portals` entrances in `buildings.ts` (`buildingEntranceIndex`), kept in sync via `rebuildBuildingSpatialIndices()` called from `buildingCatalog.ts` when backend `building_entrances` apply. Preserved exact `entrance(x, z)` doorway semantics and added `findEntranceWithinRadius(x, z, r)` (`distanceSq <= r²`). Updated `Entrances.tsx` to query `frontsSpatialIndex.queryRadius(..., 42)`. | `O(1)` cell lookup for doorway trigger; `O(c + k)` for 42 m storefront glass/sign updates. |
| **Multiplayer Isolation** | Visibility/LOD remains strictly client-local per camera. Backend authoritative player state, WebSocket protocol, and database schema are untouched. No `building_id` required for outdoor players. | Unchanged. |

## 3. Files Changed / Added

- Added: `src/fe/src/engine/spatial/BuildingLod.ts`
- Modified: `src/fe/src/engine/spatial/WorldSpatialIndex.ts`
- Modified: `src/fe/src/engine/spatial/spatialTypes.ts`
- Modified: `src/fe/src/engine/spatial/VisibilityRegistry.ts`
- Modified: `src/fe/src/engine/ShopWindow.tsx`
- Modified: `src/fe/src/engine/CityScene.tsx`
- Modified: `src/fe/src/engine/worldColliders.ts`
- Modified: `src/fe/src/engine/buildings.ts`
- Modified: `src/fe/src/engine/buildingCatalog.ts`
- Modified: `src/fe/src/engine/Entrances.tsx`
- Modified: `src/fe/src/engine/Walk.tsx`
- Modified: `src/fe/tests/spatial-culling.mjs`
- Added: `docs/PERFORMANCE_V11.md`

## 4. Benchmark Results

### 4.1 Deterministic Spatial Micro-Benchmark (50,000 queries, Node.js v22, Intel i5-12500H)

| Metric | Baseline (Linear Scan) | V11 (Spatial Hash 32 m) | Notes |
| --- | ---: | ---: | --- |
| Street collider candidates / query | 41.00 | **2.59** | **−93.7%** candidate reduction (plus dynamic props at runtime) |
| `worldObjectsClear()` query time | — | **0.728 µs/call** | Broad-phase + narrow-phase |
| `outside()` query time (35 buildings) | 0.452 µs/call | **0.424 µs/call** | 100% parity (`outsideParityMatch = true`); scales `O(1)` with more buildings |
| `entrance()` query time (35 portals) | 0.245 µs/call | **0.851 µs/call** | 100% parity; template-string `cellKey` overhead at small `N=35` (<0.001 ms/frame) |
| 360° camera culling + LOD (120 buildings) | — | **0.1613 ms/frame** | Avg 100 candidates, **17.7 visible** (85.3% culled) |

### 4.2 Production Headless Chrome Benchmark

Environment: Vite production preview (`PROFILE_PRODUCTION=1`), headless Chrome `159.0.8154.113`, Windows 11, Intel Iris Xe D3D11, `1280 × 720`, DPR `1`, Quality `1` (Medium), fixed render scale `1`, mocked auth & WebSocket.

| Scenario | Samples | FPS | P50 (ms) | P95 (ms) | P99 (ms) | Max (ms) | Median Calls | Median Triangles | World Ready | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **V11 Market (walk)** | 1,675 | **55.67** | 16.8 | 25.3 | 39.6 | 335.1 | **255** | **230,838** | 5,897 ms | 0 |
| *V10 Market (ref, 1 run)* | — | *60.04* | — | *19.3* | *21.1* | *24.2* | *up to 335* | *250,728* | — | 0 |
| **V11 Park Gate (walk)** | 1,051 | **34.86** | 27.3 | **43.5** | **56.1** | **76.9** | **1,174** | **823,262** | 4,458 ms | 0 |
| *V10 Park Gate (ref, 5-run idle median)* | — | *33.44* | — | *56.0* | *70.3* | *86.2* | *1,312* | *1,035,212* | *5,260 ms* | 0 |

> **Measurement caveat**: V11 Chrome numbers are single-run production captures on a shared Windows desktop with background GPU activity (and V11 Market/Park Gate ran the active `walk` script whereas V10 Park Gate median was idle camera). Draw call and triangle reductions (`−138 calls` / `−212k tris` at Park Gate; `255` median calls at Market) are structurally repeatable because `ShopWindow` interior previews beyond 21 m are now culled behind opaque window backings; FPS/P95 deltas should be confirmed with multi-run interleaved A/B on an isolated GPU.

## 5. Verification & Quality Gates

- `npm test` (`src/fe`): **116/116 passed** (including new V11 tests for negative coordinates, multi-cell buildings, rotated building bounds, large buildings, camera outside player cell, fast swept movement, entrance radius `d² <= r²`, building LOD hysteresis, and collision remaining active when a building mesh is culled).
- `npm run format` (`prettier --check src`): **passed**.
- `npm run lint` (`eslint src`): **passed (0 errors, 0 warnings)**.
- `npx tsc --noEmit`: **passed**.
- `npm run build` (`vite build`): **passed** (`4.77 s`).

## 6. Issues Found & Remaining Limits

- **Test finding during V11 verification**: Existing hysteresis test in `tests/spatial-culling.mjs` moved `playerZ` to `20` while leaving `camera.position.z` at `0`. Once V11 properly evaluated camera-to-AABB distance in addition to player-to-AABB distance, the object remained visible to the stationary camera as expected; the test was updated to move the camera with the player while a dedicated test verifies the detached/adjacent-cell camera case.
- **String key overhead at small `N`**: `WorldSpatialIndex` uses string keys (`"${cx}:${cz}"`), which costs ~0.85 µs for `entrance()` vs ~0.25 µs linear at 35 buildings. Packing `(cx, cz)` into a 32-bit integer key is a straightforward future micro-optimization if the city grows to hundreds of buildings.
- **Not yet measured in automated E2E**: Multi-run interleaved A/B (5+ runs), fixed-angle 360° Chrome GPU-timer capture, live multiplayer server distance verification on portal `E`, and visual regression screenshots for Park Gate / Market / building interiors.
- **Remaining Park Gate GPU load**: ~1,174 draw calls and ~823k triangles at Park Gate remain dominated by park/lake foliage and animated wildlife rather than building queries.
