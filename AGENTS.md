# LingoLife engineering rules

## Current scope

Architecture and development rules only. Do not add application source, dependency manifests, migrations, Docker or CI configuration until implementation is authorized. Planned structures are documented in docs/ARCHITECTURE.md. Quality gates below apply once application code exists.

Read this file and the applicable `src/fe/AGENTS.md` or `src/be/AGENTS.md` before editing. Inspect existing code and reuse its conventions. Keep one Git repository with independently buildable applications under `src/fe` and `src/be`.

## Architecture
- Keep features cohesive and expose only deliberate public APIs. Prevent cycles and cross-feature access to internals.
- Backend follows Controller → Service → Repository → Database. Controllers handle HTTP, services own business rules and transactions, repositories handle persistence. Exchange DTOs through mappers. Use constructor injection.
- Frontend separates presentation, feature logic, infrastructure and the 3D engine. UI uses feature services and hooks. Engine code has no dependency on pages or business UI.

## Engineering
- Follow SOLID, DRY, KISS and YAGNI. Use clear English names, small focused functions and existing patterns. Avoid unused code, wildcard imports and needless abstractions.
- Keep secrets out of source, logs and browser bundles. Validate inputs on the server, enforce resource permissions and use environment configuration.
- Use Flyway migrations for schema changes. Preserve constraints, indexes and timestamps. Review query counts and transaction scope.
- Test successful, failure and boundary cases. Run format, lint, architecture, unit and integration checks for affected applications. Run both suites for shared changes.
- Never disable quality gates to hide failures. Report changes, checks and remaining issues.

## Adding a feature
1. Identify the feature boundary and public contract, including permissions and validation.
2. Implement the smallest vertical slice using existing conventions and migrations where needed.
3. Add tests and architecture checks as appropriate. Update relevant documentation and environment examples.
4. Run the affected quality gates and report the results.
