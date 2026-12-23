CREATE TABLE users (
    id uuid PRIMARY KEY,
    email varchar(254) NOT NULL,
    username varchar(64) NOT NULL,
    password_hash varchar(255) NOT NULL,
    display_name varchar(120) NOT NULL,
    status varchar(20) NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE', 'LOCKED')),
    approval_status varchar(20) NOT NULL
        CHECK (approval_status IN ('NOT_REQUIRED', 'PENDING', 'APPROVED', 'REJECTED')),
    email_verified boolean NOT NULL DEFAULT false,
    password_changed_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    version bigint NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX users_email_unique ON users (lower(email));
CREATE UNIQUE INDEX users_username_unique ON users (lower(username));

CREATE TABLE roles (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name varchar(64) NOT NULL UNIQUE,
    description text NOT NULL
);
CREATE TABLE permissions (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name varchar(64) NOT NULL UNIQUE,
    description text NOT NULL
);
CREATE TABLE user_roles (
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id bigint NOT NULL REFERENCES roles(id),
    PRIMARY KEY (user_id, role_id)
);
CREATE TABLE role_permissions (
    role_id bigint NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id bigint NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE auth_sessions (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_name varchar(120),
    user_agent varchar(512),
    created_at timestamptz NOT NULL,
    last_active_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    revoke_reason varchar(64),
    CHECK (expires_at > created_at),
    CHECK ((revoked_at IS NULL) = (revoke_reason IS NULL))
);
CREATE INDEX auth_sessions_user_active ON auth_sessions (user_id, expires_at) WHERE revoked_at IS NULL;
CREATE INDEX auth_sessions_expiry ON auth_sessions (expires_at);

CREATE TABLE refresh_tokens (
    id uuid PRIMARY KEY,
    session_id uuid NOT NULL REFERENCES auth_sessions(id) ON DELETE CASCADE,
    token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
    token_family_id uuid NOT NULL,
    parent_token_id uuid UNIQUE,
    issued_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    revoked_at timestamptz,
    UNIQUE (id, session_id, token_family_id),
    FOREIGN KEY (parent_token_id, session_id, token_family_id)
      REFERENCES refresh_tokens (id, session_id, token_family_id),
    CHECK (expires_at > issued_at)
);
CREATE INDEX refresh_tokens_session ON refresh_tokens (session_id, token_family_id);
CREATE UNIQUE INDEX refresh_tokens_one_active
    ON refresh_tokens (session_id) WHERE consumed_at IS NULL AND revoked_at IS NULL;

CREATE TABLE verification_tokens (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
    token_type varchar(24) NOT NULL CHECK (token_type IN ('EMAIL_VERIFICATION', 'PASSWORD_RESET')),
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    created_at timestamptz NOT NULL,
    CHECK (expires_at > created_at)
);
CREATE INDEX verification_tokens_user_type ON verification_tokens (user_id, token_type);
CREATE INDEX verification_tokens_expiry ON verification_tokens (expires_at);

CREATE TABLE security_audit_logs (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id uuid REFERENCES users(id) ON DELETE SET NULL,
    event_type varchar(64) NOT NULL,
    result varchar(24) NOT NULL,
    created_at timestamptz NOT NULL
);
CREATE INDEX security_audit_logs_created ON security_audit_logs (created_at);
CREATE INDEX security_audit_logs_user_created ON security_audit_logs (user_id, created_at DESC);

INSERT INTO roles (name, description) VALUES
    ('USER', 'Standard member'),
    ('MODERATOR', 'Content moderator'),
    ('ADMIN', 'Account and security administrator');

INSERT INTO permissions (name, description) VALUES
    ('PROFILE_READ', 'Read own profile'),
    ('PROFILE_UPDATE', 'Update own profile'),
    ('WORLD_ACCESS', 'Enter the world'),
    ('LEARNING_PROGRESS_READ', 'Read own learning progress'),
    ('LEARNING_PROGRESS_UPDATE', 'Update own learning progress'),
    ('ADMIN_USER_READ', 'Read user accounts'),
    ('ADMIN_USER_MANAGE', 'Manage user accounts and roles'),
    ('ADMIN_CONTENT_MANAGE', 'Manage content'),
    ('ADMIN_AUDIT_READ', 'Read security audit records');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE p.name IN ('PROFILE_READ', 'PROFILE_UPDATE', 'WORLD_ACCESS',
                 'LEARNING_PROGRESS_READ', 'LEARNING_PROGRESS_UPDATE')
   OR (r.name = 'MODERATOR' AND p.name = 'ADMIN_CONTENT_MANAGE')
   OR r.name = 'ADMIN';
