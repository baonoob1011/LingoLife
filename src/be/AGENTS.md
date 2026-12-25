# Backend rules

Read the root AGENTS.md first. The backend uses Java 21, Spring Boot 3, Maven and PostgreSQL in a modular monolith.

## Lombok
- Apply Lombok consistently to every JPA entity and mapped superclass. Put @Getter and @Setter on the class declaration, never on individual fields. Use class-level @Setter only when every generated setter is valid; if any field is restricted or invariant-controlled, keep it non-writable and expose deliberate domain mutators where needed. Do not add setters for identity, audit fields, relationships, optimistic version or protected state merely to reduce boilerplate. Generate protected JPA constructors with @NoArgsConstructor(access = AccessLevel.PROTECTED). Use @AllArgsConstructor or @RequiredArgsConstructor only when their generated parameter list matches the intended contract. Never retain handwritten accessors or constructors that merely duplicate an equivalent Lombok-generated member. Constructors that initialize a subset of mutable fields, preserve public signatures or compute domain defaults require an explicit implementation until callers are migrated safely.
- Keep handwritten accessors that validate, transform or enforce invariants.
- Use @RequiredArgsConstructor with final fields for constructor injection where appropriate.
- Generate protected JPA no-argument constructors with @NoArgsConstructor(access = AccessLevel.PROTECTED). Prefer @RequiredArgsConstructor for plain dependency assignment constructors. Retain explicit constructors containing validation, derived values, parameter annotations or domain-specific initialization, and preserve existing public constructor signatures.
- Avoid @Data and generated @EqualsAndHashCode on JPA entities. Preserve base entity identity and proxy-safe equality. Keep toString limited to safe scalar fields, excluding relationships, passwords, credentials and tokens.
- Preserve existing method visibility and API contracts. Do not use field-level Lombok accessor annotations to change access on selected properties; use explicit domain methods for the intended contract.
- Maven annotation processors must include Lombok, lombok-mapstruct-binding and MapStruct. Keep Lombok compile-time only.

## Service interface and implementation
- Each business service must have an XxxService interface in its feature's service package and a corresponding XxxServiceImpl in service/impl. For example, grabbike/service/GrabBikeService.java declares the interface and grabbike/service/impl/GrabBikeServiceImpl.java implements it.
- Keep interfaces focused on public use cases. Use request/response DTOs or deliberate domain contracts in signatures. Keep implementation helpers private.
- Annotate the implementation with @Service and @RequiredArgsConstructor, use private final dependencies, and mark interface method implementations with @Override. Apply transactions at the implementation service boundary.
- Controllers and other consumers inject the service interface through constructor injection. Keep implementation classes internal to the feature and avoid importing service.impl from controllers or other features.
- During conversion, preserve public contracts, validation, permissions, transaction behavior and test coverage. Update dependent imports, mocks and bean wiring together.
- Add or maintain architecture tests for service placement and consumer dependencies when implementing or refactoring services. Documentation rules alone do not count as automated enforcement.

## Backend conventions
- Use common.openapi.ApiResult for standard endpoint response documentation. Declare only applicable error descriptions and a non-default success status. Keep endpoint-specific error codes accurate and preserve inferred success schemas when customizing OpenAPI responses.

- REST controllers returning the standard ApiResponse envelope must extend BaseController from common.controller. Use ok(data), created(data) and message(text) for the corresponding success responses. Do not repeat ApiResponse.ok(...).toResponseEntity() or ApiResponse.created(...).toResponseEntity() in controller methods. Keep typed ResponseEntity<ApiResponse<T>> signatures and preserve existing status codes, headers and JSON properties. Add a focused helper to BaseController when a response pattern is genuinely shared. Keep business logic in services and error mapping in the existing exception handlers. Endpoints returning files, streams, redirects or other specialized responses retain their appropriate response types.

- HTTP payloads belong in dto.request and dto.response, with Request/Response suffixes for new contracts. Keep one public top-level contract per file. Keep validation on requests and preserve JSON property names when refactoring. The entity package contains only @Entity classes and their identifier types. Business models such as User belong in domain, never expose them as controller responses. Credential-bearing models must not be response DTOs. Internal projections and commands must have deliberate names and must not become API payloads accidentally.
- Do not group multiple HTTP contracts or mix directions in a container such as `ConversationDtos`. Every request and response must be a separate top-level type in its matching package, and internal gateway context/reply contracts must follow the same request/response split.

- Single-key entities must inherit id, createdAt and updatedAt from BaseEntity. Never redeclare @Id, @GeneratedValue, the id field or duplicate audit fields in a subclass. Use inherited getId().
- Do not declare Hibernate `@Check` / `@Checks` or `@Table(indexes = ...)` (`@Index`) annotations on JPA entity classes; keep database CHECK constraints and indexes in SQL (`db/schema-extras.sql` / companion constraints SQL) and enforce this via ArchUnit (`EntityInheritanceArchitectureTest`).

- Declare explicit imports after the package declaration and use simple type names throughout the file, including extends/implements and Lombok annotations. Write extends BaseEntity with an import, and @RequiredArgsConstructor with an import. Do not inline package-qualified names unless two required types have the same simple name. Do not use wildcard imports. Run Spotless after changing imports.

- All entity primary keys and foreign keys use Long. Single-key entities extend common.entity.BaseEntity. Existing composite-key join entities retain @IdClass with Long key components. Do not introduce UUID primary keys or use BaseUuidEntity for new entities. Preserve existing records with an explicit SQL conversion, since Hibernate update cannot convert UUID columns to bigint. Update repositories, DTOs, JWT subjects, controllers and frontend consumers together. Never add a second identifier or shadow inherited audit fields. Architecture tests must enforce the common root across all feature packages.

- Organize by feature with controller, service, repository, entity, DTO and mapper packages as needed.
- Controllers validate requests and delegate to services. Services own transactions and business decisions. Repositories contain persistence queries only.
- Expose DTOs, never entities. Use MapStruct for mapping and constructor injection for dependencies.
- Use BCrypt for passwords, signed JWTs for authentication and role checks for protected operations. Validate ownership where applicable. Never log credentials or tokens.
- Schema is code-first: JPA entities in each feature's `entity` package define tables, columns, keys and ordinary indexes, and Hibernate applies them with `ddl-auto: update`. Do not declare Hibernate `@Check` on entity/table classes; put database CHECK constraints in the idempotent `src/main/resources/db/schema-extras.sql`, alongside what JPA cannot express (functional/partial indexes, composite/cross-module FKs, reference seed data). There is no Flyway. Every new single-PK JPA entity MUST extend `BaseEntity` (`Long` IDENTITY PK + UTC `created_at`/`updated_at` + proxy-safe `equals`/`hashCode`) from `com.lingolife.backend.common.entity` — never duplicate `@Id`, `createdAt`/`updatedAt`, or create another base entity class. `update` never drops or retypes columns: renames, type changes and data fixes need an explicit, reviewed SQL step. Add appropriate constraints, indexes and timestamps. Avoid N+1 queries.
- Use English names, short methods, guard clauses and explicit imports. Use SLF4J for logging. Avoid broad exception handling, hardcoding and magic values: externalize URLs, timeouts, credentials, feature flags and business parameters to `application.yml` / environment variables, `@ConfigurationProperties`, enums, or database tables.
- Add service, controller, repository and integration tests for relevant changes. Run `mvn verify` from this directory. Spotless, Checkstyle and ArchUnit must pass.
- Do not change the stack or bypass checks. Update API and database documentation when contracts change.

## Controller layer enforcement

All backend controllers follow the root `AGENTS.md` Controller Layer Rules. Keep controllers limited to HTTP input validation, request/response mapping, headers, status codes, and delegation through feature service interfaces. Never inject repositories, EntityManager, persistence entities, or `service.impl` classes into a controller; never place SQL/JPQL, transactions, authorization decisions, token lifecycle logic, or complex transformations there. Use `BaseController` for standard `ApiResponse` endpoints and the existing exception handler for error mapping. Extract complex reusable HTTP concerns, such as cookie encoding, into a focused component. Add or update focused controller and architecture tests when changing controller boundaries.

Every AI coding agent must read this file and the root `AGENTS.md` before editing backend code. Agents must preserve the Controller → Service → Repository → Database boundary, avoid duplicate responsibilities, and report architectural violations rather than silently introducing them.
