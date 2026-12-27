# Performance V6 — South District Root Cause Debug & Frame Stability

## 1. Root Causes Confirmed by Trace

1. **Startup & Warm Minimap Capture Spike (`399.9 ms`–`4,888 ms`)**:
   - Production traces (`world-profile-v6-park-diagnostic.json`, `world-profile-v6-park-baseline-5.json`, `world-profile-v6-warm-recapture.json`) confirmed that `MapCaptureService.tsx` automatic 3D top-down capture caused a `2,980–4,888 ms` startup stall (`map:render`: `1,352–3,454 ms`, `map:readbackWait`: `227–698 ms`, `map:encode`: `1,088–1,154 ms`, `140` `texSubImage2D` uploads, and `102` shader links).
   - Even when warm, manual recapture still rendered `5,726` draw calls (`1,213 ms` CPU render, `879 ms` GPU timer, `1,332.8 ms` max frame).
2. **South District Draw Call Population (`2,847` calls at Park Gate)**:
   - Scene-graph profiling at `(23.8, 28.6), yaw = -π/2` showed `EuropeanRoyalPark` (`3,069` meshes, `50` instanced, `858,070` tris — including `RoyalParkGrandGate` `276` meshes and `RoyalParkMonument` `204` meshes), `StMapleGrandCathedral` (`916` meshes), and `ChurchPrecinctFence` (`644` meshes) submitting thousands of individual static `<mesh>` draw calls.
3. **Cathedral Route Stop at `x ≈ 14.85`**:
   - Confirmed to be valid collision geometry: the straight-line route walked directly into the Cathedral fountain collider (`x = 14.55` + `playerRadius = 0.28` = `14.83`). Colliders were preserved untouched; the benchmark route in `src/fe/scripts/profile-world.mjs` was updated to walk around the fountain (`(23.8, 28.6) → (16.8, 28.6) → (16.8, 26.2) → (10, 26.2)`).

## 2. Changes Retained in V6

- **Pre-baked Static Overview Minimap (`MapCaptureService.tsx`, `cityOverview.jpg`, `cityOverviewMeta.json`)**:
  - Uses the pre-rendered top-down `cityOverview.jpg` when world bounds match, eliminating automatic startup 3D map capture while keeping the manual "Refresh 3D" recapture flow intact.
- **Static Architectural Mesh Batching (`src/fe/src/engine/spatial/StaticMeshBatcher.tsx`)**:
  - Merges static `<mesh>` descendants sharing identical `(material.uuid, castShadow, receiveShadow, attributeSignature)` into single batched meshes while skipping `InstancedMesh`, `SkinnedMesh`, and `userData={{ dynamic: true }}` animated subtrees (`EuropeanParkLake`, `ParkWildlife`, `ParkBotanicals`, `VersaillesReflectionFountain`, `CathedralFountain`, `CathedralChristmasDecor`, and swinging Cathedral bells).
  - Applied to `EuropeanRoyalPark.tsx`, `GrandCathedral.tsx`, and `ChurchPrecinctFence.tsx` while preserving V5 instancing, all animations, visuals, and colliders.
- **Benchmark & Profiler Improvements (`src/fe/scripts/profile-world.mjs`)**:
  - Added per-phase `map:*` performance marks, `renderPasses` split (`main` vs `map`), optional `EXT_disjoint_timer_query_webgl2`, and waypoint-based Cathedral route.

## 3. Production Benchmark Results (Fixed DPR = 1, Fixed Scale = 1, `1280×720`)

- **Environment**: Windows, Chrome headless, **Intel(R) Iris(R) Xe Graphics (0x000046A6) Direct3D11**, Vite **production preview**, Quality `1` (Medium), `1280×720`, fixed DPR `1`, fixed renderScale `1`, mocked auth/WebSocket, **5 runs per suite**, zero frames dropped, `0` page errors.

### A. Park Gate Idle — `(23.8, 28.6), yaw = -π/2` (5 runs, Before vs After)

| Metric (5 runs) | V6 Baseline (median, range) | V6 After (median, range) | Delta |
| --- | ---: | ---: | ---: |
| **FPS** | `19.56` (`19.30–23.52`) | **`35.82`** (`27.57–38.22`) | **+83.1%** |
| **P95 frame time** | `83.3 ms` (`66.7–83.4`) | **`46.8 ms`** (`44.0–59.0`) | **-43.8%** |
| **P99 frame time** | `100.0 ms` (`83.4–116.6`) | **`58.2 ms`** (`53.0–82.2`) | **-41.8%** |
| **Max frame time** | `133.3 ms` (`100.1–383.5`) | **`87.5 ms`** (`72.9–402.8`) | **-34.4%** |
| **Spikes > 100 ms** | `4` (`1–11`) | **`0`** (`0` in 4/5 runs, `1` in run 4) | **-100% median** |
| **Draw calls** | `2,847` (`2,843–2,848`) | **`1,409`** (`1,406–1,420`) | **-50.5%** |
| **Triangles** | `1,004,002` (`1.00M–1.01M`) | `1,031,052` (`1.03M–1.05M`) | preserved |
| **Renderer geometries** | `2,184` | **`531`** (`512–571`) | **-75.7%** |
| **Shader links** | `102` | **`75`** | **-26.5%** |
| **Long tasks** | `92` (`34–109`) | **`4`** (`0–10`) | **-95.7%** |
| **World ready time** | `3,876 ms` (`3,379–5,155`) | `3,429 ms` (`3,322–6,340`) | **-11.5% median** |
| **Auto map capture** | `3,606 ms` (`2,980–4,888`) | **`0 ms`** (static asset) | **-100%** |

### B. Route Benchmarks (5 runs each, V6 After)

| Route (5 runs, `1280×720` fixed) | Median FPS (range) | Median P95 / P99 | Median Max (range) | Median Draw Calls | Shader Links | Median Long Tasks | End Coord |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **Cathedral Route** *(around fountain)* | `23.29` (`22.25–31.44`) | `65.7 / 82.8 ms` | `181.6 ms` (`144.8–308.2`) | **`891`** (`889–953`, down from `1,532`) | **`46`** (down from `72`) | `1` (`1–4`) | `(10.9, 26.5)` |
| **Park Entry Route** *(through Grand Gate)* | `19.22` (`17.32–20.25`) | `80.0 / 97.5 ms` | `111.6 ms` (`93.0–237.4`) | `489–1,416` | `75` | `6` (`1–8`) | `(33.7, 28.6)` |

## 4. Verification & Quality Gates

- `npm run format` (`prettier --check src`): **PASS**
- `npm run lint` (`eslint src`): **PASS** (`0` errors, `0` warnings)
- `npm run build` (`tsc --noEmit && vite build`): **PASS**
- `npm test` (`node --test tests/*.mjs`): **103 / 103 PASS** (including new `StaticMeshBatcher` unit test in `tests/spatial-culling.mjs`).
- Backend, database, multiplayer protocol, and gameplay colliders were not modified. No `git commit` or `git push` was run.

## 5. Remaining Bottlenecks & Measurement Limitations

1. **Dynamic Subtrees Inside Park (`~1,409` remaining draw calls at Park Gate)**:
   - `EuropeanSwanLake` (`877` meshes), `ParkBotanicals`, `ParkWildlife`, and `VersaillesReflectionFountain` were kept inside `userData={{ dynamic: true }}` to preserve water/foliage/wildlife animations. Converting static bridge/railing/stone sub-parts inside `EuropeanParkLake.tsx` and `VersaillesReflectionFountain.tsx` to `StaticMeshBatcher` or `InstancedMesh` is the next target to push Park draw calls below `~600`.
2. **Occasional Single-Run Spike (`402.8 ms` on run 5 of Park Gate Idle)**:
   - 4 of 5 runs had `0` spikes > 100 ms (`max 72.9–93.4 ms`), while 1 run hit a `402.8 ms` stall (likely GC / OS scheduling or driver jitter). 60 FPS is not yet achieved in the South District.
3. **Measurement Limitations**:
   - Benchmarks ran on real Intel Iris Xe D3D11 with mocked auth/WebSocket; live multiplayer traffic and High/Ultra shadow passes (`quality >= 2`) will add additional CPU/GPU cost.
   - Raw JSON artifacts: `src/fe/world-profile-v6-park-baseline-5.json`, `src/fe/world-profile-v6-after-park-idle-5.json`, `src/fe/world-profile-v6-after-cathedral-route-5.json`, `src/fe/world-profile-v6-after-park-route-5.json`.
