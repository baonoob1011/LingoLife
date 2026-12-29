# Street display repair

Owner scope covers the existing pet-shop window display and auto-repair exterior. Neither location has a dedicated Wave 1 SRS. The checks below track the visual request only. Gameplay, NPCs and the playable rooms are unchanged.

## Change log

- TGDD window FR and visual AC done. Rebuilt the secondary GLB from empty in Blender using build_tgdd_window.py. The immutable facade already supplies the phone and laptop tables, tablets, security stands and posters. The separate display adds the aisle, checkout, wall sign, shelves, watches and accessories. The sign uses the existing interior-main-wall texture derived from the exterior logo. No new lights or frame callbacks. One node, two material batches, 3,516 triangles, 337,876 bytes.
- TGDD entry AC done for the exterior prompt. The playable redesign is pending by owner instruction.
- Honda exterior AC done for removing the generic name and hours overlays, daylight, night and entry/exit. The existing 12,270-triangle exterior includes Air Blade, SH, Winner X and Vision variants. Remaining model variants, detailed mechanical fidelity and licensing verification are pending. See assets/brands/honda/ATTRIBUTION.md for the source record.
- Honda HEAD and 30Shine exterior corner-flicker repair: updated both Blender source generators and exported GLBs. The parapet is inset 12 mm and roof slab 6 mm at side edges; corner piers are offset outward and shortened by 6 mm, with their hidden bottom caps removed. Structural QA at 5 mm tolerance reports no z-fighting on both wall/roof assemblies. Blender solid and wire review sheets were rendered. Browser/game verification remains pending: `verify-honda-head.js` timed out waiting for the streamed Honda GLB before reaching the scene, so no in-game visual pass is claimed.
- PNJ–Vinmec boundary flicker repair: PNJ side and rear shell edges now have a 6 mm clearance, the side walls meet the front piers at their edge, the roof stops 6 mm short of the rear outer face, and the navy parapet overlaps the roof vertically to remove the 2 mm coplanar pair. Structural Blender QA at 5 mm tolerance reports no z-fighting or detached parts; solid and wire review sheets were rendered. The optimized GLB retains the resized sign/poster images, and its collider bounds were synchronized. In-game/browser verification is still pending.
- Vinmec roofline flicker repair: source QA before material batching found 17 coplanar pairs around the side/rear walls, parapets, upper wall and roof crown. The wall and parapet edges now meet at shared edges, the roof slab is inset into the shell, and upper wall backing is split between the window piers. Structural Blender QA at 5 mm tolerance reports no z-fighting or detached parts; solid and wire review sheets were rendered. The optimized export is cache-versioned as `vinmec-exterior-optimized-v2.glb`, its collider bounds test passes, and in-game/browser verification remains pending.
- The test camera now moves the player to trigger streaming before taking measurements. Before images substitute the pre-change GLB from Git revision 6573096, retaining current location metadata. The Honda baseline therefore still shows the current name. TGDD also uses the old window renderer for its baseline. To repeat after committing, use the original revision in the test fixtures.
- FPT Shop, PNJ and Vinmec storefront integration is partial: branded exteriors, map names/categories, entry prompts and matching GrabBike aliases are connected to their existing building IDs. Existing rooms remain in place. Shop-specific SRS, full interiors, NPC learning scenarios, catalog data and brand licensing review are pending; these locations remain Wave 2/3 backlog.

## Chrome evidence

See [TGDD before](tgdd-before/08-main-entrance.png), [after](tgdd-after/08-main-entrance.png), [left](tgdd-after/06-smartphone-window-display.png), [right](tgdd-after/07-laptop-window-display.png), [side](tgdd-after/03-left-perspective.png), [night](tgdd-after/11-nighttime-entrance.png), [Honda before](honda-before/01-front-day.png) and [after](honda-after/01-front-day.png).

Single daytime samples at 1280 × 760 measure the full scene. Heap values vary with garbage collection. These are not sustained benchmarks.

| View | FPS | ms/frame | Draw calls | Triangles | JS heap MiB |
|---|---:|---:|---:|---:|---:|
| TGDD before | 60.77 | 16.45 | 156 | 150900 | 150.45 |
| TGDD after | 59.41 | 16.83 | 157 | 150547 | 166.56 |
| Honda before | 60.25 | 16.60 | 140 | 120629 | 138.84 |
| Honda after | 59.46 | 16.82 | 162 | 130967 | 135.17 |

From src/fe run node tests/verify-tgdd-exterior.js and node tests/verify-honda-head.js separately. Set BASELINE=1 for the former or PHASE=before for the latter. Set OUT_DIR to keep the results separate.

- FPT storefront cache repair: the preview manifest now uses a content-versioned FPT GLB URL so cached legacy Gift Shop geometry cannot replace the branded exterior. Entry and gameplay remain on the existing gift-shop ID.
