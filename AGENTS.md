# LingoLife engineering rules

## Current scope & Mandatory SRS Gate

Active implementation focuses on **Wave 1 MVP shops** tracked in `docs/shops/README.md` (active baseline: `cafe` Juniper Coffee v2.8, `fast-food`, `cinema`; Wave 1 SRS targets `#01`–`#12`). Do not expand to Wave 2+ locations unless explicitly authorized.

Read this file and the applicable `src/fe/AGENTS.md` or `src/be/AGENTS.md` before editing. Keep one Git repository with independently buildable applications under `src/fe` and `src/be`.

Before modifying any shop, NPC, catalog/menu, learning scenario, or 3D interior:
1. **Read the SRS first**: Read `docs/LINGOLIFE_SHOPS_SRS.md`, `docs/shops/README.md`, and the target shop's SRS (`docs/shops/XX-*.md` or `docs/COFFEE_SHOP_SRS.md`).
2. **Follow the 5-stage delivery pipeline** defined in `.agents/skills/shop-delivery-pipeline/SKILL.md`:
   - **Planner**: Lock `In-Scope` (`FR`/`BR`/`AC`), `Out-of-Scope`, and target files before writing code.
   - **Developer**: Implement strictly within the locked scope using existing conventions.
   - **Reviewer**: Audit `git diff` independently (prefer a separate read-only review subagent) for SRS compliance, scope violations, and architecture rules.
   - **Tester**: Run actual format, lint, test, and build quality gates for all affected apps.
   - **Handoff Log**: Report `AC` verification status, checks run, and update SRS status/changelog when milestones change.
3. **SRS-first change control & no silent scope creep**:
   - **Progress tracking (mandatory)**: Even for partial work (e.g., UI/menu only, 3D only, NPC only), record which `FR`/`AC` items are `Done` vs `Pending` in the shop SRS `Changelog` and update `docs/shops/README.md`.
   - **Minor shop extensions (SRS-first)**: To expand details inside your assigned shop's MVP boundary (e.g., adding menu items, vocabulary, dialogue lines, or supporting `AC`), update that shop's SRS **first** (bump minor version `v1.x`, update `FR`/`AC`/`Catalog`, log the reason in `Changelog`), then implement and verify against the updated SRS. Never edit SRS requirements merely to match mismatched or buggy code.
   - **Hard-locked scope (BA/owner approval required)**: Never build items listed under SRS `Out of Scope`, never alter shared platform rules in `docs/LINGOLIFE_SHOPS_SRS.md`, never expand to Wave 2+ locations, and never modify other shops or core systems (`auth`, `minimap`, `movement`, `cafe`, `fast-food`, `cinema`) outside the assigned task. If an SRS requirement is unclear or conflicting, stop and ask the BA/owner.

## Architecture
- Place Admin-only backend code in `com.lingolife.backend.admin`, including admin controllers, request/response DTOs, mappers, service interfaces and implementations, and admin configuration. Domain entities, repositories, and reusable business services remain in their owning feature modules. Admin services may use the owning module's repository for admin operations. Domain modules must not depend on `admin`. Enforce Admin class placement with an architecture test.
- Keep user identity, roles, permissions, player profiles, and player checkpoints in separate feature modules under the backend root (`user`, `role`, `permission`, `profile`, `checkpoint`). Each module owns its entities and repositories; place new files in the owning module rather than a shared `auth.entity` or `auth.repository` package. The `auth` module owns Cognito authentication and security flow and may use deliberate public contracts from these modules. Do not duplicate entities across modules.
- Model `User`–`Role` and `Role`–`Permission` as lazy JPA `@ManyToMany` relationships through `user_roles` and `role_permissions`. For relationship-only join tables, do not create join entity, composite ID, or repository classes. Query role and permission codes through these relationships. Introduce a join entity only after its own persisted metadata or lifecycle is explicitly approved.
- REST controllers returning the standard ApiResponse envelope must extend common.controller.BaseController and use its ok(data), created(data) or message(text) helpers. Preserve HTTP status codes, headers and JSON contracts when refactoring. Keep shared response construction in BaseController and ApiResponse.
- Keep HTTP request contracts in feature.dto.request and HTTP response contracts in feature.dto.response. The entity package contains only JPA entities. Put business models in feature.domain, and keep credentials out of response DTOs. Update imports and architecture checks whenever moving contracts.
- Every JPA `@Entity` must extend `common.entity.BaseEntity` and inherit its `Long id`, `createdAt`, and `updatedAt`. Do not declare a second `@Id`, duplicate audit fields, or a composite `@IdClass`/`@EmbeddedId` on a new entity. Relationship-only join tables are mapped with JPA associations, not entity classes. Foreign keys must use `Long`. UUID values are allowed only for non-key business identifiers and tokens. Migrate existing incompatible keys with an explicit data-preserving SQL migration and update API contracts and consumers together. The backend architecture test must reject any entity that does not extend `BaseEntity`.
- Every backend business service must expose a focused interface in its feature's service package, implemented by a corresponding XxxServiceImpl in service/impl. Inject the interface into controllers and other consumers. Follow src/be/AGENTS.md for implementation conventions.
- Keep features cohesive and expose only deliberate public APIs. Prevent cycles and cross-feature access to internals.
- Backend follows Controller → Service → Repository → Database. Controllers handle HTTP, services own business rules and transactions, repositories handle persistence. Never write manual entity-to-DTO mapping methods (`toXxxResponse`, `toDto`) inside services or controllers: always define a dedicated MapStruct `@Mapper(componentModel = "spring")` interface in the feature's `mapper` package and inject it via `@RequiredArgsConstructor`.
- Frontend separates presentation, feature logic, infrastructure and the 3D engine. UI uses feature services and hooks. Engine code has no dependency on pages or business UI.

## Controller Layer Rules

1. Controllers must remain thin.
2. Controllers must not implement business logic.
3. Controllers must not access Repository or EntityManager directly.
4. Controllers must not contain SQL or JPQL queries.
5. Controllers must not implement authentication or authorization business rules.
6. Controllers must delegate all business operations to Service interfaces.
7. Controllers must not manage database transactions.
8. Controllers must not contain complex data transformations.
9. Controllers are responsible for HTTP request/response mapping only.
10. Reusable HTTP infrastructure logic must be extracted into appropriate components when it becomes complex.
11. Controllers must not bypass Service layers.
12. Never repeat `@AuthenticationPrincipal Jwt jwt` across controller endpoints or manually forward `Jwt`/`cognitoSub` from controllers to services. Always resolve the current user inside services via the shared `CurrentUserService` (`com.lingolife.backend.user.service.CurrentUserService`, backed by `SecurityContextHelper`).
13. **Permission-first controller authorization (mandatory)**: Whenever adding a new `@RestController` or protected endpoint (outside explicitly public authentication endpoints in `CognitoAuthController`), you MUST: (a) define its permission constant in `com.lingolife.backend.permission.constant.PermissionCodes`, (b) seed the permission in `com.lingolife.backend.permission.config.PermissionBootstrapRunner` (keeping permission ownership isolated in the `permission` module per SOLID), (c) grant the permission to the appropriate seeded system role (`PLAYER` or `ADMIN`) in `com.lingolife.backend.role.config.RbacBootstrapRunner`, and (d) annotate the controller class or every handler method with `@PreAuthorize("hasAuthority('" + PermissionCodes.<CODE> + "')")`. Always authorize controllers by permission (`hasAuthority`), never by hardcoded `hasRole(...)` or unprotected endpoints. Enforced automatically by `ControllerPermissionArchitectureTest`.
14. **Controller routing & `/api` context-path (mandatory)**: Backend sets `server.servlet.context-path: /api` globally in `application.yml`. Never prefix controller `@RequestMapping` or handler `@GetMapping`/`@PostMapping`/`@PutMapping`/`@PatchMapping`/`@DeleteMapping` paths with `/api`. Whenever multiple handler methods in a `@RestController` share a common leading path prefix (e.g., `/worlds/{worldId}/scenes`), lift that shared prefix to a class-level `@RequestMapping(...)` instead of repeating it on every method. Enforced automatically by `ControllerMappingArchitectureTest`.
15. All new or modified controllers must follow these rules.

## AI Agent Enforcement

Every AI coding agent working in this repository must read and follow this root `AGENTS.md` and the applicable module `AGENTS.md` before modifying code. Agents must respect the existing three-tier architecture, keep business logic out of controllers, preserve architectural boundaries, avoid duplicate classes or responsibilities, and report existing architectural violations instead of silently introducing or expanding them.

## Engineering
- Separate consecutive class and interface members with one blank line, including fields, constructors, and methods. Keep annotations and documentation directly attached to their declaration. Separate top-level functions and types with one blank line as well. Preserve formatter conventions for imports, enum constants, object literals, and JSX.
- JPA entities and mapped superclasses use Lombok for ordinary accessors and constructors. Do not write handwritten plain constructors on JPA entities or Spring components: use `@RequiredArgsConstructor` for Spring beans/services/controllers/components, and `@Builder` + `@NoArgsConstructor(access = AccessLevel.PROTECTED)` + `@AllArgsConstructor(access = AccessLevel.PRIVATE)` (with `@Builder.Default` on initialized fields) for JPA entities. Do not use `@Data` on JPA entities.
- **Keep JPA entities pure (no business logic in entities)**: Never write business logic, domain validation, static factory methods, or `@PrePersist`/`@PreUpdate` callbacks inside `@Entity` classes. Keep entities strictly as persistence models with Lombok annotations and move all business rules, validation, and object construction into the owning feature's `service` or `helper` layer.
- Put Lombok `@Getter` and `@Setter` on the entity class declaration only (`BaseEntity` uses `@Getter` only to keep `id`, `createdAt`, `updatedAt`, and `version` immutable). **Never place `@Setter` (including `@Setter(AccessLevel.NONE)`) on individual entity fields.** Do not declare Hibernate `@Check` on entity/table classes; define database CHECK constraints in the idempotent backend `schema-extras.sql`.
- Use explicit imports at the top of Java files and short type names in declarations, annotations and method bodies. Do not inline fully qualified class names. Only use qualification to resolve an actual simple-name collision. Never use wildcard imports.
- Backend uses Lombok for ordinary getters/setters and constructor injection. Follow the entity-specific safeguards in src/be/AGENTS.md.
- Follow SOLID, DRY, KISS and YAGNI. Use clear English names, small focused functions and existing patterns. Avoid unused code, wildcard imports and needless abstractions.
- **No hardcoding (Strict DB-Driven Rule — mandatory)**: Never hardcode URLs, ports, credentials, secrets, API keys, environment-specific values, magic numbers/strings, or shop-specific business rules/data (menu items, prices, sizes, Wi-Fi passwords, opening hours, store names, NPC fallback replies, knowledge topic keys, vocabulary, dialogue lines, or scenario scripts) inside backend services, controllers, or frontend logic/UI components. All services (e.g., NPC dialogue, store catalog, world vehicles) MUST be generic and data-driven so they work across all shops without code changes: load runtime config from environment variables / configuration files (`application.yml`, `.env`, `import.meta.env`), persist domain/shop/NPC/vehicle data in PostgreSQL tables (seeded idempotently on first boot via dedicated bootstrap/seed files), and extract reusable constants or enums.
- **Zero Frontend Mock Data & Backend-Only Source of Truth (mandatory)**: Never create or ship mock, fake, stub, or static fallback domain data in `src/fe/src/**` (including menus, products, prices, variants, modifiers, greetings, quick-reply starters, NPC replies, vocabulary entries, orders, or store metadata). Every shop and gameplay UI in the frontend MUST fetch all domain data exclusively from Backend REST/WebSocket APIs and render explicit loading, empty, or retryable error states when the Backend is unavailable. Test fixtures belong strictly under `src/fe/tests/**` and must never be imported by `src/fe/src/**`.
- **Backend-Only Business, Gameplay & Simulation Logic (mandatory)**: All business rules, domain validation, state machines, calculations, scoring/XP, ordering/payment workflows, NPC dialogue routing, AI/CEFR adaptation, and authoritative multiplayer/world/traffic/deadlock logic MUST be implemented in the Backend (`src/be`). Keep the Frontend (`src/fe`) strictly as a thin presentation, input-capture, interpolation, and 3D rendering layer — never place authoritative business or gameplay logic on the client.
- **Reusable Cross-Shop Database Design (mandatory)**: Design every PostgreSQL table, JPA entity, and seed contract to be generic and reusable across all shops and buildings (keyed by reusable domain identifiers such as `store_id`, `building_id`, `scene_id`, `npc_id`, `role_id`, `object_definition_id`, `category`, and BCP 47 `locale`). Never create shop-specific tables or schemas (e.g., `cafe_menu_items`, `bakery_orders`, `pharmacy_dialogues`) or shop-specific service branches. Onboarding any new shop must work purely by inserting/seeding rows into the shared tables (`stores`, `shop_catalogs`, `shop_catalog_items`, `catalog_item_variants`, `npcs`, `npc_knowledge`, `object_vocabularies`, etc.) without schema changes or duplicated backend/frontend code.
- Keep secrets out of source, logs and browser bundles. Validate inputs on the server, enforce resource permissions and use environment configuration.
- Schema is code-first: define tables with JPA entities and let Hibernate (`ddl-auto: update`) apply them; do not add Flyway migrations. New single-PK JPA entities must extend `BaseEntity` (`Long` PK) from `com.lingolife.backend.common.entity` for shared `id`, `created_at`, and `updated_at`. Keep the idempotent `db/schema-extras.sql` for what JPA cannot express. Preserve constraints, indexes and timestamps. Review query counts and transaction scope.
- Test successful, failure and boundary cases. Run format, lint, architecture, unit and integration checks for affected applications. Run both suites for shared changes.
- Never disable quality gates to hide failures. Report changes, checks and remaining issues.

## Adding a feature
1. Identify the feature boundary and public contract, including permissions and validation.
2. Implement the smallest vertical slice using existing conventions and JPA entity changes where needed.
3. Add tests and architecture checks as appropriate. Update relevant documentation and runtime configuration guidance.
4. Run the affected quality gates and report the results.

## Persistence model boundary

Entity classes are persistence-only data models. Business logic, business validation, state transitions, normalization, calculations, authorization, and workflow orchestration MUST NOT be implemented inside Entity classes. Implement business behavior in the owning Service or a dedicated component. This applies to developers and AI agents in every backend module. Simple accessors, defensive collection copies, mapping metadata, and approved proxy-safe identity semantics remain permitted. Keep architecture checks passing and add regression tests when moving behavior.

- Place Lombok `@Getter` and `@Setter` at class level only; never put `@Setter` (including `@Setter(AccessLevel.NONE)`) on individual entity fields. Do not write handwritten getters/setters that duplicate Lombok-generated accessors.
