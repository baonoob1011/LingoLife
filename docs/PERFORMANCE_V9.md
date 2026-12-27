# Performance V9 — Benchmark reliability gate

## Outcome

**BENCHMARK_UNSTABLE.** Phase 1 did not pass the proposed reliability gate. No production rendering, geometry, LOD, GLB, transparency, minimap, collision, or gameplay code was changed. The V8 bridge GLBs remain an offline pilot. No commit or push was made.

## Method and evidence

Read `PERFORMANCE_V5.md` through `PERFORMANCE_V8.md`, parsed all 72 available V5–V8 raw JSON files (6/18/10/38 by version), and inspected the V8 scene audit and benchmark metrics. Also read current park/botanical/lake rendering code, `VisibilityRegistry`, `StaticMeshBatcher`, asset cache/streaming code, bridge pilot manifest, and benchmark scripts. Reused `scripts/benchmark-environment.ps1` without changing its settings. Two consecutive five-run blocks used production preview, headless Chrome, the minimal profiler, 1280×720, DPR 1, fixed render scale 1, quality 1, Park Gate `(23.8, 28.6)`, yaw `-π/2`, six 3.2-second idle samples starting 20 seconds after navigation, and mocked auth/WebSocket. The Intel Iris Xe D3D11 renderer was identical across all runs. All runs exited successfully with zero page errors. No frame was excluded.

Raw profiles and host snapshots: [`world-profile-v9-baseline`](../src/fe/world-profile-v9-baseline/) and [`world-profile-v9-baseline-repeat`](../src/fe/world-profile-v9-baseline-repeat/).

| Block | FPS per run | Mean FPS | FPS CV | P95 per run (ms) | P95 CV |
| --- | --- | ---: | ---: | --- | ---: |
| First five | 23.4, 27.4, 25.2, 25.2, 23.9 | 25.0 | 5.5% | 57.8, 50.8, 53.5, 53.3, 59.9 | 6.0% |
| Repeat five | 25.3, 25.8, 29.1, 35.9, 34.0 | 30.0 | 14.3% | 60.8, 54.9, 49.6, 44.1, 51.0 | 10.7% |
| All ten | 23.4–35.9 | 27.5 | **14.7%** | 44.1–60.8 | 9.0% |

The first block alone would pass the suggested ≤10% FPS and ≤15% P95 CV checks. Across ten runs, FPS CV exceeds 10%, while the scene still submitted roughly 1,405–1,413 main draw calls. The difference between block means (25.0 versus 30.0 FPS) makes a small rendering A/B unsafe to interpret. Maximum observed frame time was 146.0 ms; the 28.7-second V8 stall was not reproduced. World-ready time ranged 5.35–7.27 seconds. These are idle results, not movement results.

**VERIFIED host observations.** Before-run available RAM ranged 986–3,192 MB and total CPU utilization 18.69–58.09%. The highest sampled 3D GPU-engine counter before individual runs ranged 0.16–14.98%; these one-second samples do not capture full in-run GPU contention or isolate the game's GPU time. The earlier V8 Edge reading of 42.85–78.48% was not reproduced in these snapshots. The Acer power scheme was active, battery status 2 at 100%. At one read-only process inventory there were 23 Chrome processes using about 2,847 MB working set, one IntelliJ process using about 2,259 MB, and nine Edge processes using about 430 MB. Top CPU processes in successive pre-run snapshots changed among SQL Server, Edge, Windows services, IntelliJ and Windows Defender. No browser, IDE, database or other user process was terminated or reconfigured.

**UNVERIFIED cause.** Changing background CPU/RAM load and scheduling are credible contributors to run drift, but the present snapshots do not prove one cause. Hardware acceleration is confirmed by the ANGLE Intel Iris Xe D3D11 renderer. Reliable GPU clock, temperature, thermal throttle, per-process GPU memory and sustained GPU timings were **NOT_MEASURED**. The run therefore cannot establish whether the remaining frame cost is CPU bound or GPU bound.

## Source audit and deferred experiments

**VERIFIED source and V8 audit.** `EuropeanParkBotanicals` contains nine visible instanced meshes, 4,206 instances and about 502,754 submitted triangles at the Park Gate scene audit. Its bounds span approximately x=27.86–67.92 and z=15.92–70.60; the shared mesh bounds can keep a broad instance population submitted when only part is visible. The willow frond instance matrices are recomputed in `useFrame`; other botanical matrices are initialized in `useLayoutEffect`. This identifies candidates for isolated GPU triangle, CPU animation and spatial culling tests, not a measured bottleneck or proof that simplification will improve FPS. Visible instance counts, per-group GPU time and screen-space size were **NOT_MEASURED** in V9.

`VisibilityRegistry` already provides spatial indexing and culling; `StaticMeshBatcher`, `AssetCacheManager`, the asset priority queue and loader cache already exist. V9 did not add a second spatial or asset system. The V8 bridge pilot remains two GLBs totaling 525,200 bytes, with 16 baked meshes and 5,748 triangles after reload. Its production decode, GPU memory, visual parity under all lighting, load time and frame-time A/B remain **NOT_MEASURED**. The V8 lake-wide `forceSinglePass` trial reduced calls but worsened median FPS/P95, so it was not reintroduced. Manual minimap refresh was previously measured as expensive in V6; V9 made no minimap change.

The gate prevented production integration and meaningful A/B for geometry simplification, LOD, spatially partitioned instancing, the GLB bridge, individual transparent materials, and gameplay routes. No production change was retained or reverted in V9. Real movement, multi-cell traversal, interiors, multiplayer with 10–20 players, long-session resource lifecycle, and visual/collision regression checks are **NOT_MEASURED** in V9. The V8 15-minute memory probe moved less than one meter, so it does not cover those routes.

## Verification and next measurement

Quality gates on the current frontend workspace: `npm test` **104/104 PASS**, `npm run lint` **PASS**, `npm run format` **PASS**, and `npm run build` **PASS** (TypeScript plus Vite). The build emitted the existing chunk-size advisory. The measured baseline does not verify 60 FPS idle, 45 FPS movement, P95 <25 ms, P99 <33.3 ms, or <500 Park Gate draw calls.

For a valid next A/B, first reduce or hold background browser/IDE/SQL Server/Defender workload consistently without terminating user processes automatically. Repeat interleaved variants with at least five runs per variant and the same viewport, camera, route and warmup, recording both GPU and host load throughout each run. Proceed to one botanical geometry pilot and the bridge GLB flag only after the reliability gate holds across repeated blocks.
