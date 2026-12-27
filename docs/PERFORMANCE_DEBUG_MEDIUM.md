# Frontend 3D performance check

## Setup

- Windows 10.0.26300, Intel Core i5-12500H, 16 GB RAM, Chrome 159.
- WebGL renderer reported ANGLE Intel Iris Xe on Direct3D 11. The browser used the hardware renderer, with a 1280 × 720 viewport and 960 × 540 drawing buffer.
- `src/fe/scripts/profile-world.mjs` entered Maple Street with mocked authentication and WebSocket. Each run warmed for 10 seconds, then walked forward and back for six 5-second segments. Five independent browser runs per configuration.
- Frame timing came from `requestAnimationFrame`. Long tasks came from `PerformanceObserver`. Renderer counters came from the existing Three.js meter. No GPU timer query or CPU call-stack trace was captured.

## Findings

The controlled shadow toggle at the same viewport, draw buffer and route raised median FPS. The change leaves dynamic shadows available in High and Ultra. Medium now uses the lighting and existing baked/stylized surfaces without dynamic shadow rendering.

| Metric, median of five runs | Medium with shadows | Medium without dynamic shadows |
| --- | ---: | ---: |
| FPS | 45.35 | 52.40 |
| Frame P50 | 16.7 ms* | 16.7 ms* |
| Frame P95 | 33.4 ms | 33.3 ms |
| Frame P99 | 50.0 ms | 33.7 ms |
| Frames over 50 ms | 13* | 8* |
| Long tasks | 4* | 3* |

`*` Detailed frame and task metrics were recorded in four of the five runs. The first run used the earlier script revision. FPS, P95 and P99 used all five runs. Maximum frame time varied across runs, roughly 383–450 ms before and 367–466 ms after, so a maximum-frame improvement is not established. Scene draw calls remained roughly 270–608 across the sampled route, depending on the current scene position. The change targets shadow work and does not reduce main-pass draw calls. About 94 image/model resource entries and 46 MB transferred were observed in the detailed runs.

## Iterations

1. Baseline measured with Medium shadows enabled.
2. Tested a 512 px shadow map. Median FPS was 44.87 against baseline 45.35, with P95 unchanged at 33.4 ms. Reverted.
3. Tested 3 Hz moving and 2 Hz idle shadow refresh. The first matched baseline frame timing. Reverted.
4. Disabled dynamic shadows for Medium. Five-run median FPS rose to 52.40. High and Ultra retain their previous shadow setup.
5. Investigated the turn in place, where draw calls rose to roughly 1,700–1,900. Disabling the nearby-shadow frustum exemption did not improve the turn (42.95 to 43.61 FPS in single runs, with draw calls still around 1,800). Reverted that culling change.

## Verification and limits

Frontend format, lint, 102 tests, TypeScript check and production build passed. The browser benchmark loaded the city and moved the player without page errors. A Medium screenshot was reviewed at `src/fe/world-profile-medium.png`. The UI, buildings, minimap, vehicles and street entrance remained visible.

One additional turn-in-place run reached 42.95 FPS, P95 33.5 ms and roughly 1,700–1,900 draw calls. One zigzag run reached 45.81 FPS, P95 33.4 ms and 19 frames over 50 ms. These were single runs and are not before/after proof for the retained shadow change.

The measured routes do not cover every shop, interior entry, teleport, real multiplayer, cold versus warm cache hit rates, or a long memory-leak run. GPU execution time, shader compilation time, texture upload time, React commits and call-stack CPU profiling are `NOT_MEASURED`. Heap samples from separate runs cannot establish a memory trend. The 60 FPS and 16.67 ms P95 goals remain unmet on this setup. The high draw-call count during camera turns remains unresolved.
