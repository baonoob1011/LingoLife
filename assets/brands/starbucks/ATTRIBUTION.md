# Starbucks Brand Asset Attribution & Licensing Notice

- **Official Brand Portal**: https://creative.starbucks.com/
- **Trademark Owner**: Starbucks Corporation (registered trademarks: STARBUCKS, STARBUCKS COFFEE, and the Siren logo).
- **License Status**: **Not licensed for public/commercial redistribution.** Downloading official brand assets does **not** grant trademark usage permission.
- **Current Asset State**:
  - Because authorized official Starbucks Siren SVG/PNG files are not bundled in this repository and trademark authorization has not been obtained, `logo/siren.svg` and `logo/siren-1024.png` currently use the clean configurable fallback emblem (`logo/fallback-emblem.svg`) rather than an inaccurate procedural/AI approximation of the Siren.
  - To activate authorized official assets in a licensed environment, replace:
    - `assets/brands/starbucks/logo/siren.svg` (and `src/fe/public/assets/brands/starbucks/logo/siren.svg`)
    - `assets/brands/starbucks/logo/wordmark.svg`
  - Then run:
    ```bash
    node scripts/brand/render-brand-textures.mjs
    "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_starbucks_exterior.py
    ```
  - Both the Blender exterior GLB (`cafe.glb`) and the Three.js interior (`CafeInterior.tsx` / `cafeDecor.ts`) automatically pick up the single shared logo texture with zero code changes.
