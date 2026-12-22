# Living town

The original footprint, lots and backend contracts are unchanged. The asset snapshot is in assets/backups/pre-living. Run assets/blender/city/resident.py via runpy.run_path in Blender 5.2 to rebuild resident.glb. The character uses vertex colors with overlapping projected UVs. Re-unwrap before texture baking.

## Controls and verification

Move with WASD and rotate with the arrow keys. Use E near a resident, choose a question and leave with Escape or Bye. Taxi pickup takes priority at an eligible curb. F3 toggles white graph edges, red/green lanes, blue sidewalks, amber routes and pink dynamic bounds. M and Stats show telemetry. Use npm test, npm run build, npm run browser and node tests/living.js from src/fe. The extended node tests/city.js trip needs the backend on port 8196.

The 40 Hz simulation uses directed equal-cost lane search, quadratic corner samples, a shared signal clock and local proximity checks. Outer half-width roads are one-way. The Maple taxi keeps its dedicated pickup controller. Route 2 serves the gym district bus stop and Public Park. A commuter changes visibility while riding. The delivery van has timed curb stops. Pedestrian schedules cycle through destinations independently of the sky preset.

## Limits

The first-person controller still uses planar clearance and ground height. No full rigid-body gravity, camera sweep or general intersection reservation system is included. Local steering can queue or overlap under heavy contention. The five-minute regression checks movement every 100 seconds and boarding and exit, not every possible user obstruction. The crowd uses one eight-bone character with palette and size variants, procedural poses and a shared English question menu. NPC pairs do not conduct independent conversations. Bus boarding has no interior passenger animation. Several vehicle bodies share the existing taxi shell. The debug view shows navigation edges and dynamic footprints rather than a full collision editor. Runtime culling and shared assets are used. No new mesh compression or AO pass was added.

See living-benchmark.json for a five-second Chrome sample at the starting position. Heap is reported by performance.memory in bytes and excludes GPU allocations. Draw calls are sampled from the renderer. The frame average uses requestAnimationFrame over the full interval.
