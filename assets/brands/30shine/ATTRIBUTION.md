# 30Shine Brand Asset Attribution & Usage Notice

- **Official Website**: https://30shine.com/
- **Trademark Owner**: 30Shine Joint Stock Company (registered trademark: **30SHINE**).
- **Original Logo Source**:
  - Direct Official Logo URL: https://30shine.com/logo-new.png
  - Stored locally without modification at `assets/brands/30shine/logo/30shine-logo.png` and `src/fe/public/assets/brands/30shine/logo/30shine-logo.png`.
  - No external images are hotlinked at runtime. No logo was redrawn, approximated, or AI-generated.
- **Trademark Notice**: The 30Shine name and logo are protected trademarks of 30Shine JSC. Production or commercial redistribution requires brand/trademark authorization. All brand paths and metadata are centralized in `brand.config.json` and `src/fe/src/engine/barberBrand.ts` for easy replacement.
- **Regeneration Pipeline**:
  ```bash
  node scripts/brand/render-30shine-textures.mjs
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_30shine_exterior.py
  ```
