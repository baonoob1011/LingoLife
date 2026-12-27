# NPC World Seed

## Scope

This milestone gives every existing LifeLingo scene a shared NPC directory. Twelve outdoor pedestrians now move under one backend simulation; the other twelve outdoor records remain inactive, and building NPCs retain their existing behavior. It adds no buildings, NPC memory, conversations, or learning progress. Shop-specific learning and interaction acceptance criteria remain governed by each shop SRS.

The source catalog is [`src/be/src/main/resources/db/npcs.json`](../src/be/src/main/resources/db/npcs.json). It records each business code, role, world scene, building link, model key, interaction radius, position, rotation, and coordinate system. Use that catalog for the exact per-NPC coordinates.

## Inventory

| Area | Scenes | NPCs | Notes |
| --- | ---: | ---: | --- |
| Maple Street outdoor | 1 | 24 | 12 active moving pedestrians; 12 inactive records retained |
| Existing building interiors | 35 | 56 | Every existing building scene has at least one static NPC |
| Total | 36 | 80 | 68 active NPCs, 51 seeded roles, 80 `NPC_SPAWN` points |

Building distribution: `cafe` 5, `cinema` 6, `gas-station` 2, `market` 7, `pharmacy` 6, and 30 other buildings with one NPC each.

Coordinates use `RIGHT_HANDED_Y_UP_METERS`; rotations are radians. Outdoor positions come from the Maple Street sidewalk graph and source pedestrian definitions. Interior actor positions come from existing room and NPC definitions. A duplicate outdoor starting position found during the audit was moved to a free existing sidewalk graph node. The catalog does not generate random transforms at runtime.

All current catalog records use model key `resident`. `modelAssetId` is null because the existing model registry resolves the key to the local resident GLB and the current world asset catalog does not provide an authoritative asset row for these NPCs. The frontend retains the stable DB identity and reports unknown model keys before using the resident fallback.

## Backend and frontend flow

- `NpcBootstrapServiceImpl` seeds roles, NPC records, scene-local spawn points, 51 existing sidewalk graph nodes as `npc_waypoints`, and twelve `npc_routines` with ordered `npc_routine_steps`. Existing codes are kept on later startups. The twelve retired outdoor records are deactivated, without deleting their IDs or spawn points. PostgreSQL startup seeding uses a transaction advisory lock.
- The API provides `GET /api/worlds/{worldId}/scenes/{sceneId}/npcs` and a scene-code variant for reconnect restoration. Both require `WORLD_ENTER`, filter inactive world/scene/NPC/role records, and return render DTOs without prompts or private NPC fields.
- The frontend requests the current scene directory on world entry, building entry, scene change, and reconnect. NPC components use the database ID as their React key and use database transforms and role codes.
- `NpcSimulationServiceImpl` reads the active outdoor routes after bootstrap. Java resolves each routine step through the sidewalk graph, then owns the moving coordinates and revisions in RAM. It never writes current positions to PostgreSQL per tick.
- `GameLoop` sends `NPC_SNAPSHOT` with NPC ID, scene ID, position, rotation, movement state, server tick and revision only to players in the same scene. New joins and scene changes receive a current snapshot. The frontend ignores stale ticks, resets on reconnect/scene change and interpolates moving residents with stable IDs.
- The resident GLB contains no animation clips. Walking uses the existing procedural limb pose; `npc_animations` and time-based `npc_schedules` are not populated for this always-active sidewalk patrol.

The source includes a few transient, state-generated actors such as cinema seat audiences and player avatars. They are not static seeded NPCs and do not create additional rows in this catalog.

## Verification

| Check | Result |
| --- | --- |
| Frontend test suite | PASS: 118/118, including waypoint collider clearance and stale-snapshot interpolation |
| Frontend typecheck and production build | PASS |
| Frontend lint | PASS: 0 errors; 6 pre-existing baseline warnings |
| Frontend lint-baseline, API URL and cycle checks | PASS |
| Frontend Prettier check | PASS |
| PostgreSQL 17 disposable seed/API integration | PASS: 35 buildings, 36 scenes, 80 NPCs and 80 NPC spawn points; repeated requests return the same scene data |
| Concurrent PostgreSQL seed and two-reader integration | PASS: 1 opt-in test, 0 failures |
| Full backend `mvn verify` | PASS |
| Two-client same-tick and scene filtering | PASS in the GameLoop integration test |
| Twenty real local WebSocket clients | PASS: first snapshots within 1,014 ms in the latest H2 loopback run; 418,966 aggregate bytes received; two clients matched at tick 288; reconnect retained 12 unique NPC IDs |
| Headless browser scene smoke | PASS with local API/WebSocket fixtures: loaded Maple Street and the Starbucks interior, walked to the entrance, and confirmed the 12-NPC outdoor catalog fixture |

The PostgreSQL checks use a temporary local cluster on port `55479`; no production database was used. The WebSocket load test uses twenty loopback connections to an embedded server with H2, so its latency and bandwidth are local test observations, not browser or internet benchmarks. The browser smoke uses mocked auth, API responses, and WebSocket transport; it verifies rendering and scene entry, while live server-fed 3D interpolation across two browser clients remains unverified.
