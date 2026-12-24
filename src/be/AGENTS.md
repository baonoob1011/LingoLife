# Backend rules

Read the root AGENTS.md first. The backend uses Java 21, Spring Boot 3, Maven and PostgreSQL in a modular monolith.

- Organize by feature with controller, service, repository, entity, DTO and mapper packages as needed.
- Controllers validate requests and delegate to services. Services own transactions and business decisions. Repositories contain persistence queries only.
- Expose DTOs, never entities. Use MapStruct for mapping and constructor injection for dependencies.
- Use BCrypt for passwords, signed JWTs for authentication and role checks for protected operations. Validate ownership where applicable. Never log credentials or tokens.
- Schema is code-first: JPA entities in each feature's `entity` package define tables, columns, keys, constraints and indexes, and Hibernate applies them with `ddl-auto: update`. There is no Flyway. Put only what JPA cannot express (functional/partial indexes, composite FKs, reference seed data) in the idempotent `src/main/resources/db/schema-extras.sql`. `update` never drops or retypes columns: renames, type changes and data fixes need an explicit, reviewed SQL step. Add appropriate constraints, indexes and timestamps. Avoid N+1 queries.
- Use English names, short methods, guard clauses and explicit imports. Use SLF4J for logging. Avoid broad exception handling and magic values.
- Add service, controller, repository and integration tests for relevant changes. Run `mvn verify` from this directory. Spotless, Checkstyle and ArchUnit must pass.
- Do not change the stack or bypass checks. Update API and database documentation when contracts change.
