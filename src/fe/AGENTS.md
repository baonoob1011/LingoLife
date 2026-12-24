# Frontend and 3D engine rules

Read the root AGENTS.md first. Use React, strict TypeScript, Vite and the existing feature structure.

- Keep pages and components focused on presentation. Put server state in TanStack Query, local UI state in React and client game, dialogue, settings and non-sensitive auth state in Zustand.
- Only infrastructure may call Axios. Use typed, validated feature services. Coordinate API changes with the backend. Keep secrets and tokens out of persistent browser storage.
- Import other features through their public index. Shared code and the engine must not depend on feature internals or pages. Avoid circular dependencies.
- Keep scene configuration separate from rendering. Separate input, physics, camera, animation and interactions. Use refs for per-frame updates, lazy-load assets, reuse cached models and dispose owned GPU resources.
- Use English names, PascalCase components and use-prefixed hooks. Avoid any, dead code, debug logs, hardcoding, magic values and unnecessary effects: load endpoints/config from `import.meta.env`, and keep shop catalogs, vocab, NPC profiles, dialogues, scenarios and scene layouts in dedicated data/config modules rather than inline in components.
- Cover loading, errors, empty states, keyboard access and responsive layouts. Test game logic, components and important flows.
- Run lint, formatting, type checks, architecture checks, tests and production build. Run browser tests when changing user flows. Never disable checks to hide errors.
