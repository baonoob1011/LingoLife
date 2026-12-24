# Taxi station rendering repair

Owner approved a narrowly scoped exterior flicker repair in chat. The taxi stand remains a Wave 3 location. This record covers the visual repair only. No shop gameplay SRS is delivered by this change.

## Scope contract

Target is taxi-stand, Xanh SM Taxi Station. The repair applies only to shadow reception on its exterior asset. A dedicated taxi shop SRS and corresponding FR/AC IDs are pending. Shared shop rules and other shop functionality are outside this repair.

Files are src/fe/src/engine/taxiBrand.ts and src/fe/src/engine/CityScene.tsx. The exterior continues to cast shadows. Its facade stops receiving the moving directional shadow map to avoid self-shadow flicker on thin panels.

## Verification status

Code review confirms that the override matches the taxi station exterior asset only. Build, lint, formatting and frontend suite are recorded in src/fe/station-*.log. Visual approach and retreat verification remains pending. Shadows cast onto the station by nearby objects are intentionally omitted as a tradeoff.

## Changelog

Rendering change implemented. Taxi gameplay FR/AC remains Pending because a dedicated SRS has not been defined.

Geometry follow-up repairs coplanar side-wall/corner-pier and roof/wall surfaces in build_xanhsm_station.py. Wall faces are recessed 20 mm, the wall starts behind the pier, and the roof is inset. Regenerated exterior GLB and editable Blender scene. Captured six facade approaches and three side approaches under docs/world/windows/station-*.png. Side views confirm the diagonal overlap artifacts are removed. Automated verification is in station2-*.log.

Cache follow-up adds a SHA-256 content suffix to the station exterior URL. Blender exports update the preview manifest automatically. This prevents an already-open GLTFLoader cache from reusing the earlier coplanar model after hot reload. Scope stays on taxi exterior rendering.
