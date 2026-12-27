# Three.js skill sources

The following skills were copied from https://github.com/cesartevisual/threejs-skills at commit `5cfa51613fe0182dcca3a9369eb87ea51c4918a0`.

- `threejs-performance` and its profiling worksheet
- `threejs-r3f` and its renderer reference
- `threejs-assets` and its asset references
- `threejs-shaders`
- `threejs-debugging` and its diagnostics reference

Each directory includes the upstream MIT license. The selected files contain Markdown instructions and references. The upstream `skills` tree at this commit contains no executable scripts. No global installation or application dependencies were added.

The project resolves Three.js 0.180.0, React Three Fiber 9.8.2, and React 19.3.1. Apply the Fiber 9 and Three.js r180 guidance. Examples for newer revisions require checking against the installed API before use.

The R3F performance guide is available at https://github.com/pmndrs/react-three-fiber/blob/master/docs/advanced/scaling-performance.mdx. The world runs continuous animation, so on-demand rendering requires an explicit invalidation strategy for every moving system.
