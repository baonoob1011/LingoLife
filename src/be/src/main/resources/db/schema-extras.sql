-- Code-first companion script. Hibernate (ddl-auto: update) creates tables, columns, primary keys,
-- intra-module foreign keys, unique constraints, CHECK constraints and plain indexes from the JPA
-- entities. This script runs after Hibernate on every startup and adds only what JPA cannot express
-- directly: functional/partial indexes, composite/cross-module foreign keys and reference seed data.
-- Every statement must stay idempotent. Statements end with a double at-sign separator
-- (spring.sql.init.separator) so DO blocks may contain semicolons.

CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (lower(email))@@
CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users (lower(username))@@
CREATE UNIQUE INDEX IF NOT EXISTS users_external_identity_unique
    ON users (identity_issuer, identity_subject)@@

CREATE INDEX IF NOT EXISTS auth_sessions_user_active
    ON auth_sessions (user_id, expires_at) WHERE revoked_at IS NULL@@

CREATE UNIQUE INDEX IF NOT EXISTS refresh_tokens_one_active
    ON refresh_tokens (session_id) WHERE consumed_at IS NULL AND revoked_at IS NULL@@

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'refresh_tokens'::regclass AND contype = 'f'
          AND conkey = ARRAY[
              (SELECT attnum FROM pg_attribute WHERE attrelid = 'refresh_tokens'::regclass AND attname = 'parent_token_id'),
              (SELECT attnum FROM pg_attribute WHERE attrelid = 'refresh_tokens'::regclass AND attname = 'session_id'),
              (SELECT attnum FROM pg_attribute WHERE attrelid = 'refresh_tokens'::regclass AND attname = 'token_family_id')
          ]::smallint[]
    ) THEN
        ALTER TABLE refresh_tokens ADD CONSTRAINT refresh_tokens_parent_token_id_session_id_token_family_id_fkey
            FOREIGN KEY (parent_token_id, session_id, token_family_id)
            REFERENCES refresh_tokens (id, session_id, token_family_id);
    END IF;
END
$$@@

INSERT INTO roles (name, description) VALUES
    ('USER', 'Standard member'),
    ('MODERATOR', 'Content moderator'),
    ('ADMIN', 'Account and security administrator')
ON CONFLICT (name) DO NOTHING@@

INSERT INTO permissions (name, description) VALUES
    ('PROFILE_READ', 'Read own profile'),
    ('PROFILE_UPDATE', 'Update own profile'),
    ('WORLD_ACCESS', 'Enter the world'),
    ('LEARNING_PROGRESS_READ', 'Read own learning progress'),
    ('LEARNING_PROGRESS_UPDATE', 'Update own learning progress'),
    ('ADMIN_USER_READ', 'Read user accounts'),
    ('ADMIN_USER_MANAGE', 'Manage user accounts and roles'),
    ('ADMIN_CONTENT_MANAGE', 'Manage content'),
    ('ADMIN_AUDIT_READ', 'Read security audit records')
ON CONFLICT (name) DO NOTHING@@

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE p.name IN ('PROFILE_READ', 'PROFILE_UPDATE', 'WORLD_ACCESS',
                 'LEARNING_PROGRESS_READ', 'LEARNING_PROGRESS_UPDATE')
   OR (r.name = 'MODERATOR' AND p.name = 'ADMIN_CONTENT_MANAGE')
   OR r.name = 'ADMIN'
ON CONFLICT DO NOTHING@@

-- Cross-module foreign keys between conversation and npc modules (identifier-referenced in JPA).
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_npc_knowledge_npc_id') THEN
        ALTER TABLE npc_knowledge
            ADD CONSTRAINT fk_npc_knowledge_npc_id
            FOREIGN KEY (npc_id) REFERENCES npc_employees (id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_npc_knowledge_role_id') THEN
        ALTER TABLE npc_knowledge
            ADD CONSTRAINT fk_npc_knowledge_role_id
            FOREIGN KEY (role_id) REFERENCES npc_roles (id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_npc_actions_role_id') THEN
        ALTER TABLE npc_actions
            ADD CONSTRAINT fk_npc_actions_role_id
            FOREIGN KEY (role_id) REFERENCES npc_roles (id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_npc_conversations_npc_id') THEN
        ALTER TABLE npc_conversations
            ADD CONSTRAINT fk_npc_conversations_npc_id
            FOREIGN KEY (npc_id) REFERENCES npc_employees (id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_npc_player_relationships_npc_id') THEN
        ALTER TABLE npc_player_relationships
            ADD CONSTRAINT fk_npc_player_relationships_npc_id
            FOREIGN KEY (npc_id) REFERENCES npc_employees (id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_npc_learning_scenarios_role_id') THEN
        ALTER TABLE npc_learning_scenarios
            ADD CONSTRAINT fk_npc_learning_scenarios_role_id
            FOREIGN KEY (role_id) REFERENCES npc_roles (id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_npc_learning_sessions_conversation_id') THEN
        ALTER TABLE npc_learning_sessions
            ADD CONSTRAINT fk_npc_learning_sessions_conversation_id
            FOREIGN KEY (conversation_id) REFERENCES npc_conversations (id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_npc_learning_feedback_message_id') THEN
        ALTER TABLE npc_learning_feedback
            ADD CONSTRAINT fk_npc_learning_feedback_message_id
            FOREIGN KEY (message_id) REFERENCES npc_messages (id);
    END IF;
END
$$@@
