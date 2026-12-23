# LifeLingo world implementation

Track each address in [the inventory](BUILDING_INVENTORY.md). A working portal alone does not qualify a location for completion.

| Phase | Delivered | Remaining |
| --- | --- | --- |
| Foundation | Footprint registry, separate Blender scenes, GLB loader with two-room cache, transition lock, retry, return pose, planar collision, flat-floor jumping and gravity | Nested rooms, lifts, stairs, vertical capsule physics, safe return when street actors move |
| Existing addresses | First furnishing pass for 35 addresses, one animated host per room, threshold prompts | Review each room at walking height. Replace generic architectural shell and counters where inappropriate. Give outdoor addresses real outdoor activities. |
| Daily services | Fifteen two-turn practice scripts and 29 existing server counters | Product selection, stock, basket, receipts, apartment activities, jobs, additional specialists |
| Districts | Existing footprint preserved | Add missing addresses from the 112-type catalog only after service validation. Prioritize offices, hospitals and transportation. |
| Living world | Existing traffic, walkers, virtual wallet and taxi | Customer paths, schedules, weather, opening routines and persistent quests |
| English | Browser voice controls and typed input | Contextual dialogue, CEFR adaptation, ten scenarios per service, notebook and summaries. No transcript-only pronunciation scoring. |
| QA | Static registry checks and browser flows | Full equipment collision review, voice device checks, visual acceptance, hardware benchmark |

## Reproduction

Run Blender in a separate process with `blender -b --factory-startup --python-exit-code 1 -P assets/blender/city/services.py`. The batch resets its own scene and writes Services.blend, room GLBs, the manifest and previews. Do not run the reset inside a working artist session. Aligned.blend is the unchanged exterior source.

From src/fe run `npm run lint`, `npm run format`, `npm test`, `npm run build`, `npm run browser`, `node tests/portals.js`, `node tests/living.js` and `node tests/city.js`. The last flow requires the local API on port 8196. The portal sweep positions a test camera at each threshold and interaction zone. It checks real E key transitions, including a failed load. The coffee test walks with WASD and completes two turns. Tests do not verify every possible path around furniture.


## Acceptance notes

- [Juniper Coffee in Chrome](docs/world/rooms/CoffeeCheck.png) shows the room and runtime host. The two-turn order accepts a latte and a takeaway request. Nine additional selectable lessons exercise service problems with rule-based intent matching.
- [Bakery purchase](docs/world/rooms/BakeryCheck.png) records an end-to-end taxi ride, payment and croissant order. An earlier run stalled with 35 m left. The retest passed after updating taxi direction checks and pedestrian waiting behavior. Further traffic stress testing is needed.
- A five-second street sample on Intel Iris Xe at 960 × 600 returned 59.9 animation frames per second. This does not cover interior load spikes or guarantee 60 FPS. Vite flags a JS bundle above 500 kB. The room assets total roughly 54 MB on disk and are requested individually.
- Speech recognition depends on browser services and can transmit audio to the browser provider. Microphone capture and real voice quality were not tested. Only use simulated funds.
- Current room hosts move within a small area. Exterior simulation pauses while indoors. Weather, work shifts, persistent conversational memory, most object actions and unrestricted AI are pending.
