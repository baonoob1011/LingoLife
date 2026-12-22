# Maple Street

Start the [taxi API](../be/README.md) for trips. From `src/fe`, run `npm ci` and `npm run dev`. For a production preview, run `npm run build` and `npx vite preview --host 127.0.0.1 --port 4196`. The map and walking controls work without the API. Both Vite servers proxy /api/taxi to 127.0.0.1:8196.

## Take a ride

Walk with WASD, turn with left/right and change the time using the sky preset button. From spawn walk toward Juniper Coffee and stop when Hail taxi appears. Press E, or click Mic and say “Taxi, please”. Wait at the curb. Approach the right rear door and press E when Get in appears. Drag inside the canvas to look around. Set the CEFR level and VI translation in the chat panel. Type or click Mic once per turn. Browser speech recognition may use a remote service. Use text if permission or recognition is unavailable.

Try “Take me to the supermarket”, “Yes”, “Actually, the library instead”, “Yes”, “How long will it take?”, “Could you stop here?”, “How much do I owe?” and “Card, thank you”. Payment is simulated and starts automatic exit. The review is saved in PostgreSQL. Open a single tab per guest. Starting another ride after reload closes the interrupted session.

## Tests

Run `npm run lint`, `npm run format`, `npm test`, `npm run build`, `npm run browser` and `npm run ride`. Chrome is needed for both browser tests. The latter requires the API, PostgreSQL and a warm Ollama model. It captures the pickup, cabin and receipt under dist and verifies saved XP and the wallet.

## Scope

The traffic simulation uses a bounded six-vehicle pool and a one-way loop around the two halves of Maple Street, with turns at the ends. Entrance markers generate curb nodes on this street. Additional streets require new road connections. The old parked vehicle chunk and footprints are excluded at runtime. Vehicles share the Maple Motors rig and use procedural wheel, door and steering motion. At distance the cabin detail is culled. Vehicle silhouettes are variants of one chassis. Camera boarding is first-person. No full-body avatar, automatic voice wake word, lip sync or city-wide navigation is provided. The manifest is imported at build time. Rebuild after regenerating assets.
