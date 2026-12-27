# TASK-017 — Graphics Settings UI Integration

## Task Metadata
- **Task ID**: TASK-017
- **Task Title**: Unify Graphics Quality Settings UI with Presets & Live Updates
- **Phase**: Stage 5 — Settings & Monitoring
- **Priority**: P1
- **Status**: TODO
- **Estimated Complexity**: M
- **Dependencies**: TASK-003, TASK-011, TASK-013
- **Blocking Conditions**: Do NOT run concurrently with `TASK-018` on `WorldApp.tsx` / `WorldMap.tsx`.

## Objective
Unify graphics quality controls across `SettingsModal.tsx` and `WorldMap.tsx` to read from `GRAPHICS_PRESETS`, display each preset's active render distance / shadow distance / shadow map / max DPR summary, persist the selected device preset in `localStorage`, and apply changes live (refreshing `CandidateSelector`, `DistanceCuller`, `ShadowOptimizer`, `fog`, and `Canvas` DPR immediately without page reload).

## Current State
- `src/fe/src/features/settings/SettingsModal.tsx`: persists `DeviceGraphicsSettings` in `localStorage` (`lifelingo_device_graphics_v1`) with a bare `<select>` (`0: Low`, `1: Medium`, `2: High`, `3: Ultra`).
- `src/fe/src/features/map/WorldMap.tsx` (L350–361): has a second `<select aria-label="Quality">` updating the same `quality` state passed down from `WorldApp.tsx`.
- `src/fe/src/WorldApp.tsx`: passes `quality` and `setQuality`, uses `qualityDpr[quality]` from `CityScene.tsx`.

## Technical Background
- **Why needed**: Having two uncoordinated quality controls and hardcoded `qualityDpr` / `range` arrays causes drift between UI labels and actual culling/shadow behavior.
- **Complexity**: $O(1)$ on UI change; triggers one broad-phase `CandidateSelector` refresh.

## Scope
- Update `SettingsModal.tsx` to display preset details (`Render: 65m · Shadows: 25m (1024) · Max DPR: 1.25`) from `getGraphicsPreset(quality)`.
- Keep `WorldMap.tsx` quick quality `<select>` synchronized with `localStorage` persistence so changing quality in either place persists cleanly.
- Drive `Canvas` `dpr` ceiling in `WorldApp.tsx` and `Meter` in `CityScene.tsx` from `getGraphicsPreset(quality).maxDpr` (clamped by `window.devicePixelRatio`).
- Keep player audio/sensitivity/language settings persisted via backend `/api/player/settings` and device graphics settings strictly in `localStorage`.

## Out of Scope
- Saving device graphics settings to PostgreSQL (device-specific settings stay in `localStorage`).
- Adding custom per-slider overrides beyond the 4 presets.

## Dependencies
- `TASK-003` (`DONE`), `TASK-011` (`DONE`), `TASK-013` (`DONE`).

## Files to Inspect
- `src/fe/src/engine/spatial/graphicsPresets.ts`
- `src/fe/src/features/settings/SettingsModal.tsx`
- `src/fe/src/features/map/WorldMap.tsx`
- `src/fe/src/WorldApp.tsx`
- `src/fe/src/engine/CityScene.tsx`

## Expected Files to Create
- None.

## Expected Files to Modify
- `src/fe/src/features/settings/SettingsModal.tsx`
- `src/fe/src/features/map/WorldMap.tsx`
- `src/fe/src/WorldApp.tsx`
- `src/fe/src/engine/CityScene.tsx` (`Meter` reads `getGraphicsPreset(quality).maxDpr`)

## Implementation Plan
1. Update `SettingsModal.tsx` to import `GRAPHICS_PRESETS` / `getGraphicsPreset` and show a concise preset summary below the quality `<select>`.
2. Ensure `WorldApp.tsx` persists `quality` changes from both `WorldMap.tsx` and `SettingsModal.tsx` into `localStorage`.
3. Replace `qualityDpr` in `WorldApp.tsx` and `CityScene.tsx` (`Meter`) with `getGraphicsPreset(quality).maxDpr`.
4. Verify live switching `Low → Medium → High → Ultra → Low` immediately updates render distance, shadow map, DPR, and `fog` without page reload.

## Input and Output Contracts
- **Inputs**: User preset selection (`0..3` / `"low"|"medium"|"high"|"ultra"`).
- **Outputs**: Persisted `localStorage` preset + immediate live update of culling, shadows, fog, and DPR.

## Performance Requirements
- Switching quality completes in `< 5ms` with zero memory leaks (old shadow map disposed cleanly).

## Edge Cases
- Private browsing / disabled `localStorage` must fail gracefully and fall back to `"medium"`.
- Keyboard navigation (`Tab`, `ArrowUp/Down`, `Enter`, `Escape`) works in `SettingsModal`.

## Acceptance Criteria
- [ ] Both `SettingsModal` and `WorldMap` stay in sync and persist quality in `localStorage`.
- [ ] `Low`, `Medium`, `High`, `Ultra` visibly adjust render distance, shadow distance/map size, fog, and max DPR immediately.
- [ ] Default preset is `Medium` on clean `localStorage`.
- [ ] `npm run build`, `npm run lint`, `npm run format`, and existing tests pass.

## Testing Plan
- Manual browser verification: switch across all 4 presets in `SettingsModal` and `WorldMap`, reload page, confirm persistence and live culling changes.

## Risks and Mitigations
- **Risk**: High/Ultra `maxDpr = 2.0` on 4K displays could drop FPS. **Mitigation**: Existing `Meter` dynamic `renderScale` (`0.75..1.0`) remains active as a safety floor.

## Rollback Strategy
- Revert edits to `SettingsModal.tsx`, `WorldMap.tsx`, `WorldApp.tsx`, and `CityScene.tsx`.

## Definition of Done
- Unified graphics UI live, persisted, tested, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
