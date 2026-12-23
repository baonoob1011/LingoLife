# Street displays

[All addresses](overview.png) · [Juniper after dark](cafe-night.jpg) · [Maple Market from the sidewalk](market-side.jpg) · [Clothing display](clothing-store-side.jpg)

## Required for new locations

1. Register a footprint, entrance and service room. Author the real equipment in `assets/blender/city/services.py`. This layout supplies the palette, counter, furnishings and fixtures for both levels of detail.
2. Review the existing shell and add its street merchandise in `previews.py`. Keep a clear view through the entrance. Use an original shell directly if its merchandise is appropriate. Otherwise derive the new facade without altering the source file. Verify the display fits inside the measured footprint.
3. Run `blender -b --factory-startup --python-exit-code 1 -P assets/blender/city/previews.py` in a separate process. The batch replaces its own Blender state, writes Windows.blend, a manifest and self-contained GLBs. Rebuild the service rooms separately when their layout changes.
4. Require one preview mesh, fewer than 15,000 triangles, vertex colors and a distinct full room asset. The registry rejects missing pairs. Run `npm test`, `node tests/windows.js` and `node tests/portals.js` from src/fe. Review each screenshot, both sidewalk directions, glass, walls, signage and counter alignment. Add a side and evening view for unusual glazing.

## Rendering

Nearby displays use a single mesh per shop with simplified shapes, vertex lighting, corner darkening and contact patches. The engine reuses cached assets and batches the stationary staff, glass, frames, door hardware and open signs. The glass highlight is stylized. There are no reflection probes or per-window shadow maps. A tinted backing replaces distant details. The real room is requested only on entry. Exterior collision stays active at the threshold.

Current businesses use the existing 24-hour schedule. The residence has no commercial sign. The simulated time control adjusts the lighting. Changing hours in future requires a corresponding clock, availability check and closed sign.

