# Performance V5 — South District

## Scope and method

The figures below come from `src/fe/scripts/profile-world.mjs` against a Vite **production preview**. Chrome used the Intel Iris Xe D3D11 WebGL renderer at a 1280 × 720 viewport, device DPR 1, graphics quality 1, and fixed render scale 1. The same checkpoint `(23.8, 28.6)` and yaw `-π/2` faced the park gate for five idle samples in each build. Authentication and world WebSocket were mocked. Each run waited 10 seconds before collecting six 3.2 second segments. The first run can include cold cache effects; subsequent runs share the browser cache. This is a controlled stationary comparison, not a full gameplay trace.

The original V4 profiler report was not present in this workspace. Its South District numbers in the task prompt are not treated as a comparable baseline.

| Metric, median of five runs | Before | Retained change | Experimental change, reverted |
| --- | ---: | ---: | ---: |
| FPS | 19.66 | 22.71 | 14.91 |
| Frame time P95 | 83.2 ms | 66.7 ms | 83.5 ms |
| Frame time P99 | 83.5 ms | 83.3 ms | 100.2 ms |
| Draw calls, final sample | 3,053 | 2,847 | 2,709 |
| Triangles, final sample | 1,006,726 | 1,008,332 | 1,008,452 |
| Renderer geometries, final sample | 3,433 | 3,355 | 3,267 |
| Long tasks observed, median count per run | 82 | 47 | not summarized |

The slowest frame across the five retained-change runs was **399.9 ms**. Thus the retained change did not eliminate spikes over 100 ms, and 60 FPS was not achieved. A later single run of the retained build measured **16.78 FPS**, P95 83.3 ms and 2,851 draw calls. The ordered five-run FPS comparison is therefore **not a robust causal proof of FPS improvement**; runtime conditions drifted. The extra lotus stamen and reed instancing reduced calls but worsened FPS in five runs, so it was reverted. These measurements do not isolate whether that regression came from instancing, thermal throttling, or another concurrent GPU effect.

One additional production diagnostic counted **102 WebGL shader-link calls** during page load and sampling. A scene-graph traversal at the park gate found 3,069 mesh objects in `EuropeanRoyalPark` (50 are instanced), including 877 in `EuropeanSwanLake`. The traversal count includes nested and potentially culled objects; it is not a draw-call count. It supports further investigation of the park's procedural mesh population, while the renderer's 2,851 calls are the actual draw-call sample.

The retained changes instance 24 identical petals per lotus blossom and three types of repeated park perimeter pier mesh per fence segment. The latter keeps per-segment culling. Shapes, materials, world placement, and visual geometry are preserved. The profile-only scene bridge is enabled with `?profile=1`; normal gameplay does not expose it.

## Verification and limitations

- Frontend: `npm test` 102/102 passed, `npm run lint` passed, `npm run format` passed, `npm run build` passed (including TypeScript).
- A final park gate screenshot was captured at `src/fe/world-profile-v5-retained.png`; it shows the entrance and minimap. A close-up visual comparison of every instanced lotus and fence pier was not completed.
- Route mode now stops by world coordinates rather than held-key duration. The production route from `(23.8, 28.6)` to within 1 m of `(34, 28.6)` completed; this verifies travel through the park gate in the mocked single-player session. There is no comparable before-route measurement.
- The cathedral approach from `(23.8, 28.6)` reached `(20.97, 28.6)`. A straight-line route toward `(10, 28.6)` timed out at `(14.85, 28.6)` after 60 seconds. The benchmark did not determine whether a collider or route choice caused the stop; it is not a valid performance sample.
- Cathedral interior approach, shops, return travel, multiplayer, cold/warm rotation, dynamic resolution, long-running memory growth, GPU timer queries, per-pass shadow draw calls, and the V4 minimap capture pulse were **NOT_MEASURED** in this V5 session. A CPU/GPU trace attributing the remaining spike to a particular stage was not captured.
- The three scenarios above used the same physical GPU, viewport, fixed DPR, checkpoint, and camera yaw. Browser and OS load can still vary. No frames were removed from the distributions.

Raw results: `src/fe/world-profile-v5-prod-east-before-5.json`, `src/fe/world-profile-v5-prod-east-after-5.json`, `src/fe/world-profile-v5-prod-east-final-5.json`, and `src/fe/world-profile-v5-south-diagnostic.json`. The third file documents the reverted experiment. This work did not edit the backend or database and did not commit or push.
