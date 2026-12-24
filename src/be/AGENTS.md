# Backend rules

Read the root AGENTS.md first. The backend uses Java 21, Spring Boot 3, Maven and PostgreSQL in a modular monolith.

## Lombok
- Use @Getter and @Setter for plain entity accessors. Keep handwritten accessors that validate, transform or enforce invariants.
- Use @RequiredArgsConstructor with final fields for constructor injection where appropriate.
- Generate protected JPA no-argument constructors with @NoArgsConstructor(access = AccessLevel.PROTECTED). Prefer @RequiredArgsConstructor for plain dependency assignment constructors. Retain explicit constructors containing validation, derived values, parameter annotations or domain-specific initialization, and preserve existing public constructor signatures.
- Avoid @Data and generated @EqualsAndHashCode on JPA entities. Preserve base entity identity and proxy-safe equality. Keep toString limited to safe scalar fields, excluding relationships, passwords, credentials and tokens.
- Preserve existing method visibility and API contracts. Prefer field-level annotations when access differs between properties.
- Maven annotation processors must include Lombok, lombok-mapstruct-binding and MapStruct. Keep Lombok compile-time only.

## Service interface and implementation
- Each business service must have an XxxService interface in its feature's service package and a corresponding XxxServiceImpl in service/impl. For example, grabbike/service/GrabBikeService.java declares the interface and grabbike/service/impl/GrabBikeServiceImpl.java implements it.
- Keep interfaces focused on public use cases. Use request/response DTOs or deliberate domain contracts in signatures. Keep implementation helpers private.
- Annotate the implementation with @Service and @RequiredArgsConstructor, use private final dependencies, and mark interface method implementations with @Override. Apply transactions at the implementation service boundary.
- Controllers and other consumers inject the service interface through constructor injection. Keep implementation classes internal to the feature and avoid importing service.impl from controllers or other features.
- During conversion, preserve public contracts, validation, permissions, transaction behavior and test coverage. Update dependent imports, mocks and bean wiring together.
- Add or maintain architecture tests for service placement and consumer dependencies when implementing or refactoring services. Documentation rules alone do not count as automated enforcement.

## Backend conventions

- Organize by feature with controller, service, repository, entity, DTO and mapper packages as needed.
- Controllers validate requests and delegate to services. Services own transactions and business decisions. Repositories contain persistence queries only.
- Expose DTOs, never entities. Use MapStruct for mapping and constructor injection for dependencies.
- Use BCrypt for passwords, signed JWTs for authentication and role checks for protected operations. Validate ownership where applicable. Never log credentials or tokens.
- Schema is code-first: JPA entities in each feature's `entity` package define tables, columns, keys, constraints and indexes, and Hibernate applies them with `ddl-auto: update`. There is no Flyway. Every new single-PK JPA entity MUST extend `BaseEntity` (`Long` IDENTITY PK + UTC `created_at`/`updated_at` + proxy-safe `equals`/`hashCode`) or `BaseUuidEntity` (`UUID` PK + UTC `created_at`/`updated_at`) from `com.lingolife.backend.common.entity` — never duplicate `@Id`, `createdAt`/`updatedAt`, or create another base entity class. Put only what JPA cannot express (functional/partial indexes, composite/cross-module FKs, reference seed data) in the idempotent `src/main/resources/db/schema-extras.sql`. `update` never drops or retypes columns: renames, type changes and data fixes need an explicit, reviewed SQL step. Add appropriate constraints, indexes and timestamps. Avoid N+1 queries.
- Use English names, short methods, guard clauses and explicit imports. Use SLF4J for logging. Avoid broad exception handling, hardcoding and magic values: externalize URLs, timeouts, credentials, feature flags and business parameters to `application.yml` / environment variables, `@ConfigurationProperties`, enums, or database tables.
- Add service, controller, repository and integration tests for relevant changes. Run `mvn verify` from this directory. Spotless, Checkstyle and ArchUnit must pass.
- Do not change the stack or bypass checks. Update API and database documentation when contracts change.
