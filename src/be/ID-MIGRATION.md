# Long identifiers

Single-key JPA entities inherit Long identity, createdAt and updatedAt from BaseEntity. Existing join tables retain composite Long keys. Repositories, JWT account/session claims and dialogue/learning contracts use Long identifiers. External identity-provider subjects and session identifiers remain opaque strings.

Existing UUID databases require an explicit conversion before starting this version. Hibernate update cannot convert UUID to bigint. Stop the application and back up the application database first. Run scripts/convert-uuid-identifiers-to-long.sql using psql with ON_ERROR_STOP enabled against the dedicated application database. The script runs in a transaction, preserves foreign keys and records every old identifier in legacy_uuid_identifier_map. It converts all public-schema UUID columns except that mapping table. Use it only on a database dedicated to this application.

The conversion was exercised on an isolated PostgreSQL 17 fixture with a user, session, foreign key and subsequent generated insert. The real application database has not been modified. Old local JWTs contain UUID subjects and must be replaced by signing in again. Frontend and external clients must send numeric IDs for dialogue and learning calls.

Request payloads reside in feature.dto.request and response payloads in feature.dto.response. Entity packages contain persistence mappings, while auth.domain.User is the internal credential-bearing account model. Never serialize it as an HTTP response.
