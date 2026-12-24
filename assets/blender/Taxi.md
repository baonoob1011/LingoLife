# Maple Motors

Run taxi.py from this directory through Blender 5.2 in a fresh session with no existing vehicle rig. A separate Maple Motors scene is created. The rig faces local +X with +Y on the driver's left and Z up. Runtime +Z is curbside. Wheel rotation, steering, door motion and light timing are driven in React Three Fiber. The Blender scene supplies pivots and materials, with no baked motion clips.

The GLB is 319,940 bytes, with 25 objects in the source scene and 3,352 triangles. Body dimensions including trim fit a 4.2 m by 1.98 m collision footprint. Board_RR is outside this footprint. Render materials are flat colors, so repeated planar UVs are intentional. Wheel caps are flat polygons triangulated at export. Text seams and touching faces were retained to allow independent parts. See taxi-qa.json for per-object counts and warnings.

## Files in this implementation

- assets/blender/Taxi.blend, taxi.py, taxi-qa.json, Taxi.md and ride screenshots
- src/fe/public/assets/3d/vehicles/taxi.glb
- src/fe/package.json, index.html, vite.config.js, README.md
- src/fe/src/main.tsx, style.css
- src/fe/src/engine/Walk.tsx, world.ts, Vehicles.tsx, ride.ts, sound.ts, traffic.ts
- src/fe/src/features/taxi/index.ts, service.ts, TaxiPanel.tsx, voice.ts
- src/fe/src/infrastructure/taxiApi.ts
- src/fe/tests/ride.js, traffic.mjs
- src/be/pom.xml, checkstyle.xml, .gitignore, local.ps1, README.md
- src/be/src/main/resources/application.properties, ride/entity/TaxiPlayerEntity.java
- src/be/src/main/java/life/taxi/TaxiApplication.java, TaxiController.java, TaxiService.java, RideRepository.java, GuestService.java, DriverAI.java, Registry.java, Player.java, Turn.java, Ride.java, RideMapper.java
- src/be/src/test/java/life/taxi/TaxiTest.java

The original static vehicle asset remains available for old scenes. The preview substitutes the new rig at runtime.
