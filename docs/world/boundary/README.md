# Maple County visual boundary

[Street and corner inspection](overview.png) · [Morning at the airport approach](Airport-street.jpg) · [Same view after dark](time3.jpg)

The original street graph covers 95.2 × 64.66 m. Its two horizontal roads and three vertical roads have ten outgoing directions. The two vertical perimeter streets originally ended at the median. Extensions fill the missing half streets and join a ring road outside the playable bounds. Central barriers, hedge beds and guard rails mark the existing collision limits. The outer lanes are scenery, with no AI, portals or additional physics bodies.

## Rebuild

From the repository root, run Blender in a new process with `blender -b --factory-startup --python-exit-code 1 -P assets/blender/city/county.py`. It creates County.blend, ten Blender camera studies and public/assets/3d/environment under src/fe. The JPG views are captured in the browser with the running shader, lighting and fog. The Blender studies use the Workbench background.

The generator reads the aligned grid. Its houses and scenery are placed for the existing two-by-two blocks. To activate a district, replace its closed approach in the extension generator, extend playable collision and routing and connect a destination. The connection records store the edge origin, unit direction and length. They do not unlock travel on their own.

## Verification

Run `npm test`, `npm run build`, `npm run browser`, `node tests/living.js` and `node tests/boundary.js` from src/fe. The boundary harness injects a camera only into a test Vite session. It captures ten approaches, four corners, four side views and three more times of day. At each approach it moves the camera outside the limits and waits for recovery. The unit tests compare the street graph and limits to the generated records. The benchmark measures five seconds on one street and does not characterize all hardware or transitions.

