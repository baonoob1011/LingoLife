# LifeLingo 3D — Coffee Shop Vertical Slice Roadmap (`Juniper Coffee`)

> **Guiding Principle: DEPTH BEFORE BREADTH.**
> Pause expansion of the other 34 city locations (without removing them) until **Juniper Coffee** becomes a complete, deeply interactive American coffee shop English-learning vertical slice.

---

## 1. Current Audit (As of Initial Baseline)

### Existing Functionality
- **3D Entry & Exit Portal** (`src/fe/src/engine/Portals.tsx`, `buildings.ts`, `rooms/index.json`): Smooth `E`-key transition from Maple Street into `cafe.glb` (`12m × 12m`), cached GLB loading, return pose restoration (`back`), and planar wall/furniture collision (`roomClear`).
- **Starbucks Reserve PBR Cafe Interior (`v2.5`)** (`src/fe/src/engine/CafeInterior.tsx`, `RealCafeAssets.tsx`, `cafeDecor.ts`, `CafeActors.tsx`, `Residents.tsx`): `ACESFilmicToneMapping`, cached Poly Haven CC0 `comfy_cafe_1k.hdr` IBL, 5 optimized `512×512` PBR texture sets (oak plank floor, walnut wood, marble countertop, matte plaster, exposed warm brick), 13 lightweight self-contained CC0 `.glb` 3D models (`sofa_02` lounge sanctuary + walnut coffee table, `mid_century_lounge_chair` + `coffee_table_round_01` leather lounge corner, `ArmChair_01` wingback armchairs, `wooden_table_02` & Starbucks-green `GreenChair_01`, designer pendants, croissants, centerpiece cake, centered porcelain cups/teapots, ceramic vases, potted plants, metal jugs — **6.25 MB total** with parallel preloading & zero-black-screen entry), 3D recessed fluted-glass café windows with walnut blinds, deep sills, brass lanterns/books/succulents & matching transom double doors (no flat pasted photos), circular `JUNIPER RESERVE` brass emblems, Siren-green paneling & brass foot rail, retail bean/tumbler wall, articulated hand-held cups/trays, **`Maya · Server`** table-service staff with full drink/pastry menu (`TableService.tsx`), and full Stage 3 live customer/player order loop. Full SRS tracked in `docs/COFFEE_SHOP_SRS.md`.
- **Audio & Voice** (`src/fe/src/engine/lofi.ts`, `src/fe/src/features/taxi/voice.ts`, `GreetingBanner.tsx`): Procedural chill Lo-Fi cafe synth with auto-ducking and header toggle (`🎵 Lo-Fi`), natural/neural browser TTS voice scoring with male Barista voice, and automatic time-of-day entry greeting.
- **Active Conversation Studio** (`src/fe/src/features/city/Practice.tsx`, `lessons.ts`): 3-tab learning flow (`① Hiểu quán`, `② Giao tiếp`, `③ Sổ từ`), 3 difficulty modes (`Guided`, `Assisted`, `Real Life`), 11 scenarios including a 4-step `Full Café Visit`, Idea Cards + Speak Card, Key Phrase saving (`localStorage`), naturalness XP feedback, and Lesson Recap.
- **Backend Baseline** (`src/be`): Spring Boot 3.5 + PostgreSQL 17 + JPA code-first schema (Hibernate `ddl-auto: update`), guest JWT sessions, Maple Taxi AI (`DriverAI.java` via Ollama), and basic `/api/taxi/counter` endpoint for 29 extended shops.

### Missing Functionality (Gaps to Definition of Done)
1. **Controls & Physical Actions**: No mouse drag camera look inside interiors; no sit/stand interaction on cafe chairs; no held drink cup or physical pickup/condiment/trash actions.
2. **Environmental & Passive Learning**: Missing dedicated **Condiment Station**, **Trash Bin**, **Lounge Sofa**, and natural American English signs (`ORDER HERE`, `PLEASE WAIT HERE`, `CONDIMENTS`, `RESTROOM`, `EMPLOYEES ONLY`, `OPEN`, `PUSH/PULL`). No **Object Vocabulary Learning** (look/approach + `E` for IPA, American audio, examples, related words). No **Spatial Ambient Listening** (nearby overheard English conversations attenuated by 3D distance).
3. **Dynamic NPC Behavior**: Leo stands behind the counter and faces the player, and 2 patrons sit statically; no queueing/ordering/pickup/seating customer state machine yet.
4. **Real Order Gameplay Loop**: Completing a conversation does not yet spawn the ordered drink at the `PICK UP` counter, let the player pick it up, sip it while seated, and dispose of the cup.
5. **Backend AI & Persistent Progress**: Cafe conversations currently run client-side (rule-based) rather than through a shared Spring Boot `NPC Conversation Engine` backed by real menu/wallet/XP tables and tiered vocabulary mastery (`Encountered` → `Practiced` → `Mastered`) + exit review summary.

### Architecture, Visual & Technical Notes
- **Environment Constraint (Blender MCP)**: Neither Blender (`blender.exe`) nor a Blender MCP server is installed in this host environment. Rather than blocking progress, 3D interior upgrades are built modularly in Three.js / React Three Fiber (`CafeInterior.tsx` + `cafeDecor.ts` + `cafeObjects.ts`), preserving `cafe.glb` and all 51 existing tests (`rooms.mjs`, `validation.mjs`, `living.mjs`, `map.mjs`).
- **Camera Consistency**: LingoLife uses a **First-Person** camera across the city, interiors, and taxi (no player avatar model). Keeping First-Person with smooth mouse-drag look, seated eye-height transitions, and held-cup rendering keeps the experience cohesive and makes reading signs/objects clearer.
- **Architecture Guardrail**: `tests/map.mjs` enforces that `src/fe/src/engine/*` imports only technical/engine modules. All rich vocabulary text, scenarios, and UI stay under `src/fe/src/features/city/*`, while spatial anchors and 3D props live under `src/fe/src/engine/*`.
- **Technical Risks**:
  - Browser Web Speech API voice availability varies by OS/browser; keep graceful fallback and plan Backend TTS (`Kokoro` / `Azure` / `ElevenLabs`) with caching in Stage 4.
  - WebGL draw calls and `CanvasTexture` memory: dispose every procedural texture on unmount and avoid heavy per-frame allocations.

---

## 2. Five-Stage Implementation Plan & Progress

| Stage | Scope | Status |
| :--- | :--- | :--- |
| **Stage 1 — Environment & Controls** | Mouse drag look (`YXZ` clamped pitch), sit/stand on open cafe seats, Condiment Station + Trash Bin, Lounge Sofa nook, natural American English environmental signs (`OPEN`, `PUSH/PULL`, `ORDER HERE`, `PLEASE WAIT HERE`, `CONDIMENTS`, `RESTROOM`, `EMPLOYEES ONLY`), updated colliders | **Tested** |
| **Stage 2 — Passive English Learning** | 14 interactive Object Vocabulary hotspots (gentle look/proximity English label + `E` card with IPA, US audio, word type, examples, expressions, related words, optional VI, `Encountered`/`Practiced` progress, synced Vocab Notebook) + Spatial Ambient Listening (4 nearby café micro-dialogues with 3D distance volume + optional subtitles/VI/replay) | **Tested** |
| **Stage 3 — Living NPCs & Real Order Loop** | Customer state machine (enter → queue → order → pickup → sit → sip → leave), real cafe Order state (Leo prepares drink → spawns cup on `PICK UP` counter + name callout → pick up & hold cup → grab straw/napkin at condiments → sit & sip → toss in trash) | **Tested** |
| **Stage 4 — Backend AI, Natural TTS & DB Progress** | Spring Boot 3-layer Cafe API (`Controller → Service → Repository` + JPA code-first entities + ArchUnit), shared NPC Conversation Engine grounded in real menu/prices/stock, non-interruptive end-of-chat grammar feedback, natural TTS endpoint with audio cache, PostgreSQL wallet/XP & tiered vocab mastery (`Encountered` / `Practiced` / `Mastered`) | **Not Started** |
| **Stage 5 — Exit Review, Modes & Optimization** | Exit-building Learning Summary card, explicit `Free Exploration` vs `Guided Learning` toggle, FPS/memory profiling, and full E2E regression suite (`browser.js`, `portals.js`) | **Not Started** |

---

## 3. Acceptance Criteria & Testing Checklist

- [x] Smooth entry/exit between Maple Street and Juniper Coffee with exact return pose (`tests/portals.js`, `tests/rooms.mjs`).
- [x] First-person WASD + mouse-drag look + sit/stand transitions with solid wall/furniture collision (no clipping or falling out).
- [x] American English environmental signage across all cafe zones without forced Vietnamese clutter.
- [x] 14 learnable objects show a single non-intrusive proximity/look English label and open full IPA/audio/example cards on `E`.
- [x] Spatial Ambient Listening plays realistic nearby café dialogues scaled by 3D distance with optional subtitles and VI toggle.
- [x] Real order workflow spawns physical drink at `PICK UP`, supports holding/drinking/condiments/trash.
- [x] Living customer NPCs follow queue → order → pickup → seat behaviors without deadlocks.
- [ ] Backend AI conversation uses real shop data, adapts to CEFR (`A1`–`C1`), keeps secrets server-side, and persists learning progress.
- [ ] Exit summary shows encountered/new words, expressions, feedback, and completion progress.
- [ ] Quality gates pass: `npm run format`, `npm run lint`, `npm test` (51+ tests), `npm run build`, and zero console/WebGL errors in Chrome.
