# Living town credits

The frontend reuses [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) (0.180.0, [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE)), including GLTFLoader and SkeletonUtils, and [React Three Fiber](https://github.com/pmndrs/react-three-fiber) (9.8.2, MIT). See the npm distribution for copyright and license texts. No new runtime packages were added. The resident mesh, skeleton and procedural poses were authored for LifeLingo. The existing Maple taxi and town kits remain in use.

## Evaluation only

[Recast Navigation JS](https://github.com/isaac-mason/recast-navigation-js) provides WASM navigation and crowds. [Yuka](https://github.com/Mugen87/yuka) provides game AI and steering. Both were reviewed as alternatives. The existing equal-length road links and explicitly marked crossings support graph search without another runtime or navigation bake. No code, models or animations were imported from these candidates. No third-party character redistribution rights are required for resident.glb.

