# Main Street

This revision supersedes the layout in COMPACT_TOWN.md. The playable area spans 96 by 96 metres. Four blocks share six junctions. There are 35 addresses in eight rows. Four-bay rows use an 8.8 m pitch and five-bay rows use 7.2 m. Adjacent wall faces are 40 cm apart. Cornices and window trim project into this gap.

## Source and review

The six GLBs in public/assets/3d/buildings and their matching interiors are the originals from the repository. Their glTF materials remain unchanged. The renderer applies an individual horizontal bay transform of 0.84 to these six pairs. Height and depth stay constant. The pre-edit catalog and assets are under assets/backups/pre-mainstreet.

Run assets/blender/city/study.py for the Juniper reference and row_review.py for the four-bay pilot. Main-Street.blend contains the integrated scene. Rebuild with main_street.py from Blender 5.2 using runpy.run_path with the absolute script path. It reads the backup, layout.py and storefront.py. The previous generate.py targets the older layout. Runtime signage, glass and sliding doors are in CityScene and Entrances. The Blender checks.json report covers the 29 new shop meshes separately. Empty lists indicate no errors.

## Verification

Run npm test from src/fe for topology, row spacing, entrance clearance, traffic and pedestrian simulation. Run node tests/rows.js for eight eye-level Chrome views. The test changes only the initial camera and streaming position in a temporary dev server. Images are named by block center and street side. Run npm run build, npm run browser, node tests/living.js and node tests/city.js for the production checks. The last test needs the existing local backend.

Retail interiors reuse four furniture arrangements with per-store counters, product props, hosts and prices. The six legacy locations keep the existing vocabulary interactions. The 29 service desks use the existing purchase flow. The browser walkthrough exercises Juniper and Bakery. The remaining doors have automated clearance coverage. Rear service doors are decorative. The original six buildings retain their original rear and side geometry. No external building kits or material downloads were incorporated.
