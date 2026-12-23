# CGV Cinemas Brand & Open Movie Poster Attribution

## 1. CGV Brand Identity Assets

- **Official Reference Website**: https://www.cgv.vn/
- **Trademark Owner**: CJ CGV Co., Ltd. (registered trademarks: CGV, CGV Cinemas, Cultureplex).
- **Vector Logo Sources (Wikimedia Commons — Public Domain SVG)**:
  - `assets/brands/cgv/logo/cgv.svg`
    - Source: https://commons.wikimedia.org/wiki/File:CGV_logo.svg
    - Direct URL: https://upload.wikimedia.org/wikipedia/commons/a/a3/CGV_logo.svg
    - Official brand hex colors preserved verbatim: `#EE2E24` (CGV Red) and `#F26F21` (CGV Orange accent).
  - `assets/brands/cgv/logo/cgv-cinemas.svg`
    - Source: https://commons.wikimedia.org/wiki/File:CGV_Cinemas.svg
    - Direct URL: https://upload.wikimedia.org/wikipedia/commons/6/6c/CGV_Cinemas.svg
- **Usage & Trademark Notice**:
  - The vector files are ineligible for copyright (simple geometric shapes / textlogo in public domain on Wikimedia Commons), **however CJ CGV trademarks remain protected by trademark law** for commercial/public redistribution.
  - All brand paths and display names are centralized in `assets/brands/cgv/brand.config.json` and `src/fe/src/engine/cinema/cinemaBrand.ts` so the brand can be reconfigured or replaced without code changes.
  - No external images are hotlinked at runtime; all runtime textures are compiled locally under `src/fe/public/assets/brands/cgv/`.

## 2. Movie Poster Assets (Synchronized with Cinema Catalog)

All exterior movie posters correspond 1:1 to the open movies in `src/fe/src/engine/cinema/layout.ts` and are licensed under Creative Commons Attribution:

1. **Sprite Fright (2021)** — *Now Showing · 16:00 · Standard*
   - File: `assets/brands/cgv/posters/sprite-fright.jpg`
   - Source: https://commons.wikimedia.org/wiki/File:Sprite_Fright-movie_poster.jpg
   - Author: Blender Studio
   - License: **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/)
2. **Sintel (2010)** — *Now Showing · 18:30 · Premium*
   - File: `assets/brands/cgv/posters/sintel.jpg`
   - Source: https://commons.wikimedia.org/wiki/File:Sintel_poster.jpg
   - Author: Blender Foundation
   - License: **CC BY 3.0** (https://creativecommons.org/licenses/by/3.0/)
3. **Tears of Steel (2012)** — *Coming Soon / Grand Screening · 21:00 · Grand*
   - File: `assets/brands/cgv/posters/tears-of-steel.png`
   - Source: https://commons.wikimedia.org/wiki/File:Tos-poster.png
   - Author: Blender Foundation
   - License: **CC BY 3.0** (https://creativecommons.org/licenses/by/3.0/)

## 3. Rebuilding CGV Exterior Assets

To regenerate all runtime textures from the SVG masters and rebuild the Blender exterior GLB:

```powershell
node scripts/brand/render-cgv-textures.mjs
"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --python assets/blender/scripts/build_cgv_exterior.py
```
