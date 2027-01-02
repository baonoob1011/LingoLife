# Frontend and 3D engine rules

Read the root `AGENTS.md` first. Use React, strict TypeScript, Vite, Tailwind CSS v4, `shadcn/ui`, and the existing feature-based architecture.

Leave one blank line between consecutive class or interface members and between top-level functions and types. Keep related annotations and documentation attached to their declaration. Preserve Prettier conventions for JSX, object literals, and imports.

## Core architecture & state

- **Zero Frontend Mock Data (Backend-First Rule — mandatory)**: Never put mock, fake, stub, or static fallback domain data inside `src/fe/src/**` (no hardcoded shop menus, items, prices, sizes, greetings, quick-reply starters, NPC replies, vocabulary lists, or order histories). All domain and shop data MUST be fetched from Backend APIs via `src/infrastructure` + feature services + TanStack Query. When an API fails or returns no data, render a clean loading, empty, or retryable error state instead of falling back to hardcoded mock data. Keep test fixtures strictly inside `src/fe/tests/**` and never import them into `src/fe/src/**`.
- **Backend-Only Business & Gameplay Logic (mandatory)**: Never implement authoritative business rules, state transitions, pricing/quote calculations, XP/scoring, NPC dialogue routing, or authoritative multiplayer/traffic/deadlock decisions in `src/fe/src/**`. Implement all domain and simulation logic in `src/be` and keep the Frontend limited to rendering, 3D interpolation, input capture, and calling Backend REST/WebSocket APIs.
- Keep shop UI components (staff conversation, menu/order panel, vocabulary card) generic and data-driven so every shop reuses the same components purely from Backend payloads.
- Keep pages and components focused on presentation. Put server state in TanStack Query, local UI state in React, and client game, dialogue, settings, and non-sensitive auth state in Zustand.
- Only `src/infrastructure` may call Axios. Use typed, validated feature services. Coordinate API changes with the backend. Keep secrets and tokens out of persistent browser storage.
- Import other features strictly through their public `index.ts`. Shared code (`src/components/ui`, `src/hooks`, `src/lib`) and `src/engine` must not depend on feature internals or pages. Avoid circular dependencies.

## Feature folder structure

Organize every non-trivial feature under `src/features/<feature>/` using consistent subdirectories instead of leaving views, hooks, and configs flat at the feature root:

```text
src/features/<feature>/
├── assets/         # Optimized static images (WebP/AVIF) owned by this feature
├── config/         # Static metadata, navigation specs, lookup maps, constants
├── components/     # Reusable UI building blocks shared within this feature
├── hooks/          # Custom hooks, TanStack Query hooks, keyboard/state hooks
├── views/          # Flat multi-view flows (e.g. auth views)
├── modules/<area>/ # Domain tabs/pages for multi-module portals (e.g. admin)
├── utils/          # Pure formatting and domain helper functions
├── <feature>Service.ts
├── <feature>Store.ts
├── types.ts
├── <feature>.css   # Feature-scoped motion/layout rules only
└── index.ts        # Deliberate public barrel export
```

- Place truly cross-feature hooks in `src/hooks/` (e.g. `src/hooks/usePortalTheme.ts`), shared utilities in `src/lib/`, and `shadcn/ui` primitives in `src/components/ui/`. Remove unused UI primitives rather than leaving dead files in `src/components/ui/`.

## Naming conventions

- **React components, views, modals, sheets, cards**: `PascalCase.tsx` with clear role suffixes (`LoginView.tsx`, `RoleEditorDialog.tsx`, `BuildingInspectorSheet.tsx`, `CityBlueprintCard.tsx`).
- **Hooks**: `use`-prefixed `camelCase.ts` (`usePortalTheme.ts`, `useAdminQueries.ts`, `useAdminShortcuts.ts`).
- **Services, stores, configs, utils, types**: `camelCase.ts` (`authService.ts`, `districtMeta.ts`, `showcaseData.ts`, `formatters.ts`, `types.ts`).
- **Static assets**: `kebab-case.webp` / `.avif` (`lifelingo-city-diorama.webp`).
- Use English identifiers everywhere. Avoid `any`, dead code, debug logs, inline magic values, and unnecessary `useEffect` calls.

## File size & component splitting (Single Responsibility)

- Keep React component and view files focused and readable — target **≤ 300 lines** (at most ~400 lines for complex tables or shells). Never accumulate 600–1,000+ line God-files.
- Split a file whenever it combines distinct responsibilities:
  - Extract dialogs/modals (`*Dialog.tsx`), side sheets (`*Sheet.tsx`), charts/maps (`*Card.tsx`), and multi-step views (`views/*View.tsx`).
  - Extract non-UI keyboard listeners, persistence, and query wiring into `hooks/use*.ts`.
  - Extract static arrays, landmark metadata, swatch maps, and copy catalogs into `config/*.ts` rather than hardcoding them inside JSX.

## Portal UI, Design System & 3D engine isolation

- Use centralized Light/Dark semantic tokens in `src/styles/shadcn.css`, `cn` from `@/lib/utils`, and the shared `usePortalTheme` hook (`src/hooks/usePortalTheme.ts`) across Auth and Admin portals — never duplicate `localStorage` theme logic across features.
- Non-3D portals (`src/features/auth`, `src/features/admin`) must **never** import `three`, `@react-three/fiber`, or `src/engine/*`. Lazy-load heavy modules with `React.lazy`, use optimized static WebP/AVIF imagery on login/admin surfaces, and keep the automated isolation guard in `tests/admin-portal.mjs` passing.
- Cover loading, error, and empty states, keyboard navigation, visible focus states, `prefers-reduced-motion`, and responsive layouts (375px to desktop).

## 3D engine rules

- Keep scene configuration separate from rendering. Separate input, physics, camera, animation, and interactions.
- Use refs for per-frame updates, lazy-load assets, reuse cached models, and dispose owned GPU resources.

## Verification

- Run formatting (`prettier`), linting (`npm run lint`), TypeScript checks & production build (`npm run build`), unit/architecture tests (`node --test`), and browser checks when changing user flows. Never disable checks to hide errors.
