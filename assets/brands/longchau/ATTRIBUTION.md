# FPT Long Châu Brand Asset Attribution & Usage Notice

- **Official Brand Website**: https://nhathuoclongchau.com.vn/
- **Trademark Owner**: FPT Digital Retail Joint Stock Company (FPT Retail) — registered trademarks: **FPT**, **FPT Retail**, **Nhà thuốc Long Châu**, **FPT Long Châu**.
- **Logo Vector Source**:
  - **Wikimedia Commons Page**: https://commons.wikimedia.org/wiki/File:Logo_FPT_Retail_Nh%C3%A0_thu%E1%BB%91c_Long_Ch%C3%A2u.svg
  - **Direct Original SVG URL**: https://upload.wikimedia.org/wikipedia/commons/5/50/Logo_FPT_Retail_Nh%C3%A0_thu%E1%BB%91c_Long_Ch%C3%A2u.svg
  - **Original Credit**: https://nhathuoclongchau.com.vn/
  - **Copyright Status**: Public domain (`PD-textlogo` — consists solely of simple geometric shapes and typefaces below the threshold of originality).
  - **Trademark Notice**: Although the SVG file is in the public domain for copyright purposes, the FPT Long Châu name and logo remain protected trademarks of FPT Retail. Use in production/commercial distribution requires appropriate brand/trademark authorization.
- **Local Asset Storage**:
  - Original unmodified SVG stored locally at `assets/brands/longchau/logo/longchau.svg` and `src/fe/public/assets/brands/longchau/logo/longchau.svg`.
  - High-resolution transparent PNG rasterized directly from the original SVG at `assets/brands/longchau/logo/longchau-1024.png` (no manual recreation or AI generation).
  - No external URLs are hotlinked at runtime.
- **Regeneration Pipeline**:
  ```bash
  node scripts/brand/render-longchau-textures.mjs
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_longchau_exterior.py
  ```
