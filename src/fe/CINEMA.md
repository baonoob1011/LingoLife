# Maple Cinema

Enter the existing Cinema on Leisure & Transit with E. Walk with WASD and turn with the arrow keys. The straight carpet leads to Cinema 02. Cinema 01 is to its left and 03 to its right. At a counter, kiosk or staff member press E. Press Escape to close a panel.

A first ticket through the existing cinema counter costs $9 in game currency and earns 10 XP. The counter treats repeat visits as already paid. A ticket includes a popcorn and cola combo. Select a show and an available seat. Its back plate turns green. The booking is a single-player guide. Exploring without a ticket and changing seats are allowed. Showtimes are descriptive and playback is on demand.

Walk into the space immediately in front of a chair, then press E. Arrow keys look around while seated. E releases the seat. To return to the lobby use the door behind row H or either emergency exit by the screen. The street exit is opposite the auditorium doors.

P opens playback controls. Use an embeddable YouTube link or ID, or choose an authorized local MP4/WebM. Entering each auditorium starts its English-language film and requests English captions if available. If a browser blocks sound, playback retries muted. Click Enable sound to listen. If playback is still blocked use P and Play. Availability and subtitle tracks depend on the provider. Local playback depends on the browser's codecs. Leaving the room releases the player. Video choices and seat assignments are session-only. Remote settings do not modify other users' sessions.

## Verification

Run the taxi API on port 8196 for wallet operations. Run npm test for the offline suite. Run node tests/cinema.js with Chrome, internet access and port 4256 available for a live YouTube check. This opens a fresh browser context, uses test-only camera positioning to reach checkpoints, makes a virtual purchase and writes screenshots to cinema-review. It checks that video time advances across two seats and the iframe is removed when leaving. The test uses a real provider and can fail if embedding or connectivity changes.

The Blender generator cinema.py exports Velvet, Kiosk and Popper GLBs under public/assets/3d using a temporary scene. It expects the installed blender-asset-qa scripts. The runtime builds room geometry and seat instances from the cinema layout.
