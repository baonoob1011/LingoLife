# Venetian bridge GLB pilot

This folder is a V8 offline bake experiment. The game still renders the procedural bridge in `EuropeanParkLake.tsx`; these GLBs are not loaded by production.

The baker reads the existing live `VenetianMarbleBridge` scene group, expands its instances, and exports opaque compatible meshes by the current 32 m XZ spatial cell. It does not author a replacement lake. The `manifest.json` records cells, bounds, file lengths, and source/reloaded mesh, triangle, normal, and UV counts.

To regenerate from `src/fe` in PowerShell:

```powershell
$env:PROFILE_PRODUCTION = '0'
$env:PROFILE_SCENARIO = 'idle'
$env:PROFILE_START_X = '33.7'
$env:PROFILE_START_Z = '28.6'
$env:PROFILE_START_YAW = '-1.5707963267948966'
$env:PROFILE_BAKE_BRIDGE_DIR = 'pilot-assets/v8-bridge'
$env:PROFILE_BAKE_SHOT_PREFIX = 'pilot-assets/v8-bridge/bridge'
$env:PROFILE_OUTPUT = 'world-profile-v8-bake-probe.json'
node scripts/profile-world.mjs
```

Run `node --test tests/offline-asset-pilot.mjs` to validate the exported GLB headers, sizes, mesh/triangle/normal/UV counts, and bounds. `bridge-before.png` and `bridge-after.png` are visual spot checks from one dev-server run; animated scene elements may differ between frames.

Do not copy these GLBs into the production asset path until a stable interleaved production A/B confirms frame time, load time, visual quality, and GPU memory.
