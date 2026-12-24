# GrabBike visual and traffic checks

Scope covers the scooter, rider attachments and two-way separation between scooters and moving traffic. No shop SRS applies. Existing booking, fares, passenger state transitions and multiplayer messages stay unchanged.

## Visuals

The previous export had 7,634 triangles, no skin, separate cylinders at the elbows and a loose spare helmet. Runtime moved the driver separately from the grips. Blender now builds continuous sleeve and trouser sections with blended joint weights, separate driver and passenger skeletons, rotating wheels, a fork and named attachment points. The current GLB contains 20,016 triangles including the optional passenger. Rebuild with Blender in background mode using assets/blender/grabbike_model.py, which resets its own scene. The embedded logo comes from the repository's grab-logo-white.png. No new third-party model or logo was imported. Independent verification of logo rights remains outstanding.

Reference search results used for proportions and clothing were [Honda Vision](https://motorbikevietnam.com/motorbike-rentals) and [GrabBike](https://markettimes.vn/nguoi-dung-grab-da-co-the-dat-xe-thanh-toan-ho-nguoi-than-bang-tai-khoan-gia-dinh-62001.html). The design is original. Materials use vertex colors and a UV logo. UVs on plain materials are stacked and unsuitable for a unique surface bake. Blender game QA returned no errors after correcting cap UVs, fender and zipper placement. Source meshes retain polygon caps, triangulated on GLB export.

The before and after JPGs show the app with the QA camera. Close-ups use posed states, including a passenger proxy and steering. Hands were within 0.001 m of both grip anchors in the stop, turn and passenger samples. The local rider uses first-person view and the proxy is hidden on that camera. Driver mount and dismount clips, full passenger leg swing and a 20-client load test are outstanding. Animation has three update rates, detail visibility and distance culling, with no dedicated decimated meshes.

## Performance sample

Chrome, 900 by 600, 100 animation frames, street view. These are whole-scene samples with changing traffic and varying machine load. The original GrabBike simulation was paused for the before image. The final run included moving GrabBikes. These results do not establish a performance gain.

| Run | FPS | ms/frame | Draw calls | Scene triangles |
|---|---:|---:|---:|---:|
| Before | 32.25 | 31.01 | 513 | 194602 |
| After | 34.32 | 29.14 | 389 | 210078 |

## Traffic

Both patrol spawns originally overlapped vehicles, a van and an SUV. The old driver checks ignored bikes, and forward-only scooter sensing could miss turning traffic. Patrols now choose free positions on directed lanes and share taxi corner paths. Both directions test proposed oriented footprints before committing translation or rotation.

The GS25 ride test checks separation twice per 25 ms tick for 90 simulated seconds. A separate 120-second idle simulation showed both patrols and three taxis still moving between samples. Chrome observed zero bike versus fleet overlaps over 646 sampled frames. These tests cover client simulation and do not guarantee every possible traffic arrangement.

## Implementation files

- assets/blender/grabbike_model.py and GrabBike.blend
- src/fe/public/assets/3d/vehicles/grabbike.glb
- src/fe/src/engine/GrabBikes.tsx, grabBikeRig.ts, grabBike.ts, bikeCollision.ts, Vehicles.tsx, lanes.ts and traffic.ts
- src/fe/tests/grabbike.mjs

