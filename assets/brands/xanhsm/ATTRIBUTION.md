# Xanh SM & VinFast Brand Asset Attribution & Usage Notice

- **Official Brand Websites**:
  - Xanh SM (GSM): https://www.xanhsm.com/
  - VinFast: https://vinfastauto.com/
- **Trademark Owners**:
  - Green and Smart Mobility Joint Stock Company (GSM) — registered trademark **Xanh SM**.
  - VinFast Auto Ltd. — registered trademarks **VinFast**, **VF e34**, and the VinFast **V** emblem.
- **Original Vector Logo Sources**:
  1. **Xanh SM Logo (`xanhsm.svg`)**:
     - Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Xanh_SM_logo.svg
     - Direct SVG URL: https://upload.wikimedia.org/wikipedia/commons/2/22/Xanh_SM_logo.svg
     - Original Credit: https://www.xanhsm.com/
     - Copyright Status: Public domain (`PD-textlogo`).
  2. **VinFast V Logo (`vinfast-v.svg`)**:
     - Wikimedia Commons: https://commons.wikimedia.org/wiki/File:VinFast_logo_(simple_variant).svg
     - Direct SVG URL: https://upload.wikimedia.org/wikipedia/commons/4/43/VinFast_logo_%28simple_variant%29.svg
     - Copyright Status: Public domain (`PD-textlogo`).
- **Trademark Notice**: Although both SVG files are in the public domain for copyright purposes, the Xanh SM and VinFast names and logos remain protected trademarks of GSM and VinFast. Production/commercial distribution requires appropriate trademark authorization.
- **Local Asset Storage**:
  - Original unmodified SVGs are stored locally under `assets/brands/xanhsm/logo/` and `src/fe/public/assets/brands/xanhsm/logo/`.
  - High-resolution textures are rasterized directly from the original SVGs using `scripts/brand/render-xanhsm-textures.mjs` (zero procedural/AI logo recreation, zero runtime hotlinking).
- **Regeneration Pipeline**:
  ```bash
  node scripts/brand/render-xanhsm-textures.mjs
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_xanhsm_taxi.py
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_xanhsm_station.py
  ```
