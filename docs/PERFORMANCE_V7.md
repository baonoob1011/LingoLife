# Performance V7 — Spatial Rendering Investigation

## Status

V7 did **not** reach the requested frame targets. Three lake batching experiments were reverted after measured frame regressions or unstable results. The production scene is left at the V6 rendering behavior. The retained V7 change is to the local profiling script: an ablation now waits for its scene group to mount, and a CPU profile can begin after warm-up (`PROFILE_CPU_WARM=1`). No backend, database, multiplayer protocol, collision, or world coordinates were changed; no commit or push was made.

## Environment and method

- Chrome headless production preview, 1280 × 720, DPR 1, fixed render scale 1, quality 1, Intel Iris Xe D3D11; mocked auth and WebSocket.
- Park Gate Idle: `(23.8, 28.6)`, yaw `-π/2`, five runs per tested variant. Raw frames were retained, including slow frames. Each run opened a fresh browser page and sampled six 3.2 second idle segments after map readiness and warm-up.
- The V6 historical baseline and V7 current baseline use the same geometry, camera, and draw call population, but their throughput is very different. Comparisons across those sessions are **not** evidence of a code improvement.

## Confirmed findings

1. `EuropeanSwanLake` is the dominant visible draw-call group at the Park Gate. An ablation of that group reduced the observed main pass from roughly 1,409 to 356 calls, while preserving the rest of the park for the diagnostic only. The group contains 877 meshes and 10 instanced meshes. The ablation is not a proposed visual change.
2. The V6 retained `StaticMeshBatcher` merges by material, shadow flags, and geometry attributes over a whole subtree. It does not create spatial chunks. Parent `userData.dynamic` excludes the entire lake and fountain subtrees from that batcher, including their static pieces. The existing `VisibilityRegistry` already uses a Spatial Hash Grid, frustum testing, distance culling, and hysteresis for registered static objects. A second culling subsystem would duplicate it.
3. Warm CPU sampling still shows substantial time in Three/WebGL draw submission: `renderBufferDirect` had 353 self samples, `bindVertexArray` 256, and `drawElements` 162 in one diagnostic. The GPU timer extension was available with no disjoint results. A separate instrumented idle diagnostic measured main-pass GPU time median 20.93 ms and P95 64.15 ms. These are diagnostic timings with profiling overhead, not normal-play FPS.
4. V6's 402.8 ms idle frame occurred near 7.307 s. Nearby main renders took about 20–30 ms and no shader link coincided with the gap. The available V6 trace does not distinguish OS scheduling, GPU/driver wait, or GC for that gap. V7 did not reproduce that exact 402.8 ms event, so its root cause remains **unverified**.
5. Manual minimap refresh remained expensive. One V7 trace measured `map:render` at 10,637.7 ms CPU and 9,576.7 ms GPU, with 703.1 ms readback wait and 1,270.1 ms encode. The static initial overview from V6 avoids automatic capture, but the existing explicit “Refresh 3D” action still renders the whole city. This was a single instrumented run on a degraded session, not a five-run estimate.

## Park Gate Idle A/B results

Values are median across five runs; ranges are in parentheses. V7 current baseline is the restored V6 rendering code measured during this task.

| Variant | FPS | P95 / P99 frame time | Max frame time | Calls | Triangles | Decision |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| V6 historical | 35.82 (27.57–38.22) | 46.8 / 58.2 ms | 87.5 ms (72.9–402.8) | 1,409 | 1.03 M | Historical reference |
| V7 current baseline | 17.36 (12.01–17.94) | 99.0 / 149.7 ms | 319.3 ms (193.5–603.7) | 1,409 | 1.04 M | Current reference |
| Whole lake static batching | 26.44 (10.63–31.67) | 74.5 / 122.4 ms | 311.1 ms (172.7–497.6) | 1,042 | 1.03 M | Reverted: wide variance and large spikes; cannot establish a reliable gain |
| Shoreline botanical batching | 14.75 (13.74–23.20) | 110.7 / 164.6 ms | 256.2 ms (170.2–742.4) | 1,308 | 1.04 M | Reverted: worse median than current baseline |
| Rigid koi instancing, one run | 8.33 | 140.0 / 574.3 ms | 13,562.7 ms | 1,214 | 1.03 M | Reverted immediately: severe 13,032.2 ms main render stall |

The current and historical baselines had almost identical draw calls but a twofold FPS difference. World ready time also varied from a historical median 3.43 s to 5.62 s in the V7 session. GPU driver load, host load, or power state was not recorded well enough to attribute this drift. The V7 trials were sequential, not an interleaved A/B sequence; this further limits causal interpretation. Renderer geometry counts fell during batching, but JS heap samples were noisy and showed no demonstrated memory gain. No extended memory-leak test was completed.

## Architecture and follow-up

Current static visibility work is approximately proportional to nearby grid cells plus candidate entries, rather than all registered static objects per frame. Dynamic vehicles and residents still evaluate visibility per actor. V6 batching performs a mount-time traversal and merge of eligible meshes by material; global groups can lose local frustum granularity. The V7 attempts showed that lower call counts alone are insufficient: larger merged geometry and new instanced shader variants can increase frame time or compilation cost.

A future spatial batching implementation should split static lake architecture into small, fixed XZ chunks, keep transparent and articulated objects separate, and compare interleaved builds on a stable device. A future LOD or animation budget needs an isolated visual and frame-time A/B before it is enabled. No new LOD, animation scheduler, or shadow policy was shipped in V7. Quality 1 does not render shadow passes, so shadow cost remains **NOT_MEASURED**. React reconciliation, physics, and collision were inspected at source level but not isolated with reliable per-system timing.

## Verification and limits

- `npm test`: **103/103 pass**.
- `npm run lint`: **pass**.
- `npm run format`: **pass** after formatting the restored lake file.
- `npm run build`: **pass** (`tsc --noEmit` and Vite production build).
- A screenshot of the shoreline experiment was inspected; the scene rendered. That experiment was reverted. Current visual appearance is the V6 implementation. Automated visual comparison, extended gameplay, live multiplayer, High/Ultra shadow profiling, and five-run Cathedral/Park Entry/rotation/cell-transition/minimap suites were **NOT_MEASURED** in V7. The V6 report contains five-run Cathedral and Park Entry route results, but they cannot serve as V7 after measurements.
- Targets of 60 FPS idle, 45 FPS movement, <500 draw calls, P95 <25 ms, and P99 <33.3 ms are **not met or not verified**. Current scalability to a larger city or 10–20 live players is **not demonstrated**.

Raw data: `src/fe/world-profile-v7-current-baseline-5.json`, `world-profile-v7-lake-ablation.json`, `world-profile-v7-lake-batch-5.json`, `world-profile-v7-shore-batch-5.json`, `world-profile-v7-koi-batch-1.json`, `world-profile-v7-cpu-diagnostic.json`, `world-profile-v7-warm-cpu-diagnostic.json`, and `world-profile-v7-minimap-refresh-1.json`. CPU sampling data is in the corresponding `*-cpu-1.json` files.
