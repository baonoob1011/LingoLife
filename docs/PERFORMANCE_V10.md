# Performance V10 — spatial rendering

## Scope and source audit

The city already has `WorldSpatialIndex` (32 m spatial hash), `VisibilityRegistry`, frustum and distance culling with hysteresis, and static park batching. The Park Gate workload is dominated by the park/lake scene rather than the building candidate query. The lake contains animated water, swans and koi, so batching the entire subtree would break animation or transparent ordering. No world coordinate, collider, portal, backend, database, or multiplayer protocol was changed.

## Implemented algorithms

| Change | Implementation | Runtime cost | Default |
| --- | --- | --- | --- |
| XZ spatial instances | `partitionSpatialInstances` uses the existing grid's cell coordinate function. Reeds and oak leaf instances can be grouped by geometry, material, cell and shadow configuration. Each chunk computes its complete bounds and registers with `VisibilityRegistry`; matrices are written at mount, not each frame. Test cell sizes: 16, 32, 64 m. | O(n) partition time and O(n + k) memory for n instances and k cells; per-frame visibility uses the existing nearby-cell query. | Off (`?parkSpatial=16`, `32`, or `64`) |
| Foliage LOD | Oak, blossom and cypress foliage can use segment counts 4, 2, 1. Camera distance to the instance bounding box, projected diameter and hysteresis choose the level. Close trees retain original geometry. Billboard level was omitted because these volumetric crowns use transparent layered material and a flat replacement has not passed visual review. | O(g) per frame for g foliage groups/chunks; no frame allocation in the selector. | Off (`?parkLod=1`) |
| Cosmetic scheduling | Willow matrices update continuously nearby, at up to 20 Hz in the middle range and 8 Hz far away. Elapsed time advances the animation phase correctly. Wind shader time remains continuous. NPC and gameplay simulation are unaffected. | O(1) scheduling; O(fronds) only on due frames. | Off (`?parkAnimation=1`) |
| Static lake batching | Static reeds/shore decoration are grouped by material and spatial cell; transparent objects and meshes crossing cells remain independent. Dynamic water, swans and koi are not merged. | O(m + v) mount work for m meshes/v geometry vertices; no rebatching each frame. | **On** (`?parkLakeBatch=0` disables it) |

`StaticMeshBatcher` still supports its previous nonspatial mode. The spatial option uses the existing registry instead of introducing another index. Tests cover negative XZ positions, 16/32/64 m boundaries, bounding and crossing-cell behavior, LOD hysteresis, animation cadence and transparent batching.

## Benchmark method and results

Production Vite preview, headless Chrome 159, Windows, Intel Iris Xe D3D11 hardware renderer, 1280 × 720, DPR 1, fixed quality/render scale 1. Auth and WebSocket are mocked by the existing benchmark harness. Park Gate start `(23.8, 28.6)`, yaw `-π/2`, idle camera. The five baseline and lake-batched samples were run interleaved. Files `v10-final-baseline*.json` and `v10-final-lake*.json` retain every captured frame, including slow frames. The computer had background GPU activity, so these are noisy measurements, not a stable hardware target.

| Park Gate, five runs | Baseline A (`parkLakeBatch=0`) | Static lake batching E | Difference |
| --- | ---: | ---: | ---: |
| Median FPS | 28.60 | 33.44 | +16.9% |
| FPS run range | 24.63–52.22 | 25.44–38.31 | Overlapping |
| Median frame P95 | 60.1 ms | 56.0 ms | −4.1 ms |
| Median frame P99 | 77.2 ms | 70.3 ms | −6.9 ms |
| Median max frame | 118.7 ms | 86.2 ms | −32.5 ms |
| Median draw calls | 1,406 | 1,312 | −94 (−6.7%) |
| Median submitted triangles | 1,035,102 | 1,035,212 | Essentially unchanged |
| Median world ready | 5,335 ms | 5,260 ms | Within run variance |
| Single sampled JS heap median | 218.6 MB | 201.0 MB | Not a leak measurement |

The call reduction is repeatable in these five captures. FPS improvement is promising, but the wide overlapping ranges prevent a strong causality claim. Market with retained batching, one run: 60.04 FPS, P95 19.3 ms, P99 21.1 ms, maximum 24.2 ms, up to 335 calls and 250,728 triangles. It does not establish the movement target.

| Independent one-run variant, Park Gate | FPS | P95 | P99 | Decision |
| --- | ---: | ---: | ---: | --- |
| Baseline A, first run | 30.04 | 58.7 ms | 71.3 ms | Reference only |
| Spatial 16 m B | 27.47 | 64.4 ms | 78.5 ms | Flag only |
| Spatial 32 m B | 30.31 | 57.8 ms | 80.2 ms | Flag only |
| Spatial 64 m B | 40.49 | 41.1 ms | 51.9 ms | Flag only; later run, noisy |
| LOD C | 32.65 | 49.1 ms | 57.5 ms | Flag only; triangle count did not materially change at the gate |
| Animation scheduling D | 27.25 | 60.1 ms | 69.8 ms | Flag only |
| Lake batching E, first run | 33.83 | 46.6 ms | 58.1 ms | Retained after five-run comparison |

Spatial partition reduced Park Gate calls to roughly 1,354–1,361 but did not demonstrate a reliable FPS gain. LOD and animation scheduling remain opt-in pending route and visual validation; the one-run FPS differences may be noise. A diagnostic run with GPU timer queries on the retained build sampled main-pass GPU time median 14.84 ms, P95 26.08 ms, P99 34.97 ms. CPU render-pass median was 14.4 ms, P95 24.5 ms, P99 32.3 ms. GPU timing was not collected for baseline, so this is not an A/B GPU improvement claim.

## Route and visual checks

Single Park Entry route runs reached approximately x=33.1 from the fixed start without a page error: baseline 43.58 FPS / P95 35.2 ms, retained 56.18 FPS / P95 25.6 ms. A single camera-turn run gave baseline 40.61 FPS / P95 41.2 ms and retained 37.75 FPS / P95 50.3 ms; endpoint camera orientation and therefore visible call counts can vary with frame rate, so this requires a fixed-angle repeat. Gate screenshots [`v10-baseline.png`](v10-baseline.png) and [`v10-lake.png`](v10-lake.png) show the same overall gate and park scene. Close-up reeds, a complete 360° turn, cathedral, multi-cell walk, collider/portal E, interiors and live multiplayer were not visually verified in V10. The browser smoke test result is recorded below.

## Quality gates and limits

`npm test`: 109/109 passed. `npm run lint`, `npm run format`, `npx tsc --noEmit`, `npm run build`, and `git diff --check`: passed. `npm run browser` failed after reaching the cafe flow because `getByLabel('Reply')` did not become visible within 30 seconds (`tests/browser.js:100`). This does not establish a V10 rendering regression; the complete portal/dialogue smoke test remains unverified. No dependency added, no commit or push. Prior working-tree changes from the building-data task were preserved.

The remaining Park Gate workload is approximately 1,312 calls and 1.03 million triangles with lake batching, still far from the aspirational 500-call target. The lake batching result does not prove 45 FPS movement or P95 under 25 ms. `NOT_MEASURED`: five-run A/B for spatial/LOD/scheduling, fixed-angle 360° turns, Cathedral Route, multi-cell movement, long-duration memory growth, baseline GPU timing, complete visual/collider/portal regression, and live multiplayer. These need controlled route playback and a quieter GPU before enabling the other flags by default.
