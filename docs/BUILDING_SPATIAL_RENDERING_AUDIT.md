# Building spatial rendering audit

## Source and current behavior

- `src/be/src/main/resources/db/buildings.json` contains 35 buildings, 4 zones and 35 primary entrances. The frontend loads the catalog once at world entry and validates its transforms against the collision map before rendering. Height and exterior asset IDs remain null where the source provides no authoritative values.
- `CityScene` renders exterior models at the catalog validated coordinates. `Batch` and `ShopWindow` register the actual transformed Three.js objects with the existing `VisibilityRegistry`. `Box3.setFromObject` supplies world bounds from geometry, including rotation and scale, so a null catalog height needs no guessed height. `WorldSpatialIndex.insert` registers every intersected grid cell.
- `WorldCullingController` runs one outdoor culling pass after camera movement. The existing pass queries the grid around the player, checks squared point to bounds distance with hysteresis, then checks the camera frustum. Minimap capture restores visibility. Collision, portals and NPC simulation use separate paths. Interiors mount through the existing portal flow.
- Exterior buildings are already separated by asset for spatial registration. The 35 city footprints do not repeat an exterior asset across lots, so splitting those batches further would not increase culling granularity.

## Controlled trial

I tried caching the grid candidate set until the query rectangle crossed a cell boundary, while continuing frustum and distance evaluation on camera movement. Both runs used production preview, headless Chrome on Intel Iris Xe D3D11, 1280 × 720, DPR and render scale 1, Medium quality, the same local mocked auth/WebSocket, and six idle sample segments. The requested Market coordinate `(4.46, -6.76)` was rejected by the game's walkable checkpoint check because it lies inside the Market building. Both runs therefore used the verified fallback spawn `(-4.356, -3.65)` near Market. These are single-run observations, not a confidence interval.

| Metric | Original | Candidate cache |
| --- | ---: | ---: |
| Mean FPS | 60.03 | 60.04 |
| P95 frame time | 19.8 ms | 20.1 ms |
| P99 frame time | 22.3 ms | 22.6 ms |
| Max frame time | 24.8 ms | 26.1 ms |
| Typical draw calls | ~330 | ~330 |
| Typical triangles | ~221k | ~221k |
| Frames over 50 ms | 0 | 0 |

The trial did not produce a measurable benefit and was reverted. No runtime rendering or gameplay code change is retained from this task. The full frame samples are in `building-spatial-before.json` and `building-spatial-after.json`; the latter records the reverted trial rather than the final code.

## Park Gate observation on final code

After rebuilding the final code, one stationary Park Gate run used checkpoint `(23.8, 28.6)`, yaw `-π/2` and the same viewport, quality and renderer. It measured 22.20 FPS, P95 68.6 ms, P99 99.0 ms, max 119.7 ms, 103 frames over 50 ms, and approximately 1,406–1,417 draw calls with ~1.03 million triangles once the park had mounted. The first counter sample had 491 calls during mount. Raw frames are in `building-spatial-park.json`. This measures a visible park scene; building distance culling cannot remove it while retaining the park view.

## Verification and limits

- The existing spatial tests and the full 105 FE tests passed. ESLint, Prettier check, TypeScript and production build passed. `git diff` confirms the candidate cache was reverted.
- Browser E/cafe dialogue smoke was already failing at the Barista reply step before this task; no new browser smoke success is claimed.
- GPU timing, memory trend, 360° rotation, multiple-cell route, shop entry/exit and multiplayer were not measured in this task. This report does not claim a new FPS improvement or 60 FPS at Park Gate.
