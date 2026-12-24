# CITIGYM Brand Asset Attribution & Licensing Notice

- **Official Brand Website**: https://citigym.com.vn/
- **Trademark Owner**: CITIGYM Vietnam (registered trademark: CITIGYM).
- **Official Logo Asset Downloaded**:
  - Local file: `assets/brands/citigym/logo/citigym-official.png` (and `src/fe/public/assets/brands/citigym/logo/citigym-official.png`)
  - Source URL: `https://citigym.asia/storage/uploads/logocitigym.png`
  - Resolution: `1000 × 231 px` transparent PNG (exact `4.329:1` aspect ratio preserved without stretching or manual redrawing).
- **Usage & Configurability**:
  - CITIGYM logos and trademarks belong to their respective owners and require trademark authorization for commercial/public redistribution.
  - All brand paths, colors, and display names are centralized in `assets/brands/citigym/brand.config.json` and `src/fe/src/engine/gymBrand.ts` so the brand can be replaced or reconfigured without code changes.
  - Zero external hotlinking at runtime.
- **Rebuild Pipeline**:
  ```powershell
  node scripts/brand/render-citigym-textures.mjs
  "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --python assets/blender/scripts/build_citigym_exterior.py
  ```
