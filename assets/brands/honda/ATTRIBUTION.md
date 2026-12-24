# Honda HEAD Brand Asset Attribution & Usage Notice

- **Official Website**: https://www.honda.com.vn/
- **Trademark Owner**: Honda Motor Co., Ltd. / Honda Vietnam Co., Ltd. (registered trademarks: **HONDA**, Honda Wing emblem, **HEAD**, Vision, Air Blade, SH, SH Mode, Wave Alpha, Future, Winner X, Lead, Vario).
- **Original Vector Logo Sources**:
  1. **Honda Wing Logo (`honda-wing.svg`)**:
     - Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Honda_Logo.svg
     - Direct SVG URL: https://upload.wikimedia.org/wikipedia/commons/7/7b/Honda_Logo.svg
     - Copyright Status: Public domain (`PD-textlogo`).
  2. **Honda Wordmark (`honda-wordmark.svg`)**:
     - Wikimedia Commons: https://commons.wikimedia.org/wiki/File:Honda_logo.svg
     - Direct SVG URL: https://upload.wikimedia.org/wikipedia/commons/7/76/Honda_logo.svg
     - Copyright Status: Public domain (`PD-textlogo`).
- **Trademark Notice**: Although the SVG files are in the public domain for copyright purposes, the Honda name, Wing emblem, and HEAD branding remain protected trademarks of Honda Motor Co., Ltd. Production/commercial redistribution requires brand/trademark authorization.
- **Local Storage**: Unmodified official SVGs are stored under `assets/brands/honda/logo/` and `src/fe/public/assets/brands/honda/logo/` (zero runtime hotlinking, zero procedural/AI logo recreation).
- **Regeneration Pipeline**:
  ```bash
  node scripts/brand/render-honda-textures.mjs
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python assets/blender/scripts/build_honda_head_exterior.py
  ```
