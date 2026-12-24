# VinFast VF 3 Brand Asset Attribution & Reference Notice

- **Official Vehicle Specification Reference**: https://vinfastauto.com/vn_vi/oto-vf-3
  - Length: 3,190 mm | Width: 1,679 mm | Height: 1,622 mm | Wheelbase: 2,075 mm | Ground Clearance: 191 mm
- **Trademark Owner**: VinFast Auto Ltd. (registered trademarks: VinFast, VF 3, and the VinFast V emblem).
- **Official Vector Emblem Source**:
  - `assets/brands/vinfast-vf3/logo/vinfast-v.svg`
  - Wikimedia Commons: https://commons.wikimedia.org/wiki/File:VinFast_logo_(simple_variant).svg
  - Direct SVG URL: https://upload.wikimedia.org/wikipedia/commons/4/43/VinFast_logo_%28simple_variant%29.svg
  - Status: Public domain (`PD-textlogo`); VinFast trademark rights noted for commercial redistribution.
- **Configurability**:
  - All 7 official VF 3 color variants (`yellow`, `white`, `red`, `blue`, `green`, `pink`, `gray`) share a single GLB model (`src/fe/public/assets/3d/vehicles/vinfast-vf3.glb`) and are configured centrally in `assets/brands/vinfast-vf3/brand.config.json` and `src/fe/src/engine/vf3Brand.ts`.
- **Rebuild Pipeline**:
  ```powershell
  node scripts/brand/render-vf3-textures.mjs
  "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --python assets/blender/scripts/build_vinfast_vf3.py
  ```
