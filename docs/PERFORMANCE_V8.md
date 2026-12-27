# Performance V8 — Benchmark Reliability and Offline Lake Asset Pilot

## Status and scope

**BENCHMARK_UNSTABLE.** V8 measured the existing V6/V7 production scene and created an offline GLB pilot for the Venetian bridge inside `EuropeanSwanLake`. No new GLB, LOD, batching, shader policy, or minimap renderer was integrated into gameplay. The only retained code changes are local benchmark, scene audit, and baking tools plus a pilot validation test and the generated pilot artifacts. Backend, database, authentication, multiplayer protocol, world coordinates, collision, and gameplay code were not changed.

Labels below mean: **VERIFIED** = directly observed in this workspace; **UNVERIFIED** = plausible but not isolated; **NOT_MEASURED** = no valid measurement; **REGRESSION** = measured slower result.

## 1. Benchmark environment reliability

**VERIFIED.** Two interleaved 10-run suites used `A → B → B → A → A → B → B → A → A → B`, where A is Chrome headless and B is Chrome headed. Both ran Vite production preview at 1280 × 720, DPR 1, fixed render scale 1, quality 1, Park Gate `(23.8, 28.6)` yaw `-π/2`, with mocked auth/WebSocket. Each run opened a new page and sampled six 3.2-second idle segments after 20 seconds from navigation. No slow frame was discarded. The first suite retained V6 WebGL/render hooks; the second disabled those hooks. The same Intel Iris Xe D3D11 renderer was reported in both browser modes.

All 30 A/B runs in this report (headed/headless suites and material-pass suite) reported 1280 × 720 drawing buffers at start and end, DPR approximately 1, and zero page errors. None had a nonpositive frame delta.

| Mode, five runs each | FPS values | Median FPS | Median P95 / P99 | Maximum frame range | Main draw calls |
| --- | --- | ---: | ---: | ---: | ---: |
| Instrumented headless | 14.1, 16.0, 24.3, 23.2, 24.9 | 23.17 | 62.2 / 91.6 ms | 84.7–234.5 ms | 1,411–1,414 |
| Instrumented headed | 14.8, 14.4, 23.6, 24.4, 24.7 | 23.62 | 63.6 / 78.7 ms | 83.8–899 ms | 1,410–1,413 |
| Minimal headless | 25.1, 39.3, 35.8, 15.9, 15.5 | 25.09 | 55.4 / 78.3 ms | 63.0–282.4 ms | 1,409–1,414 |
| Minimal headed | 24.3, 24.5, 24.2, 15.2, 3.9 | 24.25 | 54.7 / 73.9 ms | 84.0–28,706.2 ms | 1,410–1,416 |

**VERIFIED.** The machine was on the Acer AC power scheme, battery status `2` at 100%. Before-run CPU utilization ranged 23.44–97.86%, measured total CPU frequency 1,298.78–3,353.63 MHz, and available RAM 554–2,517 MB. An unrelated Edge process (`pid 32300`) was the highest reported Windows 3D GPU-engine consumer before every run at 42.85–78.48%. Aggregate shared GPU-memory usage for that adapter LUID ranged 2.47–3.29 GB during the instrumented suite; this counter includes other processes and does not isolate the game. World-ready time ranged 5.11–20.94 seconds in the minimal suite. The last headed run recorded a 28.7-second frame and 184 long tasks; one long task lasted 27.77 seconds during that gap. Per-process GPU memory, GPU clock, GPU temperature, CPU temperature, and thermal-throttle state were **NOT_MEASURED** because reliable sensors were unavailable through the installed tools.

**UNVERIFIED.** The Edge GPU load, low free RAM, CPU frequency drift, and OS scheduling are credible contributors to the V6/V7 throughput difference at the same ~1,409 calls. These observations do not isolate one causal factor. Chrome headed did not consistently outperform headless, and the two profiler modes ran in separate sequential suites; their median difference is not a controlled estimate of instrumentation overhead. The V6 `402.8 ms` stall remains unattributed.

Across the ten independent minimal runs, end-of-sample JS heap estimates ranged 198–226 MB and renderer geometry count stayed at 512–513. These page-to-page snapshots cannot establish leak behavior; the repeated-movement soak below is the relevant memory check.

Raw runs and host snapshots: `src/fe/world-profile-v8-ab/` and `src/fe/world-profile-v8-ab-minimal/`. The new [benchmark environment script](../src/fe/scripts/benchmark-environment.ps1) records the host counters around each run. The profiling script now supports `PROFILE_HEADLESS=0` and `PROFILE_INSTRUMENT=0`.

## 2. Asset complexity audit

**VERIFIED.** A separate instrumented scene audit at Park Gate captured the following scene-graph populations. Counts are subtree totals and can overlap: `EuropeanRoyalPark` includes the lake and botanicals. Bounds are world-space estimates from the current geometry and transforms. Texture bytes estimate uncompressed RGBA images and may double-count shared textures across rows; geometry bytes include attribute/index buffers only.

| Group | Meshes | Instances | Triangles | Geometries | Materials | Textures | Transparent meshes | Geometry bytes | Estimated texture bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| EuropeanRoyalPark | 3,122 | 5,605 | 956,170 | 1,544 | 112 | 57 | 274 | 14.3 MB | 45.2 MB |
| EuropeanSwanLake | 877 | 380 | 111,156 | 231 | 44 | 27 | 239 | 0.98 MB | 15.5 MB |
| VenetianMarbleBridge | 100 | 40 | 5,748 | 40 | 6 | 4 | 0 | 0.13 MB | 4.2 MB |
| EuropeanParkBotanicals | 9 | 4,206 | 502,754 | 7 | 9 | 8 | 1 | 0.02 MB | 6.3 MB |
| VersaillesReflectionFountain | 46 | 96 | 11,250 | 28 | 11 | 5 | 34 | 0.37 MB | 4.7 MB |
| StMapleGrandCathedral | 947 | 1,036 | 148,780 | 760 | 61 | 16 | 76 | 3.58 MB | 15.2 MB |
| ChurchPrecinctFence | 665 | 1,138 | 99,532 | 301 | 15 | 5 | 0 | 1.66 MB | 5.1 MB |

**VERIFIED.** `EuropeanSwanLake` had 877 visible mesh nodes, 92,469 mesh vertices before instance multiplication, 745 geometry groups, and no multi-material mesh in the audit. Its `onBeforeRender` callbacks averaged about 786 per main frame in a second diagnostic run; callbacks are not identical to actual GPU calls. Critically, 180 of its 239 transparent meshes used double-sided transparent materials without `forceSinglePass`. Three.js can render such a mesh in two passes, so the extra ~180 submissions explain most of the 877-mesh versus ~1,053-call ablation gap. The residual difference depends on visibility, render order, and objects outside the selected group. The 5-run A/B below directly tested this hypothesis.

Source classification: the lake's quay, bridge, shoreline plants and stone details are rigid; water textures, fountain effects, swans and koi are animated; bridge, pond and paths retain existing collider/interaction ownership in the procedural scene. `ParkBotanicals` already uses instancing for most geometry with shader-driven wind and CPU-updated willow fronds. The reflection fountain updates water, ripples and instanced droplets. Precise per-group shader variants, texture-upload costs, CPU update time, and interactive-object counts are **NOT_MEASURED**. Scene-audit callback counts are diagnostic only and were never used as normal-play FPS.

## 3. Offline asset pipeline pilot

**VERIFIED.** Blender MCP was unavailable because the Blender addon server was not running and the installed addon was reported outdated. The pilot therefore used the existing Three.js geometry and `GLTFExporter` offline, rather than remodeling the lake. The baker expanded existing bridge instances, applied source world transforms into lake-local coordinates, partitioned by the existing 32 m spatial cell size, grouped compatible opaque meshes by material/attributes/render/shadow flags, and exported one GLB per cell. Water, koi, swans, fountain effects, and all gameplay colliders remained in the original scene.

| Pilot chunk | Source cell | Baked meshes | Triangles after GLB reload | GLB bytes |
| --- | --- | ---: | ---: | ---: |
| `lake-bridge-cell-1-0.glb` | `1:0` | 9 | 4,800 | 383,492 |
| `lake-bridge-cell-1-1.glb` | `1:1` | 7 | 948 | 141,708 |

The pilot processed 100 bridge mesh nodes and 40 expanded instances. The two round-tripped GLBs retained all **5,748** source triangles, 16 baked mesh nodes, and world bounds within the bridge footprint. Reload also preserved normal and UV attributes on all 16 baked meshes. Total GLB transfer size is **525,200 bytes**; the procedural source had no equivalent standalone download, so this does not demonstrate a download-size improvement. The pilot files and [manifest](../src/fe/pilot-assets/v8-bridge/manifest.json) are kept outside the production asset path. A test checks GLB headers, lengths, chunk bounds, mesh counts, triangle totals, and normal/UV presence.

**UNVERIFIED / potential regression:** each GLB was exported independently, so material and texture payloads may be duplicated across chunk files and loaded as separate GPU resources. A production pipeline must resolve cross-chunk ownership and measure decoded GPU memory before adopting this format. The bake did not use meshopt, KTX2, simplification, or a new dependency because no stable performance evidence justified those steps.

The same page loaded the GLBs temporarily and captured [before](../src/fe/pilot-assets/v8-bridge/bridge-before.png) and [after](../src/fe/pilot-assets/v8-bridge/bridge-after.png) views at the lake. The bridge retained its visible shape and position in this view; moving swans, koi and foliage changed between shots. This is a visual spot check, not a pixel-perfect regression test. **NOT_MEASURED:** production FPS, decode time, GPU memory and shader cost of the pilot. The asset was **not integrated** because the reliability gate failed.

## 4. Material-pass A/B

**VERIFIED.** A profile-only toggle set `forceSinglePass` on double-sided transparent lake materials. The variant sequence was `A → B → B → A → A → B → B → A → A → B`, five runs each on the same production build, headless, minimal profiler, fixed viewpoint and quality. A is the current material policy; B is the toggle. Results:

| Variant | Median FPS (range) | Median P95 / P99 | Max frame values | Median draw calls |
| --- | ---: | ---: | --- | ---: |
| A, current | 34.50 (27.21–36.30) | 44.7 / 60.0 ms | 101.6, 1,035, 107, 964, 1,014 ms | 1,412 |
| B, single pass | 31.45 (26.87–34.13) | 49.2 / 61.7 ms | 84, 85, 68, 79, 86 ms | 1,232 |

**REGRESSION / UNVERIFIED:** B reduced calls by ~180 and removed >100 ms spikes in these five runs, but its median FPS was 3.05 lower and P95 4.5 ms higher. The host load still varied. Because frame-time improvement was not demonstrated, the toggle was **not added to production**. An isolated visual comparison of koi fins for this candidate was not completed.

## 5. Existing architecture and remaining work

**VERIFIED.** The frontend already has `useLoader` cache, a streaming asset priority queue, and `AssetCacheManager` with reference counts for procedural GPU resources. A new AssetRegistry/Loader/Cache stack would duplicate these facilities at MVP scale. `VisibilityRegistry` already provides the world Spatial Hash Grid, frustum/distance culling and hysteresis; the pilot baker reused its cell size and added no runtime culling system. The V6 static minimap image avoids automatic full-city capture, while manual “Refresh 3D” still uses the current live capture path and may stall. V8 did not change that user flow.

**NOT_MEASURED:** production A/B among current scene, runtime spatial batching and offline GLB; LOD0/1/2 visual and FPS comparison; quality 2/3 shadow pass; live 10–20 player multiplayer; five-run Cathedral/Park Entry/rotation/cell-transition/minimap suites. Those comparisons would be misleading while the benchmark is `BENCHMARK_UNSTABLE`. The V7 rigid koi instancing stall is not reimplemented; its shader compilation versus buffer upload attribution remains **UNVERIFIED**.

### Extended memory probe

**VERIFIED within this route only.** The [15-minute production run](../src/fe/world-profile-v8-extended-15min.json) recorded 15 samples over 896.8 seconds. JS heap estimate started at 229.4 MB and ended at 219.9 MB (sample range 201.9–230.5 MB). Renderer geometry count rose from 513 to 613 and textures from 92 to 114 during initial streaming, then both remained at 613/114 in later samples. There were four long tasks and no page errors. This does not show monotonic heap growth in this run.

**LIMIT:** the repeated two-second forward/back input moved only within x=23.40–23.96, z=28.6, likely constrained by the local path. This probe cannot establish memory behavior across streaming cells, interiors, or extended multiplayer sessions. Chrome's JS heap estimate also excludes GPU memory.

## 6. Verification and next phase

- `npm test`: **104/104 PASS**, including the new offline-pilot GLB validation.
- `npm run lint`: **PASS**.
- `npm run format`: **PASS**.
- `npm run build`: **PASS**, including `tsc --noEmit` and Vite production build.
- No commit or push was made.

The next phase should first repeat the interleaved baseline after the unrelated GPU load and RAM pressure are reduced, while logging CPU/GPU utilization and temperatures if reliable sensors become available. Once run-to-run variance is small enough, compare the pilot in production with the same coordinates, camera, duration and quality before integrating it. Defer asset-wide LOD and minimap architecture changes until this gate produces causal A/B evidence. Current targets of 60 FPS idle, 45 FPS movement, <500 Park Gate calls, P95 <25 ms and P99 <33.3 ms are **not verified as achieved**.

### Files created or changed in V8

- `docs/PERFORMANCE_V8.md`: evidence, decisions, and limits.
- `src/fe/scripts/profile-world.mjs`: headed/minimal modes, group audit, profile-only material experiment, bridge bake/preview, and extended memory sampling. The script was already an untracked local profiling tool before V8.
- `src/fe/scripts/benchmark-environment.ps1`, `benchmark-single-pass.ps1`, `scene-audit.mjs`, `bake-static-bridge.browser.js`, `summarize-profiles.mjs`: repeatable local measurement, bake and summary helpers.
- `src/fe/pilot-assets/v8-bridge/`: two GLBs, manifest, screenshots and regeneration notes; not imported by production.
- `src/fe/tests/offline-asset-pilot.mjs`: pilot artifact validation.
- `src/fe/world-profile-v8-*`: raw benchmark data, kept separate from application source.
