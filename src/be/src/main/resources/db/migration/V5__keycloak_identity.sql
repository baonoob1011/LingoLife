ALTER TABLE users
    ADD COLUMN identity_issuer varchar(512),
    ADD COLUMN identity_subject varchar(255),
    ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ADD CONSTRAINT users_identity_pair
    CHECK ((identity_issuer IS NULL) = (identity_subject IS NULL));
ALTER TABLE users ADD CONSTRAINT users_identity_or_password
    CHECK (identity_subject IS NOT NULL OR password_hash IS NOT NULL);
CREATE UNIQUE INDEX users_external_identity_unique ON users (identity_issuer, identity_subject);
