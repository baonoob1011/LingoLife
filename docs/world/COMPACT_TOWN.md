# LifeLingo Town

The playable map uses eight 48 m blocks on a 192 × 96 m footprint. The prior 528 × 432 m map and generator are archived in assets/backups/city-537. Maple Street retains its original scale and six locations. The new catalog adds 29 locations with English prompts, vocabulary, a staff marker and a reachable service counter. Main facades use the existing modular kit with revised side windows, service doors and rear details.

Run assets/blender/city/generate.py through Blender 5.2 to regenerate the catalog and GLB kit. Open the LifeLingo Town scene in Town-03-Complete.blend. Run the frontend from src/fe using npm run dev. Start the existing backend and restart it after catalog changes so the taxi destination registry reloads. Press M to find places and E at a curb to hail a taxi. Services use the existing guest wallet and visit history.

New sites share four lobby kits. Public Park, Bus Stop and Taxi Stand use the same walk-in service pattern as shops. Eight vehicle instances share the existing fleet rig. Background traffic runs on Maple Street and one northern block while active taxi trips can use the town graph. This release does not include a scheduled bus route, separate gravity simulation or equivalent unique interior props for every service.

