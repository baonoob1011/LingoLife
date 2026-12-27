-- =============================================================================
-- LifeLingo V6 — Companion PostgreSQL Constraints, Triggers, Functions & Roles
-- =============================================================================
-- Apply AFTER executing the PostgreSQL DDL generated from
-- `LifeLingo_Database_V6.dbml` on PostgreSQL 15+. Not yet executed or validated.
--
-- Design guarantees:
--   1. Fully idempotent — safe to apply repeatedly with ON_ERROR_STOP=1.
--   2. Contains ONLY PostgreSQL features that DBML cannot natively represent:
--      expression/partial indexes, GiST exclusion constraints, concurrency-safe
--      hierarchy cycle triggers, spawn-type guards, audit immutability,
--      component JSONB validation, atomic message/XP/waypoint functions, and
--      least-privilege database roles.
--   3. Contains NO data deletion and NO shop/application seed data.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. EXTENSIONS
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- -----------------------------------------------------------------------------
-- 2. EXPRESSION & PARTIAL UNIQUE INDEXES
-- -----------------------------------------------------------------------------

-- Case-insensitive email & username uniqueness (Section 14).
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique
    ON users (lower(email));

CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique
    ON users (lower(username));

-- At most one active (unconsumed and unrevoked) refresh token per auth session.
-- MUST remain a partial unique index — never convert to unconditional unique!
CREATE UNIQUE INDEX IF NOT EXISTS refresh_tokens_one_active
    ON refresh_tokens (session_id)
    WHERE consumed_at IS NULL AND revoked_at IS NULL;

-- At most one ACTIVE conversation per (player_id, npc_id) pair (Section 12).
CREATE UNIQUE INDEX IF NOT EXISTS uk_npc_conversations_one_active
    ON npc_conversations (player_id, npc_id)
    WHERE status = 'ACTIVE';

-- Message idempotency key uniqueness per conversation (Section 12).
CREATE UNIQUE INDEX IF NOT EXISTS uk_npc_messages_conv_client_id
    ON npc_messages (conversation_id, client_message_id)
    WHERE client_message_id IS NOT NULL;

-- Scope-aware unique interaction targets (Section 9).
CREATE UNIQUE INDEX IF NOT EXISTS uk_object_interactions_def_action
    ON object_interactions (object_definition_id, interaction_definition_id)
    WHERE object_definition_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uk_object_interactions_inst_action
    ON object_interactions (object_instance_id, interaction_definition_id)
    WHERE object_instance_id IS NOT NULL;

-- Scope-aware unique object states (Section 9).
CREATE UNIQUE INDEX IF NOT EXISTS uk_object_states_shared
    ON object_states (object_instance_id, state_scope)
    WHERE player_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uk_object_states_player
    ON object_states (object_instance_id, state_scope, player_id)
    WHERE player_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 3. PARTIAL PERFORMANCE INDEXES (Section 15)
-- -----------------------------------------------------------------------------

-- Active auth sessions lookup by user and expiry.
CREATE INDEX IF NOT EXISTS auth_sessions_user_active
    ON auth_sessions (user_id, expires_at)
    WHERE revoked_at IS NULL;

-- Active building-scoped NPC lookup.
CREATE INDEX IF NOT EXISTS idx_npcs_building_active
    ON npcs (building_id, is_active)
    WHERE building_id IS NOT NULL;

-- Active schedule lookup by NPC, day, and time window.
CREATE INDEX IF NOT EXISTS idx_npc_schedules_active_lookup
    ON npc_schedules (npc_id, day_of_week, start_time, end_time)
    WHERE is_active = true;

-- Relevant active NPC memories ordered by importance and recency.
CREATE INDEX IF NOT EXISTS idx_npc_memories_relevant
    ON npc_memories (relationship_id, importance DESC, created_at DESC)
    WHERE is_active = true;

-- Expiring active NPC memories for TTL cleanup jobs.
CREATE INDEX IF NOT EXISTS idx_npc_memories_active_expiry
    ON npc_memories (expires_at)
    WHERE is_active = true AND expires_at IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 4. SCHEDULE OVERLAP EXCLUSION CONSTRAINT (Section 8 & Section 16)
-- -----------------------------------------------------------------------------
-- Prevents overlapping active schedules for the same (npc_id, day_of_week)
-- even under concurrent INSERT/UPDATE transactions (raises SQLSTATE 23P01).
-- Half-open interval '[)' permits adjacent back-to-back shifts (e.g. 08:00-12:00
-- and 12:00-16:00). Midnight-crossing shifts are split into two day rows.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'npc_schedules'::regclass
          AND conname = 'excl_npc_schedules_no_overlap'
    ) THEN
        ALTER TABLE npc_schedules
            ADD CONSTRAINT excl_npc_schedules_no_overlap
            EXCLUDE USING gist (
                npc_id WITH =,
                day_of_week WITH =,
                int4range(
                    (EXTRACT(EPOCH FROM start_time))::integer,
                    (EXTRACT(EPOCH FROM end_time))::integer,
                    '[)'
                ) WITH &&
            )
            WHERE (is_active = true);
    END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 5. CONCURRENCY-SAFE HIERARCHY CYCLE PREVENTION TRIGGERS (Section 9 & 16)
-- -----------------------------------------------------------------------------

-- 5a. object_categories cycle guard (serialized via transaction advisory lock).
CREATE OR REPLACE FUNCTION fn_guard_object_categories_acyclic()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_has_cycle boolean;
BEGIN
    IF NEW.parent_category_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF NEW.parent_category_id = NEW.id THEN
        RAISE EXCEPTION 'object_categories self-parent cycle on id=%', NEW.id
            USING ERRCODE = '23514';
    END IF;

    -- Serialize concurrent parent updates across the category hierarchy so two
    -- concurrent transactions cannot create a mutual 2-node cycle under READ COMMITTED.
    PERFORM pg_advisory_xact_lock(71000, 1);

    WITH RECURSIVE ancestors AS (
        SELECT id, parent_category_id
        FROM object_categories
        WHERE id = NEW.parent_category_id
        UNION ALL
        SELECT c.id, c.parent_category_id
        FROM object_categories c
        INNER JOIN ancestors a ON c.id = a.parent_category_id
    )
    SELECT EXISTS (
        SELECT 1 FROM ancestors WHERE id = NEW.id
    ) INTO v_has_cycle;

    IF v_has_cycle THEN
        RAISE EXCEPTION 'object_categories hierarchy cycle detected for id=% -> parent_category_id=%',
            NEW.id, NEW.parent_category_id
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_object_categories_acyclic ON object_categories;
CREATE TRIGGER trg_object_categories_acyclic
    BEFORE INSERT OR UPDATE OF parent_category_id
    ON object_categories
    FOR EACH ROW
    EXECUTE FUNCTION fn_guard_object_categories_acyclic();

-- 5b. object_instances cycle guard (serialized per scene via advisory lock).
CREATE OR REPLACE FUNCTION fn_guard_object_instances_acyclic()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_has_cycle boolean;
BEGIN
    IF NEW.parent_instance_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF NEW.parent_instance_id = NEW.id THEN
        RAISE EXCEPTION 'object_instances self-parent cycle on id=%', NEW.id
            USING ERRCODE = '23514';
    END IF;

    -- Serialize concurrent hierarchy mutations within the same scene.
    PERFORM pg_advisory_xact_lock(71001, (NEW.scene_id % 2147483647)::integer);

    WITH RECURSIVE ancestors AS (
        SELECT id, parent_instance_id
        FROM object_instances
        WHERE id = NEW.parent_instance_id
        UNION ALL
        SELECT oi.id, oi.parent_instance_id
        FROM object_instances oi
        INNER JOIN ancestors a ON oi.id = a.parent_instance_id
    )
    SELECT EXISTS (
        SELECT 1 FROM ancestors WHERE id = NEW.id
    ) INTO v_has_cycle;

    IF v_has_cycle THEN
        RAISE EXCEPTION 'object_instances hierarchy cycle detected for id=% -> parent_instance_id=% in scene_id=%',
            NEW.id, NEW.parent_instance_id, NEW.scene_id
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_object_instances_acyclic ON object_instances;
CREATE TRIGGER trg_object_instances_acyclic
    BEFORE INSERT OR UPDATE OF parent_instance_id, scene_id
    ON object_instances
    FOR EACH ROW
    EXECUTE FUNCTION fn_guard_object_instances_acyclic();

-- -----------------------------------------------------------------------------
-- 6. NPC SPAWN POINT TYPE GUARD (Section 6)
-- -----------------------------------------------------------------------------
-- Ensures npcs.spawn_point_id only references spawn_points with spawn_type = 'NPC_SPAWN'
-- and blocks mutating a referenced NPC_SPAWN point to another spawn_type.

CREATE OR REPLACE FUNCTION fn_guard_npc_spawn_type()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_spawn_type varchar(24);
BEGIN
    IF NEW.spawn_point_id IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT spawn_type
    INTO v_spawn_type
    FROM spawn_points
    WHERE id = NEW.spawn_point_id
    FOR SHARE;

    IF v_spawn_type IS DISTINCT FROM 'NPC_SPAWN' THEN
        RAISE EXCEPTION 'NPC spawn_point_id=% must have spawn_type=NPC_SPAWN (found %)',
            NEW.spawn_point_id, COALESCE(v_spawn_type, 'MISSING')
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_npcs_spawn_type ON npcs;
CREATE TRIGGER trg_npcs_spawn_type
    BEFORE INSERT OR UPDATE OF spawn_point_id
    ON npcs
    FOR EACH ROW
    EXECUTE FUNCTION fn_guard_npc_spawn_type();

CREATE OR REPLACE FUNCTION fn_guard_spawn_point_type_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF OLD.spawn_type = 'NPC_SPAWN' AND NEW.spawn_type <> 'NPC_SPAWN' THEN
        IF EXISTS (SELECT 1 FROM npcs WHERE spawn_point_id = OLD.id) THEN
            RAISE EXCEPTION 'Cannot change spawn_points.id=% from NPC_SPAWN while referenced by npcs',
                OLD.id
                USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_spawn_points_type_guard ON spawn_points;
CREATE TRIGGER trg_spawn_points_type_guard
    BEFORE UPDATE OF spawn_type
    ON spawn_points
    FOR EACH ROW
    EXECUTE FUNCTION fn_guard_spawn_point_type_change();

-- -----------------------------------------------------------------------------
-- 7. OBJECT COMPONENT JSONB SCHEMA VALIDATION (Section 9)
-- -----------------------------------------------------------------------------
-- Validates minimal structural contracts for core component types when config
-- is supplied, keyed by component_type and schema_version.

CREATE OR REPLACE FUNCTION fn_validate_object_component_config()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.config IS NULL THEN
        RETURN NEW;
    END IF;

    IF jsonb_typeof(NEW.config) <> 'object' THEN
        RAISE EXCEPTION 'object_components.config must be a JSON object'
            USING ERRCODE = '23514';
    END IF;

    IF NEW.component_type = 'COLLIDER' THEN
        IF NOT (NEW.config ? 'shape') OR
           NOT ((NEW.config ->> 'shape') IN ('BOX', 'SPHERE', 'CAPSULE', 'MESH')) THEN
            RAISE EXCEPTION 'COLLIDER component config requires shape in (BOX, SPHERE, CAPSULE, MESH)'
                USING ERRCODE = '23514';
        END IF;
    ELSIF NEW.component_type = 'SEAT' THEN
        IF (NEW.config ? 'capacity') AND
           (jsonb_typeof(NEW.config -> 'capacity') <> 'number' OR (NEW.config ->> 'capacity')::numeric < 1) THEN
            RAISE EXCEPTION 'SEAT component config capacity must be a positive number'
                USING ERRCODE = '23514';
        END IF;
    ELSIF NEW.component_type = 'LIGHT' THEN
        IF (NEW.config ? 'intensity') AND
           (jsonb_typeof(NEW.config -> 'intensity') <> 'number' OR (NEW.config ->> 'intensity')::numeric < 0) THEN
            RAISE EXCEPTION 'LIGHT component config intensity must be a nonnegative number'
                USING ERRCODE = '23514';
        END IF;
    ELSIF NEW.component_type = 'INTERACTABLE' THEN
        IF (NEW.config ? 'radius') AND
           (jsonb_typeof(NEW.config -> 'radius') <> 'number' OR (NEW.config ->> 'radius')::numeric <= 0) THEN
            RAISE EXCEPTION 'INTERACTABLE component config radius must be positive'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_object_components_validate_config ON object_components;
CREATE TRIGGER trg_object_components_validate_config
    BEFORE INSERT OR UPDATE OF component_type, config, schema_version
    ON object_components
    FOR EACH ROW
    EXECUTE FUNCTION fn_validate_object_component_config();

-- -----------------------------------------------------------------------------
-- 8. AUDIT LOG APPEND-ONLY IMMUTABILITY GUARD (Section 14)
-- -----------------------------------------------------------------------------
-- Blocks all DELETEs and all tampering UPDATEs on security_audit_logs with
-- SQLSTATE 42501. Permits ONLY FK ON DELETE SET NULL anonymization of user_id
-- or actor_user_id when all immutable audit fields remain byte-for-byte intact.

CREATE OR REPLACE FUNCTION fn_guard_security_audit_logs_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'security_audit_logs is append-only; DELETE is forbidden'
            USING ERRCODE = '42501';
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.id = OLD.id
           AND NEW.created_at = OLD.created_at
           AND NEW.updated_at = OLD.updated_at
           AND NEW.event_type = OLD.event_type
           AND NEW.result = OLD.result
           AND (NEW.user_id IS NULL OR NEW.user_id = OLD.user_id)
           AND (NEW.actor_user_id IS NULL OR NEW.actor_user_id = OLD.actor_user_id)
           AND (
               (OLD.user_id IS NOT NULL AND NEW.user_id IS NULL)
               OR (OLD.actor_user_id IS NOT NULL AND NEW.actor_user_id IS NULL)
           ) THEN
            RETURN NEW;
        END IF;

        RAISE EXCEPTION 'security_audit_logs is append-only; UPDATE is forbidden'
            USING ERRCODE = '42501';
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_security_audit_logs_immutable ON security_audit_logs;
CREATE TRIGGER trg_security_audit_logs_immutable
    BEFORE UPDATE OR DELETE
    ON security_audit_logs
    FOR EACH ROW
    EXECUTE FUNCTION fn_guard_security_audit_logs_immutable();

-- -----------------------------------------------------------------------------
-- 9. DETERMINISTIC WAYPOINT RESOLUTION FUNCTION (Section 7)
-- -----------------------------------------------------------------------------
-- Resolves a logical routine-step waypoint_selector (and optional waypoint_tag)
-- within a target scene deterministically:
--   1. Active waypoints in p_scene_id matching waypoint_type = p_waypoint_selector.
--   2. Exact waypoint_code = p_waypoint_tag preferred when provided.
--   3. Tie-break: priority ASC, waypoint_code ASC, id ASC.
--   4. Returns NULL when no matching waypoint exists (caller falls back to NPC
--      spawn_point_id or IDLE).

CREATE OR REPLACE FUNCTION resolve_npc_waypoint(
    p_scene_id bigint,
    p_waypoint_selector varchar,
    p_waypoint_tag varchar DEFAULT NULL
)
RETURNS bigint
LANGUAGE sql
STABLE
AS $$
    SELECT w.id
    FROM npc_waypoints w
    WHERE w.scene_id = p_scene_id
      AND w.is_active = true
      AND w.waypoint_type = p_waypoint_selector
    ORDER BY
        CASE WHEN p_waypoint_tag IS NOT NULL AND w.waypoint_code = p_waypoint_tag THEN 0 ELSE 1 END ASC,
        w.priority ASC,
        w.waypoint_code ASC,
        w.id ASC
    LIMIT 1;
$$;

-- -----------------------------------------------------------------------------
-- 10. TRANSACTION-SAFE MESSAGE SEQUENCE ALLOCATOR (Section 12 & Section 16)
-- -----------------------------------------------------------------------------
-- Replaces unsafe MAX(sequence_number) + 1. Locks the conversation row FOR UPDATE,
-- verifies ACTIVE status, supports idempotent replay via p_client_message_id,
-- atomically increments next_sequence_number, and inserts the message.

CREATE OR REPLACE FUNCTION append_npc_message(
    p_conversation_id bigint,
    p_sender varchar,
    p_content text,
    p_client_message_id varchar DEFAULT NULL,
    p_grammar_feedback text DEFAULT NULL,
    p_suggested_response text DEFAULT NULL,
    p_translated_content text DEFAULT NULL
)
RETURNS TABLE (
    message_id bigint,
    allocated_sequence integer,
    was_duplicate boolean
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_status varchar(24);
    v_next_seq integer;
    v_existing_id bigint;
    v_existing_seq integer;
    v_new_id bigint;
    v_now timestamptz := CURRENT_TIMESTAMP;
BEGIN
    -- Serialize all message appends for this conversation.
    SELECT status, next_sequence_number
    INTO v_status, v_next_seq
    FROM npc_conversations
    WHERE id = p_conversation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Conversation id=% not found', p_conversation_id
            USING ERRCODE = '23503';
    END IF;

    -- Idempotent replay check before status/counter mutation.
    IF p_client_message_id IS NOT NULL THEN
        SELECT id, sequence_number
        INTO v_existing_id, v_existing_seq
        FROM npc_messages
        WHERE conversation_id = p_conversation_id
          AND client_message_id = p_client_message_id;

        IF FOUND THEN
            RETURN QUERY SELECT v_existing_id, v_existing_seq, true;
            RETURN;
        END IF;
    END IF;

    IF v_status <> 'ACTIVE' THEN
        RAISE EXCEPTION 'Cannot append message to non-ACTIVE conversation id=% (status=%)',
            p_conversation_id, v_status
            USING ERRCODE = '55000';
    END IF;

    UPDATE npc_conversations
    SET next_sequence_number = v_next_seq + 1,
        last_activity_at = GREATEST(last_activity_at, v_now),
        updated_at = v_now
    WHERE id = p_conversation_id;

    INSERT INTO npc_messages (
        conversation_id,
        sender,
        content,
        sequence_number,
        client_message_id,
        grammar_feedback,
        suggested_response,
        translated_content,
        created_at,
        updated_at
    ) VALUES (
        p_conversation_id,
        p_sender,
        p_content,
        v_next_seq,
        p_client_message_id,
        p_grammar_feedback,
        p_suggested_response,
        p_translated_content,
        v_now,
        v_now
    )
    RETURNING id INTO v_new_id;

    RETURN QUERY SELECT v_new_id, v_next_seq, false;
END;
$$;

-- -----------------------------------------------------------------------------
-- 11. IDEMPOTENT OBJECTIVE COMPLETION & XP AWARD (Section 11 & Section 16)
-- -----------------------------------------------------------------------------
-- Atomically marks a learning objective progress row COMPLETED and credits
-- player_profiles.total_xp AT MOST ONCE, even under concurrent retries.

CREATE OR REPLACE FUNCTION complete_learning_objective_and_award_xp(
    p_progress_id bigint,
    p_score integer DEFAULT NULL,
    p_evidence_message_id bigint DEFAULT NULL,
    p_xp_override integer DEFAULT NULL
)
RETURNS TABLE (
    progress_id bigint,
    final_status varchar,
    xp_granted integer,
    new_total_xp bigint
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_prog npc_learning_objective_progress%ROWTYPE;
    v_player_id bigint;
    v_conv_id bigint;
    v_default_xp integer;
    v_grant_xp integer := 0;
    v_total_xp bigint := 0;
    v_now timestamptz := CURRENT_TIMESTAMP;
BEGIN
    -- Lock the progress row first to serialize concurrent completions.
    SELECT *
    INTO v_prog
    FROM npc_learning_objective_progress
    WHERE id = p_progress_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Learning objective progress id=% not found', p_progress_id
            USING ERRCODE = '23503';
    END IF;

    SELECT s.player_id, s.conversation_id
    INTO v_player_id, v_conv_id
    FROM npc_learning_sessions s
    WHERE s.id = v_prog.learning_session_id;

    SELECT o.xp_reward
    INTO v_default_xp
    FROM npc_learning_objectives o
    WHERE o.id = v_prog.objective_id;

    -- Lock the player profile row in deterministic order (progress -> profile).
    SELECT pp.total_xp
    INTO v_total_xp
    FROM player_profiles pp
    WHERE pp.user_id = v_player_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Player profile for user_id=% not found', v_player_id
            USING ERRCODE = '23503';
    END IF;

    -- If XP was already awarded, return idempotently with xp_granted = 0.
    IF v_prog.xp_awarded_at IS NOT NULL THEN
        RETURN QUERY SELECT v_prog.id, v_prog.status, 0, v_total_xp;
        RETURN;
    END IF;

    v_grant_xp := COALESCE(p_xp_override, v_default_xp, 0);
    IF v_grant_xp < 0 THEN
        RAISE EXCEPTION 'XP award must be nonnegative (got %)', v_grant_xp
            USING ERRCODE = '23514';
    END IF;

    UPDATE npc_learning_objective_progress
    SET status = 'COMPLETED',
        score = COALESCE(p_score, score),
        attempt_count = GREATEST(attempt_count, 1),
        completed_at = COALESCE(completed_at, v_now),
        conversation_id = CASE
            WHEN p_evidence_message_id IS NOT NULL THEN v_conv_id
            ELSE conversation_id
        END,
        evidence_message_id = COALESCE(p_evidence_message_id, evidence_message_id),
        xp_awarded = v_grant_xp,
        xp_awarded_at = CASE WHEN v_grant_xp > 0 THEN v_now ELSE NULL END,
        version = version + 1,
        updated_at = v_now
    WHERE id = v_prog.id;

    IF v_grant_xp > 0 THEN
        UPDATE player_profiles
        SET total_xp = total_xp + v_grant_xp,
            version = version + 1,
            updated_at = v_now
        WHERE user_id = v_player_id
        RETURNING total_xp INTO v_total_xp;
    END IF;

    RETURN QUERY SELECT v_prog.id, 'COMPLETED'::varchar, v_grant_xp, v_total_xp;
END;
$$;

-- -----------------------------------------------------------------------------
-- 12. LEAST-PRIVILEGE DATABASE ROLES & GRANTS (Section 14)
-- -----------------------------------------------------------------------------
-- Creates non-login capability roles (safe to run repeatedly in disposable or
-- managed environments when executed by a role with CREATEROLE/superuser).

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lifelingo_migrator') THEN
        CREATE ROLE lifelingo_migrator NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lifelingo_app') THEN
        CREATE ROLE lifelingo_app NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lifelingo_readonly') THEN
        CREATE ROLE lifelingo_readonly NOLOGIN;
    END IF;
END
$$;

-- Schema usage.
GRANT USAGE, CREATE ON SCHEMA public TO lifelingo_migrator;
GRANT USAGE ON SCHEMA public TO lifelingo_app, lifelingo_readonly;

-- Migrator: full DDL/DML ownership privileges in public schema.
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO lifelingo_migrator;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO lifelingo_migrator;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO lifelingo_migrator;

-- Runtime application role: DML on operational tables, append-only on audit logs.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO lifelingo_app;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE security_audit_logs FROM lifelingo_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO lifelingo_app;
GRANT EXECUTE ON FUNCTION resolve_npc_waypoint(bigint, varchar, varchar) TO lifelingo_app;
GRANT EXECUTE ON FUNCTION append_npc_message(bigint, varchar, text, varchar, text, text, text) TO lifelingo_app;
GRANT EXECUTE ON FUNCTION complete_learning_objective_and_award_xp(bigint, integer, bigint, integer) TO lifelingo_app;

-- Read-only analytics/reporting role: exclude credential and token hash columns.
GRANT SELECT ON ALL TABLES IN SCHEMA public TO lifelingo_readonly;
REVOKE SELECT ON TABLE users, refresh_tokens, verification_tokens FROM lifelingo_readonly;
GRANT SELECT (
    id, created_at, updated_at, approval_status, display_name, email,
    email_verified, identity_issuer, identity_subject, password_changed_at,
    status, username, version
) ON TABLE users TO lifelingo_readonly;
GRANT EXECUTE ON FUNCTION resolve_npc_waypoint(bigint, varchar, varchar) TO lifelingo_readonly;

COMMIT;

-- V6-only integrity objects. Apply after the V6 DBML schema has been created.
BEGIN;

-- A building may have many entrances but at most one designated primary entrance.
CREATE UNIQUE INDEX IF NOT EXISTS uk_building_entrances_one_primary
    ON building_entrances (building_id)
    WHERE is_primary = true;

-- Catalog reads are bounded by building; product listing order has a matching
-- covering key in the DBML definition. Keep product prices numeric, never float.
CREATE INDEX IF NOT EXISTS idx_shop_catalog_items_catalog_available_order
    ON shop_catalog_items (catalog_id, display_order, product_id)
    WHERE is_available = true;

-- Case/whitespace-insensitive lexical identity. Multiple senses live in
-- vocabulary_senses; part of speech and IPA distinguish homonyms/phrases.
CREATE UNIQUE INDEX IF NOT EXISTS uk_vocabularies_lexical_identity
    ON vocabularies (
        language_code,
        lower(btrim(lemma)),
        lower(btrim(COALESCE(ipa, ''))),
        COALESCE(part_of_speech, '')
    );

-- Component schemas are immutable once published. Publish a new row with a new
-- (component_type, schema_version) instead of changing the meaning of old config.
CREATE OR REPLACE FUNCTION fn_guard_component_schema_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.component_type IS DISTINCT FROM OLD.component_type
       OR NEW.schema_version IS DISTINCT FROM OLD.schema_version
       OR NEW.json_schema IS DISTINCT FROM OLD.json_schema THEN
        RAISE EXCEPTION 'component schema definitions are immutable; publish a new version'
            USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_component_schemas_immutable ON component_schemas;
CREATE TRIGGER trg_component_schemas_immutable
    BEFORE UPDATE OF component_type, schema_version, json_schema
    ON component_schemas
    FOR EACH ROW
    EXECUTE FUNCTION fn_guard_component_schema_immutable();

-- Keep a database-level structural guard while allowing multiple collider
-- shapes. Full JSON Schema validation is performed by the backend using the
-- immutable registry row referenced by object_components.schema_version.
CREATE OR REPLACE FUNCTION fn_validate_object_component_config()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_shapes jsonb;
BEGIN
    IF NEW.config IS NULL THEN
        RETURN NEW;
    END IF;
    IF jsonb_typeof(NEW.config) <> 'object' THEN
        RAISE EXCEPTION 'object_components.config must be a JSON object'
            USING ERRCODE = '23514';
    END IF;

    IF NEW.component_type = 'COLLIDER' THEN
        IF NEW.config ? 'shape' THEN
            IF NEW.config ->> 'shape' IS NULL
               OR NEW.config ->> 'shape' NOT IN ('BOX', 'SPHERE', 'CAPSULE', 'MESH') THEN
                RAISE EXCEPTION 'COLLIDER shape is not supported'
                    USING ERRCODE = '23514';
            END IF;
        ELSE
            v_shapes := NEW.config -> 'shapes';
            IF v_shapes IS NULL OR jsonb_typeof(v_shapes) <> 'array' THEN
                RAISE EXCEPTION 'COLLIDER config requires a valid shape or nonempty shapes array'
                    USING ERRCODE = '23514';
            END IF;
            IF jsonb_array_length(v_shapes) < 1 OR EXISTS (
                SELECT 1
                FROM jsonb_array_elements(v_shapes) AS item(value)
                WHERE jsonb_typeof(item.value) <> 'object'
                   OR item.value ->> 'shape' IS NULL
                   OR item.value ->> 'shape' NOT IN ('BOX', 'SPHERE', 'CAPSULE', 'MESH')
            ) THEN
                RAISE EXCEPTION 'COLLIDER config requires a valid shape or nonempty shapes array'
                    USING ERRCODE = '23514';
            END IF;
        END IF;
    ELSIF NEW.component_type = 'SEAT' AND NEW.config ? 'capacity' THEN
        IF jsonb_typeof(NEW.config -> 'capacity') <> 'number'
           OR (NEW.config ->> 'capacity')::numeric < 1 THEN
            RAISE EXCEPTION 'SEAT capacity must be a positive number'
                USING ERRCODE = '23514';
        END IF;
    ELSIF NEW.component_type = 'LIGHT' AND NEW.config ? 'intensity' THEN
        IF jsonb_typeof(NEW.config -> 'intensity') <> 'number'
           OR (NEW.config ->> 'intensity')::numeric < 0 THEN
            RAISE EXCEPTION 'LIGHT intensity must be nonnegative'
                USING ERRCODE = '23514';
        END IF;
    ELSIF NEW.component_type = 'INTERACTABLE' AND NEW.config ? 'radius' THEN
        IF jsonb_typeof(NEW.config -> 'radius') <> 'number'
           OR (NEW.config ->> 'radius')::numeric <= 0 THEN
            RAISE EXCEPTION 'INTERACTABLE radius must be positive'
                USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_object_components_validate_config ON object_components;
CREATE TRIGGER trg_object_components_validate_config
    BEFORE INSERT OR UPDATE OF component_type, config, schema_version
    ON object_components
    FOR EACH ROW
    EXECUTE FUNCTION fn_validate_object_component_config();

-- Composite FKs use MATCH SIMPLE, so a nullable building_id would otherwise
-- bypass the scene/building match. Enforce exact null/non-null pairing for NPCs
-- and waypoints. The scene row lock serializes child insertion with scene moves.
CREATE OR REPLACE FUNCTION fn_guard_scene_child_building_pairing()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_scene_building_id bigint;
BEGIN
    SELECT s.building_id
    INTO v_scene_building_id
    FROM scenes s
    WHERE s.id = NEW.scene_id
    FOR KEY SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'scene id=% does not exist', NEW.scene_id
            USING ERRCODE = '23503';
    END IF;
    IF NEW.building_id IS DISTINCT FROM v_scene_building_id THEN
        RAISE EXCEPTION '% building_id must match scene_id=% building_id=%',
            TG_TABLE_NAME, NEW.scene_id, v_scene_building_id
            USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_npcs_scene_building_pairing ON npcs;
CREATE TRIGGER trg_npcs_scene_building_pairing
    BEFORE INSERT OR UPDATE OF scene_id, building_id
    ON npcs
    FOR EACH ROW
    EXECUTE FUNCTION fn_guard_scene_child_building_pairing();

DROP TRIGGER IF EXISTS trg_npc_waypoints_scene_building_pairing ON npc_waypoints;
CREATE TRIGGER trg_npc_waypoints_scene_building_pairing
    BEFORE INSERT OR UPDATE OF scene_id, building_id
    ON npc_waypoints
    FOR EACH ROW
    EXECUTE FUNCTION fn_guard_scene_child_building_pairing();

CREATE OR REPLACE FUNCTION fn_guard_scene_building_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.building_id IS DISTINCT FROM OLD.building_id THEN
        IF EXISTS (
            SELECT 1 FROM npcs n
            WHERE n.scene_id = OLD.id
              AND n.building_id IS DISTINCT FROM NEW.building_id
        ) OR EXISTS (
            SELECT 1 FROM npc_waypoints w
            WHERE w.scene_id = OLD.id
              AND w.building_id IS DISTINCT FROM NEW.building_id
        ) THEN
            RAISE EXCEPTION 'scene id=% building cannot change while NPC/waypoint ownership differs', OLD.id
                USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_scenes_building_update_guard ON scenes;
CREATE TRIGGER trg_scenes_building_update_guard
    BEFORE UPDATE OF building_id
    ON scenes
    FOR EACH ROW
    EXECUTE FUNCTION fn_guard_scene_building_update();

-- A modifier is constrained to its own group by FK. The lower/upper selection
-- bounds and exact decimal prices are table CHECK constraints declared in DBML.
-- Vocabulary bindings are unique by interaction and sense in DBML; additional
-- uniqueness would prevent legitimate reuse across multiple interactions.

COMMIT;
