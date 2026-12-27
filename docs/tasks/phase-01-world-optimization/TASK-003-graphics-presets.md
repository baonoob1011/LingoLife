# TASK-003 — Graphics Presets Configuration

## Task Metadata
- **Task ID**: TASK-003
- **Task Title**: Unified Graphics Quality Presets (Low / Medium / High / Ultra)
- **Phase**: Stage 2 — Spatial Foundation
- **Priority**: P0
- **Status**: TODO
- **Estimated Complexity**: S
- **Dependencies**: TASK-001
- **Blocking Conditions**: Required by `TASK-007` and `TASK-017`.

## Objective
Replace scattered hardcoded quality arrays (`range = [54, 80, 111, 149]` in `WorldApp.tsx`, `qualityDpr = [0.8, 1, 1.25, 1.5]` in `CityScene.tsx`, hardcoded `shadow-mapSize={[1024, 1024]}`) with a single strongly-typed, configurable `GraphicsPresets` module defining `Low`, `Medium` (default), `High`, and `Ultra`.

## Current State
- `src/fe/src/WorldApp.tsx` L143: `const range = [54, 80, 111, 149][quality];`
- `src/fe/src/WorldApp.tsx` L220: `shadow-mapSize={[1024, 1024]}` hardcoded.
- `src/fe/src/engine/CityScene.tsx` L193: `export const qualityDpr = [0.8, 1, 1.25, 1.5];`
- `src/fe/src/features/settings/SettingsModal.tsx` L11–52: `DeviceGraphicsSettings` persists numeric `quality: 0..3` in `localStorage`.

## Technical Background
- **Algorithm**: Pure static lookup table mapping `GraphicsQualityId` (`"low" | "medium" | "high" | "ultra"`) and legacy numeric index (`0 | 1 | 2 | 3`) to an immutable `GraphicsPreset` object.
- **Complexity**: O(1) time, O(1) space.
- **Trade-offs**: Retaining numeric index adapter (`0..3`) avoids breaking existing `localStorage` data and `WorldMap.tsx` props while migrating cleanly.
- **Failure cases**: Invalid/corrupted `localStorage` quality index must safely clamp/fallback to `"medium"`.

## Scope
- Define `GraphicsQualityId`, `GraphicsPreset` interface, and `GRAPHICS_PRESETS` config:
  - **Low**: `renderDistance: 45`, `preloadDistance: 65`, `shadowDistance: 10`, `shadowMapSize: 512`, `maxDpr: 1.0`, `hysteresisMargin: 5`
  - **Medium** (default): `renderDistance: 65`, `preloadDistance: 85`, `shadowDistance: 25`, `shadowMapSize: 1024`, `maxDpr: 1.25`, `hysteresisMargin: 6`
  - **High**: `renderDistance: 90`, `preloadDistance: 115`, `shadowDistance: 35`, `shadowMapSize: 2048`, `maxDpr: 1.5`, `hysteresisMargin: 8`
  - **Ultra**: `renderDistance: 130`, `preloadDistance: 160`, `shadowDistance: 50`, `shadowMapSize: 2048`, `maxDpr: 2.0`, `hysteresisMargin: 10`
- Provide pure helper functions: `getGraphicsPreset(idOrIndex)`, `qualityIndexToId(index)`, `qualityIdToIndex(id)`.
- Document that `preloadDistance` is a candidate/margin budget and does **not** imply asset streaming.

## Out of Scope
- Wiring presets into `WorldApp.tsx`, `SettingsModal.tsx`, or `WorldMap.tsx` (handled in `TASK-011`, `TASK-013`, `TASK-017`).
- Dynamic auto-quality switching.

## Dependencies
- `TASK-001` (`DONE`).

## Files to Inspect
- `src/fe/src/WorldApp.tsx`
- `src/fe/src/engine/CityScene.tsx`
- `src/fe/src/features/settings/SettingsModal.tsx`
- `src/fe/src/features/map/WorldMap.tsx`

## Expected Files to Create
- `src/fe/src/engine/spatial/graphicsPresets.ts`
- `src/fe/tests/graphics-presets.mjs`

## Expected Files to Modify
- None (pure additive module in this task).

## Implementation Plan
1. Create `src/fe/src/engine/spatial/graphicsPresets.ts` with `GraphicsQualityId`, `GraphicsPreset`, `DEFAULT_GRAPHICS_QUALITY = "medium"`, and `GRAPHICS_PRESETS` (`Object.freeze`).
2. Add validation/fallback helpers for numeric indices (`0..3`) and string IDs (`low|medium|high|ultra`).
3. Ensure invariants: `preloadDistance > renderDistance`, `shadowDistance <= renderDistance`, `maxDpr > 0`, `shadowMapSize` is power of two.
4. Add unit tests in `src/fe/tests/graphics-presets.mjs`.

## Input and Output Contracts
- **Input**: `GraphicsQualityId | number | undefined`.
- **Output**: Readonly `GraphicsPreset` object.
- **Error Handling**: Unknown or out-of-range inputs return `GRAPHICS_PRESETS.medium` without throwing.

## Performance Requirements
- Zero runtime allocations on lookup; O(1) constant time.

## Edge Cases
- `NaN`, `-1`, `99`, `null`, or unknown strings passed from stale `localStorage` fallback to `medium`.

## Acceptance Criteria
- [ ] All 4 presets match exact target values (`Low`, `Medium`, `High`, `Ultra`), with `Medium` as default.
- [ ] Presets are immutable (`Readonly` / `Object.freeze`).
- [ ] Unit tests verify preset invariants and invalid-input fallbacks.
- [ ] `npm run build`, `npm run lint`, `npm run format`, and unit tests pass.

## Testing Plan
- Unit tests (`node --test tests/graphics-presets.mjs`): verify all 4 preset values, default fallback on invalid input, and numeric/string bidirectional conversion.

## Risks and Mitigations
- **Risk**: `shadowMapSize: 2048` on High/Ultra may exceed low-end WebGL `MAX_TEXTURE_SIZE`. **Mitigation**: Consumers (`TASK-013`) clamp `shadowMapSize` to `gl.capabilities.maxTextureSize`.

## Rollback Strategy
- Delete `src/fe/src/engine/spatial/graphicsPresets.ts` and `src/fe/tests/graphics-presets.mjs`.

## Definition of Done
- Module created, unit tests passing, build/lint/format green, `TASK_TRACKER.md` updated.

## Implementation Log
Not started.

## Review Results
Pending.
