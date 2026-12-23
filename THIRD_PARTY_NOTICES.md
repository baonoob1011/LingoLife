# Living town credits

The frontend reuses [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) (0.180.0, [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE)), including GLTFLoader and SkeletonUtils, and [React Three Fiber](https://github.com/pmndrs/react-three-fiber) (9.8.2, MIT). See the npm distribution for copyright and license texts. No new runtime packages were added. The resident mesh, skeleton and procedural poses were authored for LifeLingo. The existing Maple taxi and town kits remain in use.

## Juniper Coffee photorealistic PBR assets (CC0)

The photorealistic Juniper Coffee interior (`src/fe/public/assets/cafe-real/`) uses [CC0 1.0 Public Domain](https://polyhaven.com/license) assets from [Poly Haven](https://polyhaven.com):

- **HDRI**: `comfy_cafe` (1K `.hdr`)
- **PBR Textures (Diffuse / Normal / Roughness, optimized to 512px)**: `laminate_floor_02`, `american_walnut_veneer`, `marble_01`, `painted_plaster_wall`, `brick_wall_001`
- **3D Models (self-contained `.glb`)**: `wooden_table_02`, `GreenChair_01`, `sofa_02`, `mid_century_lounge_chair`, `ArmChair_01`, `coffee_table_round_01`, `modern_ceiling_lamp_01`, `croissant`, `strawberry_chocolate_cake`, `tea_set_01`, `ceramic_vase_01`, `potted_plant_04`, `metal_jug`

## Evaluation only

[Recast Navigation JS](https://github.com/isaac-mason/recast-navigation-js) provides WASM navigation and crowds. [Yuka](https://github.com/Mugen87/yuka) provides game AI and steering. Both were reviewed as alternatives. The existing equal-length road links and explicitly marked crossings support graph search without another runtime or navigation bake. No code, models or animations were imported from these candidates. No third-party character redistribution rights are required for resident.glb.

