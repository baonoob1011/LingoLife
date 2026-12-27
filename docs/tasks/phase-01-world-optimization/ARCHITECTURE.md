# Phase 01 — World Rendering Optimization Architecture

## 1. Current architecture and source audit

This is a static reading of the working tree on 2026-12-26, including existing uncommitted changes. Line numbers refer to that tree. The checked-in HEAD alone does not reproduce it. Counts below describe source definitions, not measured draw calls or live objects.

### 1.1 Mounting and ownership

| Source | Verified behavior |
|---|---|
| `src/fe/src/WorldApp.tsx:75–91,143–155,162–261` | `WorldApp` owns quality, render scale and rounded X/Z React state. `Model` is memoized and mutates cached scene shadow flags during its own render. The outdoor branch mounts a proximity-gated cinema Marquee (`src/fe/src/engine/cinema/Decor.tsx:165`), County, CityScene, gas delivery, sun, selected Maple models, Residents and Traffic. Streets, Portals, carried items, RemotePlayers, LocalPlayerSync and Walk are outside the outdoor branch. Interior selection is conditional at 191–204. |
| `src/fe/src/engine/world.ts:3–20` | `chunks` filters vehicles from Maple metadata; collision uses coordinate arrays. WorldApp additionally skips paths containing `/interiors/`. |
| `src/fe/src/engine/CityScene.tsx:40–145,290–431` | CityScene memoizes at 8 m buckets. It filters four cell centers by `range + 34`, adds all lots in selected cells and filters props by range (with Harbor/Parking exceptions). Window hosts, ShopWindow, signs, entrances and lamp lighting have separate rules. |
| `src/fe/src/engine/County.tsx:124–142,197–247,249–336,339–414` | County memoizes at 10 m buckets. OpenedSouthGate always mounts outdoors. Cathedral/fence/alley enter at 18 m and exit beyond 32 m from the church rectangle. Park enters at 24 m and exits beyond 38 m from its rectangle. County meshes are drawn separately from these components. |
| `src/fe/src/engine/Entrances.tsx:19,58–223`, `src/fe/src/engine/ShopWindow.tsx:15–46` | Entrances owns four instanced layers with frustum culling disabled, and changes matrices/counts based on proximity and door animation. ShopWindow uses its own preview asset, with a multi-material special case. |
| `src/fe/src/engine/CityScene.tsx:259–288` | Streets merges direct GLTF child mesh geometries, assumes baked coordinates, and disables frustum culling. Its frame callback owns the surface's visibility according to portal state. |

### 1.2 Buildings, chunks and props

`src/fe/src/engine/city.ts:2–6` exports data from `src/fe/public/assets/3d/city/index.json:1`. `src/fe/src/engine/buildings.ts:20–24,125–158,183–200` maps the 35 footprints to the registry and portals. The 29 city lots match their footprint X, Z, width and side exactly. The remaining six IDs have no city lot and correspond to Maple exterior chunks. The 12 entries in `src/fe/public/assets/3d/worlds/maple.json:1` include six `/buildings/` exteriors and six `/interiors/` assets. All 35 IDs have preview and room metadata in `src/fe/public/assets/3d/previews/index.json:1` and `src/fe/public/assets/3d/rooms/index.json:1`. Register the exterior once, and treat previews as separate objects.

Lot keys resolve through `registry[].exteriorAsset`, which may override the kit URL via preview metadata (`buildings.ts:151–153`, `CityScene.tsx:40–49,66–69`). The table uses `footprints` and `cells[].lots` in city/index.json, and `chunks[]` in worlds/maple.json. Values are rounded to 0.001 m for display. The JSON retains full precision. The footprint is a world X/Z gameplay envelope, with X at its center and width spanning X. It is not a verified mesh AABB.

| Footprint ID | Lot key or chunk | x | front z | rear z | width | side |
|---|---|---:|---:|---:|---:|---:|
| bakery | Shop0 | -13.320 | -38.176 | -48.415 | 8.840 | -1 |
| fast-food | Shop1 | -4.440 | -38.176 | -48.415 | 8.840 | -1 |
| pizza-house | Shop2 | 4.440 | -38.176 | -48.415 | 8.840 | -1 |
| ice-cream-shop | Shop3 | 13.320 | -38.176 | -48.415 | 8.840 | -1 |
| convenience-store | Shop4 | -14.560 | -26.484 | -16.245 | 7.240 | 1 |
| clothing-store | Shop5 | -7.280 | -26.484 | -16.245 | 7.240 | 1 |
| shoe-store | Shop6 | 0.000 | -26.484 | -16.245 | 7.240 | 1 |
| bookstore | Shop7 | 7.280 | -26.484 | -16.245 | 7.240 | 1 |
| electronics-store | Shop8 | 14.560 | -26.484 | -16.245 | 7.240 | 1 |
| flower-shop | Shop9 | 33.040 | -38.176 | -48.415 | 7.240 | -1 |
| pet-shop | Shop10 | 40.320 | -38.176 | -48.415 | 7.240 | -1 |
| gift-shop | Shop11 | 47.600 | -38.176 | -48.415 | 7.240 | -1 |
| hotel | Shop22 | 54.880 | -38.176 | -48.415 | 7.240 | -1 |
| union-bank | Shop13 | 62.160 | -38.176 | -48.415 | 7.240 | -1 |
| public-park | Shop12 | 34.280 | -26.484 | -16.245 | 8.840 | 1 |
| post-office | Shop14 | 43.160 | -26.484 | -16.245 | 8.840 | 1 |
| police-station | Shop15 | 52.040 | -26.484 | -16.245 | 8.840 | 1 |
| information-center | Shop16 | 60.920 | -26.484 | -16.245 | 8.840 | 1 |
| home | Maple home.glb | -13.258 | -6.425 | -16.085 | 8.946 | -1 |
| cafe | Maple cafe.glb | -4.356 | -6.765 | -16.085 | 8.778 | -1 |
| market | Maple market.glb | 4.462 | -6.765 | -16.085 | 8.778 | -1 |
| laundry | Shop21 | 13.311 | -5.846 | -16.085 | 8.840 | -1 |
| library | Maple library.glb | -13.342 | 6.765 | 16.085 | 8.778 | 1 |
| school | Maple school.glb | -4.524 | 6.765 | 16.085 | 8.778 | 1 |
| diner | Maple diner.glb | 4.378 | 6.425 | 16.085 | 8.946 | 1 |
| taxi-stand | Shop28 | 13.311 | 5.846 | 16.085 | 8.840 | 1 |
| cinema | Shop25 | 34.280 | -5.846 | -16.085 | 8.840 | -1 |
| pharmacy | Shop17 | 43.160 | -5.846 | -16.085 | 8.840 | -1 |
| gym | Shop26 | 52.040 | -5.846 | -16.085 | 8.840 | -1 |
| bus-stop | Shop27 | 60.920 | -5.846 | -16.085 | 8.840 | -1 |
| medical-clinic | Shop18 | 33.040 | 5.846 | 16.085 | 7.240 | 1 |
| dental-clinic | Shop19 | 40.320 | 5.846 | 16.085 | 7.240 | 1 |
| barber-shop | Shop20 | 47.600 | 5.846 | 16.085 | 7.240 | 1 |
| auto-repair | Shop23 | 54.880 | 5.846 | 16.085 | 7.240 | 1 |
| gas-station | Shop24 | 62.160 | 5.846 | 16.085 | 7.240 | 1 |

The source footprint rectangle is X = x ± width/2, Z = min(z,rear)..max(z,rear). `outside` adds a 0.38 m front tolerance. For the six legacy meshes, `chunks[].boundingBox` is the available declared 3D metadata. `Model` applies position X/Z and scale X only, ignoring the other transform fields. Do not apply the metadata transform a second time without checking the asset coordinate convention. The source does not establish that these boxes equal the transformed rendered geometry.

| Maple ID | Declared boundingBox min (X,Y,Z) | Declared max (X,Y,Z) | Model position X,Z |
|---|---|---|---|
| home | -17.731, -0.006, -16.085 | -8.785, 6.820, -5.290 | -3.178, 0.575 |
| cafe | -8.745, -0.006, -16.085 | 0.033, 8.390, -5.630 | -4.356, 0.235 |
| market | 0.073, -0.006, -16.085 | 8.851, 8.390, -5.630 | -5.618, 0.235 |
| diner | -0.095, -0.006, 5.290 | 8.851, 6.820, 16.085 | -5.702, -0.575 |
| school | -8.913, -0.006, 5.630 | -0.135, 8.390, 16.085 | -4.524, -0.235 |
| library | -17.731, -0.006, 5.630 | -8.953, 8.390, 16.085 | -3.262, -0.235 |

Comparing the six declared boxes with the footprint rectangles shows a 1.135 m extension beyond the front Z edge for every legacy exterior. A 1 m footprint pad would not cover even these declared boxes. This comparison uses the JSON values, not measured GLB geometry.

All six use X scale 0.84 in the JSON and in Model. All six are gated together by `hypot(x,z) < range + 33` in WorldApp, measured from the origin. There is no per-chunk distance decision there.

The 25 city prop records are 16 Light, 8 Bench and 1 BusStop. Their exact coordinates and sides are `cells[].props[]` in city/index.json. Per-cell counts are 6 at 0:-1, 6 at 1:-1, 6 at 0:0 and 7 at 1:0. The `kit` entry gives each asset URL. No per-prop world AABB is declared in this metadata.

The tuples below are `[x,z,side]`, rounded to 0.01 m. The JSON retains full precision.

| Cell | Light | Bench | BusStop |
|---|---|---|---|
| 0:-1 | [-9,-35.99,-1], [9,-35.99,-1], [-10.8,-28.67,-1], [10.8,-28.67,-1] | [-8,-36.15,-1], [-3.6,-28.51,1] | — |
| 1:-1 | [36.8,-35.99,-1], [58.4,-35.99,-1], [38.6,-28.67,-1], [56.6,-28.67,-1] | [44,-36.15,-1], [39.6,-28.51,1] | — |
| 0:0 | [-9,-3.66,-1], [9,-3.66,-1], [-9,3.66,-1], [9,3.66,-1] | [-8,-3.82,-1], [-8,3.82,1] | — |
| 1:0 | [38.6,-3.66,-1], [56.6,-3.66,-1], [36.8,3.66,-1], [58.4,3.66,-1] | [39.6,-3.82,-1], [44,3.82,1] | [59.04,-3.66,-1] |

`Batch` chooses instancing only when the GLTF has one direct child that is a Mesh. It uses that child's geometry/material, writes per-instance scale and translation in a layout effect, and computes a bounding sphere. It does not apply the child mesh's local transform in this path. The multi-mesh branch renders the cached scene as a primitive under each item group and traverses it to set material/shadow flags. Reusing one scene object for multiple parents is a risk to verify if a multi-mesh asset has multiple items. Inspect actual GLTF hierarchy and transforms before relying on either path for precise world bounds. A batch sphere covers the batch, not individual instances.

### 1.3 Trees and South District bounds

`src/fe/public/assets/3d/environment/county.json:130` contains 596 tree records. `src/fe/src/engine/County.tsx:310–336` excludes 17 in the church area and 29 in the park area using `src/fe/src/engine/southExtension.ts:284–296`, leaving 550 before distance filtering. It rejects distance ≥221 m, selects Maple_near below 38 m and Maple_distant otherwise, then groups by angular sector around the quantized player position. Sector is `floor(atan2(dz,dx)*4/PI)`; do not assume a fixed number of mounted batches. `Grove` writes scale/translation matrices and computes a batch sphere in a layout effect at 124–140. The tree model is looked up by name in County.glb. No tree-level world AABB is provided by this code.

`src/fe/src/engine/southExtension.ts:9–15,27–38,53–89,104–110,117–222` defines world-space X/Z regions and collision rectangles. The church precinct is X [-17.4,17.4], Z [19.6,37.6]. The park is X [30.2,65.0], Z [19.6,68.0]. The district is X [-18.2,66.4], Z [19.6,69.5]. The gate barrier box is X [20,27.6], Z [16,16.65]; the corridor is X [17.85,29.3], Z [15.5,19.6]. These are gameplay/selection regions, not complete mesh bounds.

| Object | Source and bounds ownership |
|---|---|
| OpenedSouthGate | `src/fe/src/engine/County.tsx:143–195` creates housings at X 20.12/27.48, Z 16.32 and rotated arms. The barrier box above is a collision proxy. |
| ChurchPrecinctFence | `src/fe/src/engine/ChurchPrecinctFence.tsx:182,450–477` uses procedural geometry and instance spheres, within and around CHURCH_PRECINCT_BOUNDS. |
| GrandCathedral | `src/fe/src/engine/GrandCathedral.tsx:20–22,113,426–473` uses the precinct center Z and nested transforms. Collision rectangles for the nave and wings are in southExtension.ts:136–145. |
| CathedralChristmasAlley | `src/fe/src/engine/CathedralChristmasAlley.tsx:23–24,104,410–448,487–557` uses world positions around Z 17.88; alley corridor is in southExtension.ts:97–102. |
| EuropeanRoyalPark | `src/fe/src/engine/EuropeanRoyalPark.tsx:286,970–1010,1157` owns procedural park geometry, instancing and animation. Park collision rectangles and bridge elevation are in southExtension.ts:158–197,249–262. |
| County terrain and streets | `src/fe/src/engine/County.tsx:249–284,339–379` uses direct County.glb mesh geometries and replacement geometries; `CityScene.tsx:268–284` uses Streets.glb. Parent/local transform preservation requires asset inspection. |

No complete world-space mesh AABB is computed for these landmark groups or the 29 city exteriors in the inspected source. Instanced spheres are local batch bounds. A future implementation must establish conservative transformed geometry bounds, including overhangs, child transforms, animation and shadow casters. The collision regions cannot establish these bounds. Actual GLB geometry bounds and scene transforms remain unverified by this source-only audit.

### 1.4 Dynamic objects and frame order

| Source | Behavior |
|---|---|
| `src/fe/src/engine/traffic.ts:62–75`, `src/fe/src/engine/lanes.ts:44–78`, `src/fe/src/engine/Vehicles.tsx:153–170,264–299,332–339` | Traffic mounts eight vehicles including the taxi, plus GrabBikes and Signals (`src/fe/src/engine/TrafficLights.tsx:136`). Vehicle rigs own visibility and part LOD. Ordinary cull distance is 41 m, VF3 45 m (`vf3Brand.ts:26–30`). Vehicle shadow flags are set in rig construction. |
| `src/fe/src/engine/people.ts:99–143`, `src/fe/src/engine/Residents.tsx:110–186,195–228,282–293` | 24 resident records create cloned rigs. Visibility uses rider state or distance <55 m, with procedural pose work within 32 m unless riding. Hand updates can force world matrix updates. |
| `src/fe/src/engine/GrabBikes.tsx:14–31,34–73`, `src/fe/src/engine/grabBike.ts:107–128` | One initial bike plus up to two patrol spawns. Bike rigs update in frames and can move the camera when riding. |
| `src/fe/src/engine/gas/OutdoorGasDelivery.tsx:14–40,118–153` | Gas frontage and delivery bike mount within 58 m of the frontage; delivery movement and visibility are owned by the component. |
| `src/fe/src/engine/RemotePlayers.tsx:92–101,103–119,179–238,271–305` | Roster-driven cloned rigs use distance hysteresis, point-frustum testing with a 4 m near exception, LOD-based shadow/nameplate flags and animation throttling. Their group is excluded from map capture. Check scene-code filtering at the roster boundary before changing visibility. |
| `src/fe/src/engine/LocalPlayerSync.tsx:22,100–118,167–221,223–288`, `src/fe/src/engine/CarriedItemLayer.tsx:25` | Local sync can snap the camera and logical avatar after Walk when server divergence exceeds 4.5 m. The third-person rig is placed at the logical avatar anchor. Carried items have a frame callback. |

The map pose `playerPose` in `src/fe/src/engine/map/mapRuntime.ts:11–16` contains X, Z and yaw only. Its writer is `Walk` at `src/fe/src/engine/Walk.tsx:503–514`, which copies the logical position and look yaw outdoors after movement. In first person `logical` aliases `camera.position`; in third person it is `anchor.current` (`Walk.tsx:319–320`). The camera is separately positioned and smoothed at `Walk.tsx:431–501`. The logical gameplay pose is also published as `localPlayerRuntime.avatarX/Y/Z` and `lookYaw` at `Walk.tsx:415–422`. `Portals.tsx:151–155,169` explicitly uses the avatar anchor in third person. `LocalPlayerSync.tsx:199–221` can reconcile the avatar and camera after Walk when the server point and midpoint are walkable. The map pose was already copied. Walk returns early during loading, dialogs, talking, riding and some seated states. Taxi/bike and portal transitions can also change the camera. The map pose is authoritative for the current minimap consumer (`src/fe/src/features/map/MiniMap.tsx:105–117`), with these freshness limits. For gameplay-distance culling, use the logical avatar source and resolve reconciliation/vehicle ownership; use the camera for frustum tests. Server self data is separately held in `src/fe/src/features/multiplayer/multiplayerRuntime.ts:35–45,76–86,275–282`.

`Walk.tsx:197–516` subscribes at priority -1. All other explicit `useFrame` calls found under `src/fe/src/engine/` use the default priority 0. The installed Fiber subscription sorts ascending in `src/fe/node_modules/@react-three/fiber/dist/events-e51d7528.esm.js:1306–1320`; default-priority callbacks share registration order. Positive priorities take over rendering. Frame callbacks run before automatic rendering at line 17537. The camera matrix is updated by the renderer at `src/fe/node_modules/three/src/renderers/WebGLRenderer.js:1540`. A frustum callback must ensure the camera matrices are current after all camera writers. In particular, RemotePlayers reads `matrixWorldInverse` at 201–205 without an explicit camera update. A priority-0 culler is after Walk but has no guarantee of running after LocalPlayerSync, Portals, Traffic or GrabBikes.

The source-wide engine subscription inventory below gives line numbers for each call. All are priority 0 unless marked otherwise. Mounting determines which callbacks actually run.

| Path under `src/fe/src/engine/` | `useFrame` lines |
|---|---|
| Walk.tsx | 197 (priority -1) |
| CityScene.tsx | 217, 225, 265 |
| Portals.tsx | 287, 595 |
| Vehicles.tsx | 153, 264 |
| GrabBikes.tsx | 18, 42 |
| Residents.tsx | 195 |
| RemotePlayers.tsx | 179, 282 |
| LocalPlayerSync.tsx | 167 |
| Entrances.tsx | 74 |
| CarriedItemLayer.tsx | 25 |
| Cycle.tsx | 13 |
| DebugPaths.tsx | 21 |
| TrafficLights.tsx | 98 |
| gas/OutdoorGasDelivery.tsx | 118 |
| CathedralChristmasAlley.tsx | 434 |
| CathedralChristmasDecor.tsx | 709 |
| CathedralFountain.tsx | 526 |
| GrandCathedral.tsx | 403 |
| EuropeanRoyalPark.tsx | 1010 |
| EuropeanParkLake.tsx | 2180 |
| ParkBotanicals.tsx | 1314 |
| ParkWildlife.tsx | 412 |
| VersaillesReflectionFountain.tsx | 338 |
| CafeActors.tsx | 369, 555 |
| CafeInterior.tsx | 55 |
| CafeObjectHighlights.tsx | 91 |
| CafePointHand.tsx | 182 |
| cinema/Screen.tsx | 55 |
| cinema/Theater.tsx | 85 |
| gas/GasActors.tsx | 141 |
| gas/GasScene.tsx | 674 |
| pharmacy/PharmacyProducts.tsx | 225 |
| store/Products.tsx | 192 |

Interior-only callbacks in this list are not necessarily mounted outdoors. `Portals.tsx:151–180,287–313` resolves interaction from logical avatar coordinates in third person and camera coordinates otherwise and updates prompt state on change. `Walk.tsx:377–394` uses coordinate collision through world.ts, buildings.ts, southExtension.ts and traffic occupancy. Rendering visibility must preserve these independent checks. Portal transitions can reposition the camera at Portals.tsx:437–540.

### 1.5 Rendering cost and visibility ownership

- `WorldApp.tsx:152–155,245–260` rounds movement to 1 m cell strings. A changed value can re-render the root; identical values may bail out. Other state changes also render the root. `County` and `CityScene` have bucket comparators, and `Model` is memoized by path. The traversal at 77–80 occurs when Model renders, not on every root render. No timings were measured.
- `CityScene.tsx:306–351,375–379` rebuilds content arrays at 8 m bucket or range changes. Single-mesh Batch rewrites matrices when its effect dependencies change, including items, night and scene (73–119). `County.tsx:310–336` rescans trees on 10 m bucket changes and Grove rebuilds matrices when points change. `Entrances.tsx:74–181` skips work below 0.4 m unless loading/animating, then rewrites nearby instance matrices. Lamp matrices are updated in `StreetLampLighting.tsx:210–246` when dependencies change. These are potential CPU/React costs, not measured bottlenecks.
- Visibility is currently distributed. React owns mounting, Three owns normal per-mesh frustum tests, and Streets, vehicle/resident rigs, remote rigs, lighting and other animated components own their own flags. `Entrances.tsx:185–220` and `StreetLampLighting.tsx:254–275` explicitly disable frustum culling on some instanced layers. Check `Cycle.tsx:13–18`, `gas/OutdoorGasDelivery.tsx:118–153` and `RemotePlayers.tsx:179–213` for independent writes. A shared visibility owner must preserve gameplay and scene state.
- `WorldApp.tsx:162–176,218–233` sets shadows only above quality 0, a fixed 1024² directional shadow map and a fixed light position. `CityScene.tsx:206–223` disables automatic shadow updates below quality 2 and requests updates at 18 Hz for quality 1. Mesh shadow flags vary, including glass exceptions in Batch and LOD0 remote shadow casting. Hiding a subtree also removes its shadows; off-camera casters can affect visible surfaces. Camera-only culling cannot establish shadow safety.
- `src/fe/src/engine/map/MapCaptureService.tsx:27–63,78–128,132–152` renders the live scene with a top-down orthographic camera at Y=180 into a target capped at 1536², reads pixels synchronously, flips rows and encodes JPEG. It hides visible mapExclude objects, restores them and render state in finally. It does not force distance-hidden or unmounted objects into the capture. Initial capture is scheduled after 2400 ms only when bounds differ or no cache exists; explicit recapture is debounced at 120 ms. `src/fe/src/engine/map/MapCoordinateService.ts:33–62` combines city and South bounds with padding.
- Explicit `mapExclude` tags occur at `src/fe/src/WorldApp.tsx:182,240` (sky; residents/traffic/debug group), `src/fe/src/engine/LocalPlayerSync.tsx:288`, `src/fe/src/engine/RemotePlayers.tsx:300`, `src/fe/src/engine/ParkWildlife.tsx:468`, `src/fe/src/engine/RoyalParkGrandGate.tsx:445,458` and `src/fe/src/engine/StreetLampLighting.tsx:251`. Other dynamic components are not automatically excluded. The live capture can omit unloaded scenery or include untagged dynamic objects. Cached bounds alone do not detect a different loaded subset. A future registry must coordinate capture overrides, restore prior state, and retain intentional exclusions.

## 2. Proposed Architecture

### Module Boundaries (`src/fe/src/engine/spatial/` & `src/fe/src/engine/culling/`)
Reuse the existing `src/fe/src/engine/` boundary for new code. Existing imports from `features/` occur in `Walk.tsx:20`, `Portals.tsx:45`, `LocalPlayerSync.tsx:17–19` and `RemotePlayers.tsx:24–25` under that directory. Record these as pre-existing boundary violations; avoid expanding them.

```mermaid
flowchart LR
  Data["Static World Data<br/>(maple.json, buildings.ts, city/index.json, South District)"]
  Presets["GraphicsPresets<br/>(Low/Medium/High/Ultra)"]
  Index["WorldSpatialIndex<br/>(32m Static Spatial Hash Grid)"]
  Cand["CandidateSelector<br/>(Refresh on cell/quality/scene change)"]
  Dist["DistanceCuller<br/>(AABB sqDist + Hysteresis)"]
  Frust["FrustumCuller<br/>(Reused Frustum + Matrix4)"]
  Shadow["ShadowOptimizer<br/>(Cached caster refs + off-camera check)"]
  Vis["VisibilityRegistry<br/>(Multi-reason visibility owner)"]
  Loop["CentralizedCullingController<br/>(Single useFrame after Walk)"]
  MapCap["MapCaptureService<br/>(Temporary override + finally restore)"]
  Debug["CullingMetrics Store<br/>(Mutable ref -> throttled Debug Overlay)"]

  Data --> Index
  Presets --> Cand
  Presets --> Dist
  Presets --> Shadow
  Index --> Cand
  Cand --> Loop
  Loop --> Dist
  Loop --> Frust
  Loop --> Shadow
  Dist --> Vis
  Frust --> Vis
  Shadow --> Vis
  MapCap -.->|override/restore| Vis
  Loop --> Debug
```

---

## 3. Core Lifecycles & Ownership Models

### 3.1 Camera Update Order
1. Existing `Walk` runs at priority `-1`, updating the logical avatar, camera and outdoor map pose.
2. A proposed `CentralizedCullingController` must run after all relevant camera/pose writers. Priority `0` follows Walk, but other priority-0 callbacks can still move the camera. Establish explicit ordering and update camera world matrices before building the frustum.
3. Automatic rendering follows the frame callbacks. Three.js skips invisible subtrees and applies native mesh frustum tests where enabled.

### 3.2 Visibility Ownership (`VisibilityRegistry`)
The proposed registry would own `Object3D.visible` for registered static objects. Existing components currently write visibility directly. Instead, each registered object holds a structured `VisibilityState`:
- `gameplayVisible: boolean` (owned by gameplay/portal/time-of-day logic — **never overwritten** by culling)
- `sceneVisible: boolean` (outdoor vs. interior scene membership)
- `distanceVisible: boolean` (computed by `DistanceCuller` with enter/exit hysteresis)
- `frustumVisible: boolean` (computed by `FrustumCuller`)
- `shadowRequired: boolean` (true if within shadow distance and potentially casting shadow into view even when slightly off-camera)
- `minimapCaptureOverride: boolean` (temporarily forces static world visibility during `MapCaptureService` capture, always restored in `finally`)

Effective `Object3D.visible`:
```text
effectiveVisible =
  gameplayVisible
  && sceneVisible
  && (minimapCaptureOverride || (distanceVisible && (frustumVisible || shadowRequired)))
```

### 3.3 Static vs. Dynamic Object Lifecycle
- **Proposed static objects** include 29 city exteriors plus 6 Maple exteriors, 25 street props, `ShopWindow`s, `Sign`s and South District landmarks. The 35 footprints already include the 6 Maple exteriors. Index conservative world-space bounds once per scene where geometry is available.
- **Dynamic objects** (vehicles, residents, bikes, delivery actors and remote players): remain **outside** `WorldSpatialIndex`. Static index is never rebuilt when dynamic objects move. `RemotePlayers` keeps its existing server AOI + client Frustum/LOD0–2 logic. `Vehicles` and `Residents` align their shadow casting and optional frustum checks with the active `GraphicsPreset` without rebuilding static spatial cells.

### 3.4 Collision, Portal & Minimap Independence
- **Collision (`Walk.tsx`) & Portals (`Portals.tsx`)**: operate strictly on pure coordinate data (`world.ts`, `city.ts`, `buildings.ts`, `southExtension.ts`). Coordinate checks do not require rendered meshes. Preserve logical pose, scene state and interaction behavior when integrating visibility.
- **Proposed minimap integration**: coordinate a capture override with the visibility owner around `gl.render(scene, ortho)` and restore it in `finally`. These registry methods do not exist in the current source. A complete capture also needs all required static objects mounted.

### 3.5 Graphics Settings & Performance Monitoring
- Single source of truth `GraphicsPresets` (`Low`, `Medium` [default], `High`, `Ultra`) consumed by `WorldApp`, `CityScene`, `CandidateSelector`, `DistanceCuller`, `ShadowOptimizer`, `SettingsModal`, and `WorldMap`.
- `CentralizedCullingController` writes frame/culling metrics to a mutable ref object (zero React `setState` per frame); the Debug Overlay polls that ref on a throttled interval (e.g., `250–350ms`) and calculates rolling P95/P99 frame times from a fixed-size ring buffer.
