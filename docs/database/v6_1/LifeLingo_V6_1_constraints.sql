-- =============================================================================
-- LifeLingo V6.1 — PostgreSQL Constraints, Triggers, Functions & Roles
-- =============================================================================
-- Apply AFTER executing the PostgreSQL DDL generated from
-- `LifeLingo_Database_V6_1.dbml` on PostgreSQL 15+.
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

-- Serialize writes for one NPC/day before GiST exclusion checks. The exclusion
-- constraint remains the integrity authority; this advisory lock prevents two
-- concurrent overlapping inserts from forming a deadlock cycle while both
-- probe the same uncommitted GiST entry. Updates acquire old/new keys in a
-- stable integer order.
CREATE OR REPLACE FUNCTION fn_lock_npc_schedule_write()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_keys integer[];
    v_key integer;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_keys := ARRAY[hashtext(NEW.npc_id::text || ':' || NEW.day_of_week)];
    ELSIF TG_OP = 'DELETE' THEN
        v_keys := ARRAY[hashtext(OLD.npc_id::text || ':' || OLD.day_of_week)];
    ELSE
        v_keys := ARRAY[
            hashtext(OLD.npc_id::text || ':' || OLD.day_of_week),
            hashtext(NEW.npc_id::text || ':' || NEW.day_of_week)
        ];
    END IF;

    FOR v_key IN
        SELECT DISTINCT lock_key
        FROM unnest(v_keys) AS keys(lock_key)
        ORDER BY lock_key
    LOOP
        PERFORM pg_advisory_xact_lock(71003, v_key);
    END LOOP;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_npc_schedules_write_lock ON npc_schedules;
CREATE TRIGGER trg_npc_schedules_write_lock
    BEFORE INSERT OR UPDATE OR DELETE ON npc_schedules
    FOR EACH ROW
    EXECUTE FUNCTION fn_lock_npc_schedule_write();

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
    -- A type-only UPDATE takes a NO KEY UPDATE row lock, so KEY SHARE/SHARE
    -- alone is not a sufficient guard across the trigger pair. Serialize all
    -- changes to the referenced spawn row with FOR UPDATE.
    FOR UPDATE;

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

-- V6.1 integrity objects. Apply after the V6.1 DBML schema has been created.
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
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'component schema versions cannot be deleted; deactivate the version instead'
            USING ERRCODE = '55000';
    END IF;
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
    BEFORE UPDATE OF component_type, schema_version, json_schema OR DELETE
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
    v_schema_active boolean;
BEGIN
    SELECT cs.is_active
    INTO v_schema_active
    FROM public.component_schemas cs
    WHERE cs.component_type = NEW.component_type
      AND cs.schema_version = NEW.schema_version
    FOR SHARE;
    IF NOT FOUND OR NOT v_schema_active THEN
        RAISE EXCEPTION 'component schema %.% is missing or inactive',
            NEW.component_type, NEW.schema_version
            USING ERRCODE = '23514';
    END IF;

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
    -- FOR UPDATE conflicts with any concurrent scene UPDATE, including the
    -- non-key building_id change that KEY SHARE does not block.
    FOR UPDATE;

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

-- -----------------------------------------------------------------------------
-- V6.1 — SAFE WORKFLOW FUNCTIONS AND RUNTIME PRIVILEGES
-- -----------------------------------------------------------------------------
-- Runtime callers cannot write around sequence allocation, XP awards, token
-- rotation/replay handling, or optimistic object-state updates. The dedicated
-- NOLOGIN function owner receives only the columns these SECURITY DEFINER
-- functions need. All callers still perform user/resource authorization in the
-- Spring service before invoking a function.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lifelingo_workflow_executor') THEN
        CREATE ROLE lifelingo_workflow_executor NOLOGIN NOINHERIT;
    END IF;
END
$$;

-- Replace the old helper: arbitrary XP overrides are not accepted from a caller.
DROP FUNCTION IF EXISTS public.complete_learning_objective_and_award_xp(bigint, integer, bigint, integer);

CREATE OR REPLACE FUNCTION public.append_npc_message(
    p_conversation_id bigint,
    p_sender varchar,
    p_content text,
    p_client_message_id varchar DEFAULT NULL,
    p_grammar_feedback text DEFAULT NULL,
    p_suggested_response text DEFAULT NULL,
    p_translated_content text DEFAULT NULL
)
RETURNS TABLE (message_id bigint, allocated_sequence integer, was_duplicate boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
    v_status varchar(24);
    v_next_seq integer;
    v_existing_id bigint;
    v_existing_seq integer;
    v_new_id bigint;
    v_now timestamptz;
BEGIN
    SELECT c.status, c.next_sequence_number
    INTO v_status, v_next_seq
    FROM public.npc_conversations c
    WHERE c.id = p_conversation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Conversation id=% not found', p_conversation_id USING ERRCODE = '23503';
    END IF;

    IF p_client_message_id IS NOT NULL THEN
        SELECT m.id, m.sequence_number
        INTO v_existing_id, v_existing_seq
        FROM public.npc_messages m
        WHERE m.conversation_id = p_conversation_id
          AND m.client_message_id = p_client_message_id;
        IF FOUND THEN
            RETURN QUERY SELECT v_existing_id, v_existing_seq, true;
            RETURN;
        END IF;
    END IF;

    IF v_status <> 'ACTIVE' THEN
        RAISE EXCEPTION 'Cannot append message to non-ACTIVE conversation id=%', p_conversation_id
            USING ERRCODE = '55000';
    END IF;
    IF p_sender NOT IN ('PLAYER', 'NPC', 'SYSTEM') OR p_content IS NULL OR btrim(p_content) = '' THEN
        RAISE EXCEPTION 'Message sender or content is invalid' USING ERRCODE = '23514';
    END IF;

    v_now := clock_timestamp();
    UPDATE public.npc_conversations
    SET next_sequence_number = v_next_seq + 1,
        last_activity_at = GREATEST(last_activity_at, v_now),
        updated_at = v_now
    WHERE id = p_conversation_id;

    INSERT INTO public.npc_messages (
        conversation_id, sender, content, sequence_number, client_message_id,
        grammar_feedback, suggested_response, translated_content, created_at, updated_at
    ) VALUES (
        p_conversation_id, p_sender, p_content, v_next_seq, p_client_message_id,
        p_grammar_feedback, p_suggested_response, p_translated_content, v_now, v_now
    ) RETURNING id INTO v_new_id;

    RETURN QUERY SELECT v_new_id, v_next_seq, false;
END;
$$;

CREATE OR REPLACE FUNCTION public.initialize_learning_objective_progress(
    p_learning_session_id bigint,
    p_objective_id bigint
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
    v_scenario_id bigint;
    v_objective_scenario_id bigint;
    v_progress_id bigint;
    v_now timestamptz := clock_timestamp();
BEGIN
    SELECT s.scenario_id
    INTO v_scenario_id
    FROM public.npc_learning_sessions s
    WHERE s.id = p_learning_session_id
    FOR SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Learning session id=% not found', p_learning_session_id USING ERRCODE = '23503';
    END IF;

    SELECT o.scenario_id
    INTO v_objective_scenario_id
    FROM public.npc_learning_objectives o
    WHERE o.id = p_objective_id
    FOR SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Learning objective id=% not found', p_objective_id USING ERRCODE = '23503';
    END IF;
    IF v_scenario_id IS DISTINCT FROM v_objective_scenario_id THEN
        RAISE EXCEPTION 'Learning objective does not belong to the session scenario'
            USING ERRCODE = '23514';
    END IF;

    INSERT INTO public.npc_learning_objective_progress (
        created_at, updated_at, learning_session_id, scenario_id, objective_id,
        status, attempt_count, xp_awarded, version
    ) VALUES (
        v_now, v_now, p_learning_session_id, v_scenario_id, p_objective_id,
        'NOT_STARTED', 0, 0, 0
    )
    ON CONFLICT (learning_session_id, objective_id) DO NOTHING
    RETURNING id INTO v_progress_id;

    IF v_progress_id IS NULL THEN
        SELECT p.id INTO v_progress_id
        FROM public.npc_learning_objective_progress p
        WHERE p.learning_session_id = p_learning_session_id
          AND p.objective_id = p_objective_id;
    END IF;
    RETURN v_progress_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_learning_objective_and_award_xp(
    p_progress_id bigint,
    p_score integer DEFAULT NULL,
    p_evidence_message_id bigint DEFAULT NULL
)
RETURNS TABLE (progress_id bigint, final_status varchar, xp_granted integer, new_total_xp bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
    v_progress public.npc_learning_objective_progress%ROWTYPE;
    v_player_id bigint;
    v_conversation_id bigint;
    v_default_xp integer;
    v_total_xp bigint;
    v_now timestamptz;
BEGIN
    SELECT p.* INTO v_progress
    FROM public.npc_learning_objective_progress p
    WHERE p.id = p_progress_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Learning progress id=% not found', p_progress_id USING ERRCODE = '23503';
    END IF;
    IF v_progress.status = 'COMPLETED' THEN
        SELECT pp.total_xp INTO v_total_xp
        FROM public.npc_learning_sessions s
        JOIN public.player_profiles pp ON pp.user_id = s.player_id
        WHERE s.id = v_progress.learning_session_id;
        RETURN QUERY SELECT v_progress.id, v_progress.status, 0, v_total_xp;
        RETURN;
    END IF;
    IF v_progress.status IN ('FAILED', 'SKIPPED') THEN
        RAISE EXCEPTION 'Cannot complete progress in status %', v_progress.status USING ERRCODE = '55000';
    END IF;
    IF p_score IS NOT NULL AND (p_score < 0 OR p_score > 100) THEN
        RAISE EXCEPTION 'Score must be between 0 and 100' USING ERRCODE = '23514';
    END IF;

    SELECT s.player_id, s.conversation_id
    INTO v_player_id, v_conversation_id
    FROM public.npc_learning_sessions s
    WHERE s.id = v_progress.learning_session_id
    FOR SHARE;
    SELECT o.xp_reward
    INTO v_default_xp
    FROM public.npc_learning_objectives o
    WHERE o.id = v_progress.objective_id
      AND o.scenario_id = v_progress.scenario_id
    FOR SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Learning objective does not match progress scenario' USING ERRCODE = '23514';
    END IF;
    SELECT pp.total_xp INTO v_total_xp
    FROM public.player_profiles pp
    WHERE pp.user_id = v_player_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Player profile for user_id=% not found', v_player_id USING ERRCODE = '23503';
    END IF;

    v_now := clock_timestamp();
    UPDATE public.npc_learning_objective_progress p
    SET status = 'COMPLETED',
        score = COALESCE(p_score, p.score),
        attempt_count = GREATEST(p.attempt_count, 1),
        completed_at = COALESCE(p.completed_at, v_now),
        conversation_id = CASE WHEN p_evidence_message_id IS NOT NULL
                               THEN v_conversation_id ELSE p.conversation_id END,
        evidence_message_id = COALESCE(p_evidence_message_id, p.evidence_message_id),
        xp_awarded = COALESCE(v_default_xp, 0),
        xp_awarded_at = CASE WHEN COALESCE(v_default_xp, 0) > 0 THEN v_now ELSE NULL END,
        version = p.version + 1,
        updated_at = v_now
    WHERE p.id = v_progress.id;

    IF COALESCE(v_default_xp, 0) > 0 THEN
        UPDATE public.player_profiles pp
        SET total_xp = pp.total_xp + v_default_xp,
            version = pp.version + 1,
            updated_at = v_now
        WHERE pp.user_id = v_player_id
        RETURNING pp.total_xp INTO v_total_xp;
    END IF;
    RETURN QUERY SELECT v_progress.id, 'COMPLETED'::varchar, COALESCE(v_default_xp, 0), v_total_xp;
END;
$$;

CREATE OR REPLACE FUNCTION public.rotate_refresh_token(
    p_current_token_hash bytea,
    p_successor_token_hash bytea
)
RETURNS TABLE (rotation_status varchar, successor_token_id bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
    v_token_id bigint;
    v_session_id bigint;
    v_family_id bigint;
    v_token_expires_at timestamptz;
    v_consumed_at timestamptz;
    v_token_revoked_at timestamptz;
    v_session_expires_at timestamptz;
    v_session_revoked_at timestamptz;
    v_user_id bigint;
    v_now timestamptz;
    v_successor_id bigint;
BEGIN
    SELECT rt.id, rt.session_id, rt.token_family_id, rt.expires_at,
           rt.consumed_at, rt.revoked_at, s.expires_at, s.revoked_at, s.user_id
    INTO v_token_id, v_session_id, v_family_id, v_token_expires_at,
         v_consumed_at, v_token_revoked_at, v_session_expires_at, v_session_revoked_at, v_user_id
    FROM public.refresh_tokens rt
    JOIN public.auth_sessions s ON s.id = rt.session_id
    WHERE rt.token_hash = p_current_token_hash
    FOR UPDATE OF rt, s;
    IF NOT FOUND THEN
        RETURN QUERY SELECT 'INVALID'::varchar, NULL::bigint;
        RETURN;
    END IF;
    v_now := clock_timestamp();

    IF v_session_revoked_at IS NOT NULL THEN
        RETURN QUERY SELECT 'INVALID'::varchar, NULL::bigint;
        RETURN;
    END IF;
    IF v_consumed_at IS NOT NULL OR v_token_revoked_at IS NOT NULL THEN
        UPDATE public.refresh_tokens rt
        SET revoked_at = COALESCE(rt.revoked_at, v_now), updated_at = v_now
        WHERE rt.session_id = v_session_id AND rt.token_family_id = v_family_id;
        UPDATE public.auth_sessions s
        SET revoked_at = v_now, revoke_reason = 'REFRESH_TOKEN_REPLAY', updated_at = v_now
        WHERE s.id = v_session_id AND s.revoked_at IS NULL;
        INSERT INTO public.security_audit_logs (
            created_at, updated_at, event_type, result, actor_user_id, user_id
        ) VALUES (v_now, v_now, 'REFRESH_TOKEN_REPLAY', 'BLOCKED', v_user_id, v_user_id);
        RETURN QUERY SELECT 'REPLAY_REVOKED'::varchar, NULL::bigint;
        RETURN;
    END IF;
    IF v_token_expires_at <= v_now OR v_session_expires_at <= v_now THEN
        RETURN QUERY SELECT 'INVALID'::varchar, NULL::bigint;
        RETURN;
    END IF;
    IF p_successor_token_hash IS NULL OR octet_length(p_successor_token_hash) <> 32 THEN
        RAISE EXCEPTION 'Successor token hash must be a SHA-256 digest' USING ERRCODE = '23514';
    END IF;

    UPDATE public.refresh_tokens rt
    SET consumed_at = v_now, updated_at = v_now
    WHERE rt.id = v_token_id;
    UPDATE public.auth_sessions s
    SET last_active_at = GREATEST(s.last_active_at, v_now), updated_at = v_now
    WHERE s.id = v_session_id;
    INSERT INTO public.refresh_tokens (
        created_at, updated_at, issued_at, expires_at, parent_token_id,
        token_family_id, token_hash, session_id
    ) VALUES (
        v_now, v_now, v_now, v_session_expires_at, v_token_id,
        v_family_id, p_successor_token_hash, v_session_id
    ) RETURNING id INTO v_successor_id;
    RETURN QUERY SELECT 'ROTATED'::varchar, v_successor_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_auth_session(
    p_session_id bigint,
    p_reason varchar
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
    v_user_id bigint;
    v_revoked_at timestamptz;
    v_now timestamptz := clock_timestamp();
BEGIN
    IF p_reason IS NULL OR btrim(p_reason) = '' OR length(p_reason) > 64 THEN
        RAISE EXCEPTION 'Session revoke reason is invalid' USING ERRCODE = '23514';
    END IF;
    SELECT s.user_id, s.revoked_at
    INTO v_user_id, v_revoked_at
    FROM public.auth_sessions s
    WHERE s.id = p_session_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RETURN false;
    END IF;
    IF v_revoked_at IS NOT NULL THEN
        RETURN true;
    END IF;

    UPDATE public.auth_sessions s
    SET revoked_at = v_now, revoke_reason = p_reason, updated_at = v_now
    WHERE s.id = p_session_id;
    UPDATE public.refresh_tokens rt
    SET revoked_at = COALESCE(rt.revoked_at, v_now), updated_at = v_now
    WHERE rt.session_id = p_session_id;
    INSERT INTO public.security_audit_logs (
        created_at, updated_at, event_type, result, actor_user_id, user_id
    ) VALUES (v_now, v_now, 'AUTH_SESSION_REVOKED', 'SUCCESS', v_user_id, v_user_id);
    RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_object_state(
    p_state_id bigint,
    p_expected_version bigint,
    p_state_payload jsonb,
    p_player_id bigint DEFAULT NULL
)
RETURNS TABLE (updated boolean, current_version bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
    v_new_version bigint;
    v_current_version bigint;
BEGIN
    UPDATE public.object_states s
    SET state_payload = p_state_payload,
        version = s.version + 1,
        updated_at = clock_timestamp()
    WHERE s.id = p_state_id
      AND s.version = p_expected_version
      AND (s.state_scope <> 'PLAYER_SCOPED' OR s.player_id = p_player_id)
    RETURNING s.version INTO v_new_version;
    IF FOUND THEN
        RETURN QUERY SELECT true, v_new_version;
        RETURN;
    END IF;
    SELECT s.version INTO v_current_version
    FROM public.object_states s
    WHERE s.id = p_state_id;
    RETURN QUERY SELECT false, v_current_version;
END;
$$;

-- Lock down function execution. PUBLIC must not be able to call definer helpers.
REVOKE ALL ON FUNCTION public.resolve_npc_waypoint(bigint, varchar, varchar) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.append_npc_message(bigint, varchar, text, varchar, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.initialize_learning_objective_progress(bigint, bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_learning_objective_and_award_xp(bigint, integer, bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rotate_refresh_token(bytea, bytea) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revoke_auth_session(bigint, varchar) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_object_state(bigint, bigint, jsonb, bigint) FROM PUBLIC;

GRANT USAGE ON SCHEMA public TO lifelingo_workflow_executor;
GRANT CREATE ON SCHEMA public TO lifelingo_workflow_executor;
ALTER FUNCTION public.append_npc_message(bigint, varchar, text, varchar, text, text, text) OWNER TO lifelingo_workflow_executor;
ALTER FUNCTION public.initialize_learning_objective_progress(bigint, bigint) OWNER TO lifelingo_workflow_executor;
ALTER FUNCTION public.complete_learning_objective_and_award_xp(bigint, integer, bigint) OWNER TO lifelingo_workflow_executor;
ALTER FUNCTION public.rotate_refresh_token(bytea, bytea) OWNER TO lifelingo_workflow_executor;
ALTER FUNCTION public.revoke_auth_session(bigint, varchar) OWNER TO lifelingo_workflow_executor;
ALTER FUNCTION public.update_object_state(bigint, bigint, jsonb, bigint) OWNER TO lifelingo_workflow_executor;
REVOKE CREATE ON SCHEMA public FROM lifelingo_workflow_executor, PUBLIC, lifelingo_app, lifelingo_readonly;

GRANT SELECT ON public.npc_conversations, public.npc_messages,
    public.npc_learning_sessions, public.npc_learning_objectives,
    public.npc_learning_objective_progress, public.player_profiles,
    public.auth_sessions, public.refresh_tokens, public.object_states
TO lifelingo_workflow_executor;
GRANT UPDATE (next_sequence_number, last_activity_at, updated_at)
    ON public.npc_conversations TO lifelingo_workflow_executor;
GRANT INSERT ON public.npc_messages TO lifelingo_workflow_executor;
GRANT INSERT, UPDATE ON public.npc_learning_objective_progress TO lifelingo_workflow_executor;
GRANT UPDATE (total_xp, version, updated_at) ON public.player_profiles TO lifelingo_workflow_executor;
GRANT UPDATE (last_active_at, revoked_at, revoke_reason, updated_at) ON public.auth_sessions TO lifelingo_workflow_executor;
GRANT SELECT, INSERT, UPDATE ON public.refresh_tokens TO lifelingo_workflow_executor;
GRANT INSERT ON public.security_audit_logs TO lifelingo_workflow_executor;
GRANT UPDATE (state_payload, version, updated_at) ON public.object_states TO lifelingo_workflow_executor;
GRANT USAGE, SELECT ON SEQUENCE public.npc_messages_id_seq,
    public.npc_learning_objective_progress_id_seq,
    public.refresh_tokens_id_seq,
    public.security_audit_logs_id_seq TO lifelingo_workflow_executor;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.npc_messages FROM lifelingo_app;
REVOKE UPDATE, DELETE ON public.npc_conversations FROM lifelingo_app;
GRANT UPDATE (status, ended_at, last_activity_at, summary, updated_at)
    ON public.npc_conversations TO lifelingo_app;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.npc_learning_objective_progress FROM lifelingo_app;
REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON public.refresh_tokens FROM lifelingo_app;
REVOKE UPDATE, DELETE ON public.auth_sessions FROM lifelingo_app;
REVOKE UPDATE, DELETE ON public.object_states FROM lifelingo_app;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.component_schemas FROM lifelingo_app;
REVOKE UPDATE ON public.player_profiles FROM lifelingo_app;
GRANT UPDATE (character_name, english_level, preferred_language, avatar_id, updated_at, version)
    ON public.player_profiles TO lifelingo_app;
REVOKE UPDATE, DELETE, TRUNCATE ON public.security_audit_logs FROM lifelingo_app;

GRANT EXECUTE ON FUNCTION public.resolve_npc_waypoint(bigint, varchar, varchar)
    TO lifelingo_app, lifelingo_readonly;
GRANT EXECUTE ON FUNCTION public.append_npc_message(bigint, varchar, text, varchar, text, text, text)
    TO lifelingo_app;
GRANT EXECUTE ON FUNCTION public.initialize_learning_objective_progress(bigint, bigint)
    TO lifelingo_app;
GRANT EXECUTE ON FUNCTION public.complete_learning_objective_and_award_xp(bigint, integer, bigint)
    TO lifelingo_app;
GRANT EXECUTE ON FUNCTION public.rotate_refresh_token(bytea, bytea)
    TO lifelingo_app;
GRANT EXECUTE ON FUNCTION public.revoke_auth_session(bigint, varchar)
    TO lifelingo_app;
GRANT EXECUTE ON FUNCTION public.update_object_state(bigint, bigint, jsonb, bigint)
    TO lifelingo_app;

-- New functions created by the migration owner do not become PUBLIC-executable.
ALTER DEFAULT PRIVILEGES FOR ROLE lifelingo_migrator IN SCHEMA public
    REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

COMMIT;
