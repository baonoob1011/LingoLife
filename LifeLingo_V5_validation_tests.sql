-- =============================================================================
-- LifeLingo V5 — Comprehensive Executable Database Validation Test Suite
-- =============================================================================
-- Run AFTER applying:
--   1. PostgreSQL DDL generated from `LifeLingo_Database_V5.dbml`
--   2. `LifeLingo_V5_constraints.sql`
--
-- Runs in a single transaction and rolls back all fixture rows at the end.
-- Every positive and negative check increments a verified pass counter; any
-- unexpected success or unexpected SQLSTATE raises an exception and aborts.
-- =============================================================================

BEGIN;

DO $$
DECLARE
    v_passed integer := 0;
    v_table_count integer;
    v_dup_checks integer;
    v_is_partial boolean;
    v_excl_exists boolean;

    -- Fixture IDs
    v_u1 bigint; v_u2 bigint; v_u3 bigint;
    v_sess1 bigint;
    v_tok1 bigint; v_tok2 bigint;
    v_audit1 bigint;
    v_asset_cat bigint; v_asset_glb bigint; v_asset_anim bigint;
    v_w1 bigint; v_w2 bigint;
    v_wz1 bigint; v_wz2 bigint;
    v_bt1 bigint;
    v_b1 bigint; v_b2 bigint;
    v_f1 bigint; v_f2 bigint;
    v_sc_out bigint; v_sc1 bigint; v_sc2 bigint;
    v_sz1 bigint; v_sz2 bigint;
    v_sp_player1 bigint; v_sp_npc1 bigint; v_sp_npc2 bigint;
    v_oc1 bigint; v_oc2 bigint; v_oc3 bigint;
    v_od1 bigint;
    v_oi1 bigint; v_oi2 bigint; v_oi3 bigint;
    v_idef1 bigint;
    v_role1 bigint; v_role2 bigint;
    v_npc1 bigint; v_npc_ped bigint;
    v_act1 bigint; v_act2 bigint;
    v_anim1 bigint;
    v_wp1 bigint; v_wp2 bigint; v_wp3 bigint;
    v_rt1 bigint; v_rt2 bigint;
    v_conv1 bigint; v_conv2 bigint;
    v_msg1 bigint; v_msg2 bigint; v_msg_c2 bigint;
    v_seq integer; v_dup boolean;
    v_rel1 bigint;
    v_scen1 bigint; v_scen2 bigint;
    v_obj1 bigint; v_obj2 bigint;
    v_ls1 bigint;
    v_prog1 bigint;
    v_xp_granted integer; v_total_xp bigint;
    v_resolved_wp bigint;
BEGIN
    -- =========================================================================
    -- GROUP 1: SCHEMA CATALOG VERIFICATION (T01-T06)
    -- =========================================================================

    -- T01: Exactly 48 public base tables, zero legacy singular NPC table names.
    SELECT count(*) INTO v_table_count
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
    IF v_table_count <> 48 THEN
        RAISE EXCEPTION 'T01 FAILED: Expected 48 tables, found %', v_table_count;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name IN ('npc_employee','npc_role','npc_animation','npc_behavior','npc_routine','npc_routine_step','npc_schedule','npc_waypoint')
    ) THEN
        RAISE EXCEPTION 'T01 FAILED: Found legacy singular NPC table name';
    END IF;
    v_passed := v_passed + 1;

    -- T02: Zero semantically duplicate CHECK expressions on any table.
    SELECT count(*) INTO v_dup_checks
    FROM (
        SELECT conrelid, pg_get_constraintdef(oid) AS def
        FROM pg_constraint
        WHERE contype = 'c' AND connamespace = 'public'::regnamespace
        GROUP BY conrelid, pg_get_constraintdef(oid)
        HAVING count(*) > 1
    ) d;
    IF v_dup_checks <> 0 THEN
        RAISE EXCEPTION 'T02 FAILED: Found % duplicate CHECK expressions', v_dup_checks;
    END IF;
    v_passed := v_passed + 1;

    -- T03: refresh_tokens_one_active MUST be a partial unique index.
    SELECT (i.indisunique AND i.indpred IS NOT NULL) INTO v_is_partial
    FROM pg_index i
    JOIN pg_class c ON c.oid = i.indexrelid
    WHERE c.relname = 'refresh_tokens_one_active';
    IF NOT COALESCE(v_is_partial, false) THEN
        RAISE EXCEPTION 'T03 FAILED: refresh_tokens_one_active is missing or not partial unique';
    END IF;
    v_passed := v_passed + 1;

    -- T04: Schedule overlap exclusion constraint exists.
    SELECT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'npc_schedules'::regclass
          AND conname = 'excl_npc_schedules_no_overlap'
          AND contype = 'x'
    ) INTO v_excl_exists;
    IF NOT v_excl_exists THEN
        RAISE EXCEPTION 'T04 FAILED: excl_npc_schedules_no_overlap missing';
    END IF;
    v_passed := v_passed + 1;

    -- T05: Timestamp consistency (all created_at/updated_at are timestamptz; schedule times are time).
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND column_name IN ('created_at', 'updated_at')
          AND data_type <> 'timestamp with time zone'
    ) THEN
        RAISE EXCEPTION 'T05 FAILED: Non-timestamptz audit column detected';
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'npc_schedules'
          AND column_name IN ('start_time', 'end_time')
          AND data_type <> 'time without time zone'
    ) THEN
        RAISE EXCEPTION 'T05 FAILED: npc_schedules time column type mismatch';
    END IF;
    v_passed := v_passed + 1;

    -- T06: Least-privilege roles exist and lifelingo_app has no UPDATE/DELETE on security_audit_logs.
    IF (SELECT count(*) FROM pg_roles WHERE rolname IN ('lifelingo_migrator','lifelingo_app','lifelingo_readonly')) <> 3 THEN
        RAISE EXCEPTION 'T06 FAILED: Expected 3 least-privilege roles';
    END IF;
    IF has_table_privilege('lifelingo_app', 'security_audit_logs', 'UPDATE')
       OR has_table_privilege('lifelingo_app', 'security_audit_logs', 'DELETE') THEN
        RAISE EXCEPTION 'T06 FAILED: lifelingo_app must not have UPDATE/DELETE on security_audit_logs';
    END IF;
    IF NOT has_table_privilege('lifelingo_app', 'security_audit_logs', 'INSERT') THEN
        RAISE EXCEPTION 'T06 FAILED: lifelingo_app must have INSERT on security_audit_logs';
    END IF;
    v_passed := v_passed + 1;

    -- =========================================================================
    -- GROUP 2: AUTH, TOKENS, AUDIT IMMUTABILITY & PLAYER PROFILE (T07-T15)
    -- =========================================================================

    INSERT INTO users (email, username, password_hash, display_name, status, approval_status, password_changed_at)
    VALUES ('alice@example.test', 'alice_v5', '$2a$12$testhash1', 'Alice', 'ACTIVE', 'NOT_REQUIRED', now())
    RETURNING id INTO v_u1;

    INSERT INTO users (email, username, password_hash, display_name, status, approval_status, password_changed_at)
    VALUES ('bob@example.test', 'bob_v5', '$2a$12$testhash2', 'Bob', 'ACTIVE', 'NOT_REQUIRED', now())
    RETURNING id INTO v_u2;

    INSERT INTO users (email, username, password_hash, display_name, status, approval_status, password_changed_at)
    VALUES ('carol@example.test', 'carol_v5', '$2a$12$testhash3', 'Carol', 'ACTIVE', 'NOT_REQUIRED', now())
    RETURNING id INTO v_u3;

    -- T07: Case-insensitive email uniqueness (23505).
    BEGIN
        INSERT INTO users (email, username, password_hash, display_name, status, approval_status, password_changed_at)
        VALUES ('ALICE@Example.Test', 'alice_dup', '$2a$12$x', 'Dup', 'ACTIVE', 'NOT_REQUIRED', now());
        RAISE EXCEPTION 'T07 FAILED: case-insensitive email duplicate allowed';
    EXCEPTION WHEN unique_violation THEN v_passed := v_passed + 1; END;

    -- T08: Case-insensitive username uniqueness (23505).
    BEGIN
        INSERT INTO users (email, username, password_hash, display_name, status, approval_status, password_changed_at)
        VALUES ('alice2@example.test', 'ALICE_V5', '$2a$12$x', 'Dup', 'ACTIVE', 'NOT_REQUIRED', now());
        RAISE EXCEPTION 'T08 FAILED: case-insensitive username duplicate allowed';
    EXCEPTION WHEN unique_violation THEN v_passed := v_passed + 1; END;

    -- T09: External identity pair check (23514).
    BEGIN
        INSERT INTO users (email, username, password_hash, display_name, status, approval_status, password_changed_at, identity_issuer)
        VALUES ('id@example.test', 'id_pair', '$2a$12$x', 'Pair', 'ACTIVE', 'NOT_REQUIRED', now(), 'https://idp.test');
        RAISE EXCEPTION 'T09 FAILED: partial external identity allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- T10: auth_sessions expiry and revoke_reason pairing (23514).
    BEGIN
        INSERT INTO auth_sessions (user_id, last_active_at, expires_at) VALUES (v_u1, now(), now());
        RAISE EXCEPTION 'T10a FAILED: non-positive session lifetime allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO auth_sessions (user_id, last_active_at, expires_at, revoked_at)
        VALUES (v_u1, now(), now() + interval '1 hour', now());
        RAISE EXCEPTION 'T10b FAILED: revoked_at without revoke_reason allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    INSERT INTO auth_sessions (user_id, last_active_at, expires_at)
    VALUES (v_u1, now(), now() + interval '1 day') RETURNING id INTO v_sess1;

    -- T11: refresh_tokens composite parent FK blocks cross-family parent (23503).
    INSERT INTO refresh_tokens (session_id, token_hash, token_family_id, issued_at, expires_at, consumed_at)
    VALUES (v_sess1, decode(repeat('11', 32), 'hex'), 9001, now(), now() + interval '1 day', now())
    RETURNING id INTO v_tok1;
    BEGIN
        INSERT INTO refresh_tokens (session_id, token_hash, token_family_id, parent_token_id, issued_at, expires_at)
        VALUES (v_sess1, decode(repeat('22', 32), 'hex'), 9002, v_tok1, now(), now() + interval '1 day');
        RAISE EXCEPTION 'T11 FAILED: cross-family refresh token parent allowed';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    -- T12: refresh_tokens_one_active allows one active, rejects second active (23505).
    INSERT INTO refresh_tokens (session_id, token_hash, token_family_id, parent_token_id, issued_at, expires_at)
    VALUES (v_sess1, decode(repeat('33', 32), 'hex'), 9001, v_tok1, now(), now() + interval '1 day')
    RETURNING id INTO v_tok2;
    BEGIN
        INSERT INTO refresh_tokens (session_id, token_hash, token_family_id, issued_at, expires_at)
        VALUES (v_sess1, decode(repeat('44', 32), 'hex'), 9001, now(), now() + interval '1 day');
        RAISE EXCEPTION 'T12 FAILED: second active refresh token allowed';
    EXCEPTION WHEN unique_violation THEN v_passed := v_passed + 1; END;

    -- T13 & T14: security_audit_logs append-only immutability (42501).
    INSERT INTO security_audit_logs (user_id, actor_user_id, event_type, result)
    VALUES (v_u1, v_u1, 'LOGIN_SUCCESS', 'SUCCESS') RETURNING id INTO v_audit1;
    BEGIN
        DELETE FROM security_audit_logs WHERE id = v_audit1;
        RAISE EXCEPTION 'T13 FAILED: audit log DELETE allowed';
    EXCEPTION WHEN insufficient_privilege THEN v_passed := v_passed + 1; END;
    BEGIN
        UPDATE security_audit_logs SET result = 'FAILURE' WHERE id = v_audit1;
        RAISE EXCEPTION 'T14 FAILED: audit log UPDATE tampering allowed';
    EXCEPTION WHEN insufficient_privilege THEN v_passed := v_passed + 1; END;

    -- T15: player_profiles 1:1, nonnegative XP, valid English level.
    INSERT INTO player_profiles (user_id, english_level, total_xp, preferred_language)
    VALUES (v_u1, 'B1', 100, 'en-US');
    INSERT INTO player_profiles (user_id, english_level, total_xp, preferred_language)
    VALUES (v_u2, 'A2', 0, 'vi-VN');
    BEGIN
        INSERT INTO player_profiles (user_id, english_level, total_xp) VALUES (v_u1, 'A1', 0);
        RAISE EXCEPTION 'T15a FAILED: duplicate player_profiles per user allowed';
    EXCEPTION WHEN unique_violation THEN NULL; END;
    BEGIN
        UPDATE player_profiles SET total_xp = -5 WHERE user_id = v_u1;
        RAISE EXCEPTION 'T15b FAILED: negative total_xp allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        UPDATE player_profiles SET english_level = 'Z9' WHERE user_id = v_u1;
        RAISE EXCEPTION 'T15c FAILED: invalid english_level allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- =========================================================================
    -- BASE WORLD / ASSET / SCENE FIXTURES
    -- =========================================================================
    INSERT INTO asset_categories (code, name) VALUES ('MODELS', '3D Models') RETURNING id INTO v_asset_cat;
    INSERT INTO assets (category_id, code, name, asset_type, uri)
    VALUES (v_asset_cat, 'CHAR_BARISTA', 'Barista GLB', 'GLB', '/assets/barista.glb') RETURNING id INTO v_asset_glb;
    INSERT INTO assets (category_id, code, name, asset_type, uri)
    VALUES (v_asset_cat, 'ANIM_WAVE', 'Wave Anim', 'ANIMATION', '/assets/wave.glb') RETURNING id INTO v_asset_anim;

    INSERT INTO worlds (code, name, min_x, min_y, min_z, max_x, max_y, max_z, spawn_x, spawn_y, spawn_z)
    VALUES ('WORLD_MAIN', 'Main City', -500, -10, -500, 500, 200, 500, 0, 0, 0) RETURNING id INTO v_w1;
    INSERT INTO worlds (code, name, min_x, min_y, min_z, max_x, max_y, max_z, spawn_x, spawn_y, spawn_z)
    VALUES ('WORLD_ALT', 'Alt City', -500, -10, -500, 500, 200, 500, 0, 0, 0) RETURNING id INTO v_w2;

    INSERT INTO world_zones (world_id, code, name, zone_type, chunk_x, chunk_z, center_x, center_y, center_z, width, depth)
    VALUES (v_w1, 'Z_CAFE', 'Cafe District', 'COMMERCIAL', 0, 0, 0, 0, 0, 100, 100) RETURNING id INTO v_wz1;
    INSERT INTO world_zones (world_id, code, name, zone_type, chunk_x, chunk_z, center_x, center_y, center_z, width, depth)
    VALUES (v_w2, 'Z_ALT', 'Alt District', 'COMMERCIAL', 1, 1, 100, 0, 100, 100, 100) RETURNING id INTO v_wz2;

    INSERT INTO building_types (code, name) VALUES ('CAFE', 'Coffee Shop') RETURNING id INTO v_bt1;

    INSERT INTO buildings (world_id, zone_id, building_type_id, code, display_name, width, depth, height, facing_side, footprint_rear_z, pos_x, pos_y, pos_z)
    VALUES (v_w1, v_wz1, v_bt1, 'BLDG_JUNIPER', 'Juniper Coffee', 12, 10, 4, 1, -5, 10, 0, 10) RETURNING id INTO v_b1;
    INSERT INTO buildings (world_id, zone_id, building_type_id, code, display_name, width, depth, height, facing_side, footprint_rear_z, pos_x, pos_y, pos_z)
    VALUES (v_w2, v_wz2, v_bt1, 'BLDG_ALT', 'Alt Coffee', 12, 10, 4, 1, -5, 10, 0, 10) RETURNING id INTO v_b2;

    INSERT INTO building_floors (building_id, code, name, floor_number, elevation_y, ceiling_height)
    VALUES (v_b1, 'F1', 'Ground Floor', 1, 0, 3.5) RETURNING id INTO v_f1;
    INSERT INTO building_floors (building_id, code, name, floor_number, elevation_y, ceiling_height)
    VALUES (v_b2, 'F2_ALT', 'Alt Floor', 2, 0, 3.5) RETURNING id INTO v_f2;

    INSERT INTO scenes (world_id, code, name, scene_type, min_x, min_y, min_z, max_x, max_y, max_z)
    VALUES (v_w1, 'SC_OUTDOOR', 'Main Street', 'OUTDOOR', -100, -5, -100, 100, 50, 100) RETURNING id INTO v_sc_out;
    INSERT INTO scenes (world_id, building_id, floor_id, code, name, scene_type, min_x, min_y, min_z, max_x, max_y, max_z)
    VALUES (v_w1, v_b1, v_f1, 'SC_JUNIPER', 'Juniper Interior', 'INTERIOR_CUSTOM', -10, 0, -10, 10, 4, 10) RETURNING id INTO v_sc1;
    INSERT INTO scenes (world_id, building_id, floor_id, code, name, scene_type, min_x, min_y, min_z, max_x, max_y, max_z)
    VALUES (v_w2, v_b2, v_f2, 'SC_ALT', 'Alt Interior', 'INTERIOR_CUSTOM', -10, 0, -10, 10, 4, 10) RETURNING id INTO v_sc2;

    INSERT INTO scene_zones (scene_id, code, name, zone_type, min_x, min_y, min_z, max_x, max_y, max_z)
    VALUES (v_sc1, 'SZ_COUNTER', 'Counter Area', 'SERVICE', -5, 0, -5, 5, 3, 5) RETURNING id INTO v_sz1;
    INSERT INTO scene_zones (scene_id, code, name, zone_type, min_x, min_y, min_z, max_x, max_y, max_z)
    VALUES (v_sc2, 'SZ_ALT', 'Alt Area', 'SERVICE', -5, 0, -5, 5, 3, 5) RETURNING id INTO v_sz2;

    INSERT INTO spawn_points (scene_id, code, spawn_type, pos_x, pos_y, pos_z)
    VALUES (v_sc1, 'SP_ENTRY', 'PLAYER_ENTRY', 0, 0, 4) RETURNING id INTO v_sp_player1;
    INSERT INTO spawn_points (scene_id, code, spawn_type, pos_x, pos_y, pos_z)
    VALUES (v_sc1, 'SP_BARISTA', 'NPC_SPAWN', 0, 0, -2) RETURNING id INTO v_sp_npc1;
    INSERT INTO spawn_points (scene_id, code, spawn_type, pos_x, pos_y, pos_z)
    VALUES (v_sc2, 'SP_ALT_NPC', 'NPC_SPAWN', 0, 0, -2) RETURNING id INTO v_sp_npc2;

    -- =========================================================================
    -- GROUP 3: 3D DATA TYPES, FINITE FLOATS & BOUNDING BOXES (T16-T18)
    -- =========================================================================

    -- T16: Reject NaN and Infinity in 3D coordinates (23514).
    BEGIN
        INSERT INTO spawn_points (scene_id, code, spawn_type, pos_x, pos_y, pos_z)
        VALUES (v_sc1, 'SP_NAN', 'PLAYER_ENTRY', 'NaN'::float8, 0, 0);
        RAISE EXCEPTION 'T16a FAILED: NaN coordinate allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO spawn_points (scene_id, code, spawn_type, pos_x, pos_y, pos_z)
        VALUES (v_sc1, 'SP_INF', 'PLAYER_ENTRY', 'Infinity'::float8, 0, 0);
        RAISE EXCEPTION 'T16b FAILED: +Infinity coordinate allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO spawn_points (scene_id, code, spawn_type, pos_x, pos_y, pos_z)
        VALUES (v_sc1, 'SP_NINF', 'PLAYER_ENTRY', '-Infinity'::float8, 0, 0);
        RAISE EXCEPTION 'T16c FAILED: -Infinity coordinate allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- T17: Reject inverted bounding box (23514).
    BEGIN
        INSERT INTO scene_zones (scene_id, code, name, zone_type, min_x, min_y, min_z, max_x, max_y, max_z)
        VALUES (v_sc1, 'SZ_BAD', 'Bad Box', 'SERVICE', 5, 0, 0, 5, 3, 5);
        RAISE EXCEPTION 'T17 FAILED: inverted/empty bounding box allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- T18: Reject non-positive dimensions/scales/radii (23514).
    BEGIN
        INSERT INTO building_floors (building_id, code, name, floor_number, elevation_y, ceiling_height)
        VALUES (v_b1, 'F_BAD', 'Bad Floor', 9, 0, 0);
        RAISE EXCEPTION 'T18a FAILED: zero ceiling_height allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO spawn_points (scene_id, code, spawn_type, pos_x, pos_y, pos_z, scale_x)
        VALUES (v_sc1, 'SP_BADSCALE', 'PLAYER_ENTRY', 0, 0, 0, -1);
        RAISE EXCEPTION 'T18b FAILED: negative scale allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- =========================================================================
    -- GROUP 4: COMPOSITE OWNERSHIP INTEGRITY — ALL 12 INVARIANTS (T19-T30)
    -- =========================================================================

    -- T19: Building & zone belong to same world (insert + parent reassignment).
    BEGIN
        INSERT INTO buildings (world_id, zone_id, building_type_id, code, display_name, width, depth, facing_side, footprint_rear_z, pos_x, pos_y, pos_z)
        VALUES (v_w1, v_wz2, v_bt1, 'BLDG_XWORLD', 'Bad', 5, 5, 1, -2, 0, 0, 0);
        RAISE EXCEPTION 'T19a FAILED: cross-world building/zone insert allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        UPDATE world_zones SET world_id = v_w2 WHERE id = v_wz1;
        RAISE EXCEPTION 'T19b FAILED: parent world_zones reassignment allowed';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    -- T20: Scene & building belong to same world (insert + parent reassignment).
    BEGIN
        INSERT INTO scenes (world_id, building_id, code, name, scene_type, min_x, min_y, min_z, max_x, max_y, max_z)
        VALUES (v_w1, v_b2, 'SC_XWORLD', 'Bad', 'INTERIOR_GLB', -5, 0, -5, 5, 3, 5);
        RAISE EXCEPTION 'T20a FAILED: cross-world scene/building allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        UPDATE buildings SET world_id = v_w2 WHERE id = v_b1;
        RAISE EXCEPTION 'T20b FAILED: parent building world reassignment allowed';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    -- T21: Scene floor belongs to same building + floor requires building.
    BEGIN
        INSERT INTO scenes (world_id, building_id, floor_id, code, name, scene_type, min_x, min_y, min_z, max_x, max_y, max_z)
        VALUES (v_w1, v_b1, v_f2, 'SC_XFLOOR', 'Bad', 'INTERIOR_GLB', -5, 0, -5, 5, 3, 5);
        RAISE EXCEPTION 'T21a FAILED: cross-building scene floor allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        INSERT INTO scenes (world_id, building_id, floor_id, code, name, scene_type, min_x, min_y, min_z, max_x, max_y, max_z)
        VALUES (v_w1, NULL, v_f1, 'SC_NULLBLDG_FLOOR', 'Bad', 'OUTDOOR', -5, 0, -5, 5, 3, 5);
        RAISE EXCEPTION 'T21b FAILED: floor without building allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        UPDATE building_floors SET building_id = v_b2 WHERE id = v_f1;
        RAISE EXCEPTION 'T21c FAILED: parent floor building reassignment allowed';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    -- T22: Entrance floor belongs to same building; entrance target spawn belongs to target scene.
    INSERT INTO building_entrances (building_id, floor_id, code, name, pos_x, pos_y, pos_z, trigger_radius, target_scene_id, target_spawn_point_id)
    VALUES (v_b1, v_f1, 'ENT_MAIN', 'Front Door', 0, 0, 5, 2.0, v_sc1, v_sp_player1);
    BEGIN
        INSERT INTO building_entrances (building_id, floor_id, code, name, pos_x, pos_y, pos_z, trigger_radius)
        VALUES (v_b1, v_f2, 'ENT_BADFL', 'Bad Floor', 0, 0, 5, 2.0);
        RAISE EXCEPTION 'T22a FAILED: cross-building entrance floor allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        INSERT INTO building_entrances (building_id, code, name, pos_x, pos_y, pos_z, trigger_radius, target_scene_id, target_spawn_point_id)
        VALUES (v_b1, 'ENT_BADSP', 'Bad Spawn', 0, 0, 5, 2.0, v_sc1, v_sp_npc2);
        RAISE EXCEPTION 'T22b FAILED: cross-scene entrance target spawn allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        INSERT INTO building_entrances (building_id, code, name, pos_x, pos_y, pos_z, trigger_radius, target_scene_id, target_spawn_point_id)
        VALUES (v_b1, 'ENT_NULLSC', 'Null Scene', 0, 0, 5, 2.0, NULL, v_sp_player1);
        RAISE EXCEPTION 'T22c FAILED: entrance spawn without target_scene_id allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- T23: Transition target spawn belongs to destination scene (insert + parent reassignment).
    INSERT INTO scene_transitions (code, transition_type, from_scene_id, to_scene_id, target_spawn_point_id, trigger_x, trigger_y, trigger_z, trigger_radius)
    VALUES ('TR_ENTER_JUNIPER', 'ENTER_BUILDING', v_sc_out, v_sc1, v_sp_player1, 10, 0, 5, 2.0);
    BEGIN
        INSERT INTO scene_transitions (code, transition_type, from_scene_id, to_scene_id, target_spawn_point_id, trigger_x, trigger_y, trigger_z, trigger_radius)
        VALUES ('TR_BAD', 'ENTER_BUILDING', v_sc_out, v_sc1, v_sp_npc2, 10, 0, 5, 2.0);
        RAISE EXCEPTION 'T23a FAILED: cross-scene transition target spawn allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        UPDATE spawn_points SET scene_id = v_sc2 WHERE id = v_sp_player1;
        RAISE EXCEPTION 'T23b FAILED: parent spawn_points scene reassignment allowed';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    -- Object base fixtures for T24-T25 & Group 6.
    INSERT INTO object_categories (code, name) VALUES ('FURNITURE', 'Furniture') RETURNING id INTO v_oc1;
    INSERT INTO object_categories (code, name, parent_category_id) VALUES ('SEATING', 'Seating', v_oc1) RETURNING id INTO v_oc2;
    INSERT INTO object_categories (code, name, parent_category_id) VALUES ('CHAIRS', 'Chairs', v_oc2) RETURNING id INTO v_oc3;
    INSERT INTO object_definitions (category_id, asset_id, code, name) VALUES (v_oc3, v_asset_glb, 'DEF_CHAIR', 'Cafe Chair') RETURNING id INTO v_od1;
    INSERT INTO object_instances (object_definition_id, scene_id, scene_zone_id, code, name, coordinate_space, pos_x, pos_y, pos_z)
    VALUES (v_od1, v_sc1, v_sz1, 'OBJ_TABLE_1', 'Table 1', 'SCENE', 1, 0, 1) RETURNING id INTO v_oi1;
    INSERT INTO object_instances (object_definition_id, scene_id, parent_instance_id, code, name, coordinate_space, pos_x, pos_y, pos_z)
    VALUES (v_od1, v_sc1, v_oi1, 'OBJ_CUP_1', 'Cup 1', 'LOCAL', 0, 0.8, 0) RETURNING id INTO v_oi2;
    INSERT INTO object_instances (object_definition_id, scene_id, code, name, coordinate_space, pos_x, pos_y, pos_z)
    VALUES (v_od1, v_sc2, 'OBJ_ALT_1', 'Alt Table', 'SCENE', 1, 0, 1) RETURNING id INTO v_oi3;

    -- T24: Object instance & scene zone same scene (insert + parent reassignment).
    BEGIN
        INSERT INTO object_instances (object_definition_id, scene_id, scene_zone_id, code, name, coordinate_space, pos_x, pos_y, pos_z)
        VALUES (v_od1, v_sc1, v_sz2, 'OBJ_BADZONE', 'Bad Zone', 'SCENE', 0, 0, 0);
        RAISE EXCEPTION 'T24a FAILED: cross-scene object zone allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        UPDATE scene_zones SET scene_id = v_sc2 WHERE id = v_sz1;
        RAISE EXCEPTION 'T24b FAILED: parent scene_zone reassignment allowed';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    -- T25: Parent & child objects same scene (insert, child reassign, parent reassign).
    BEGIN
        INSERT INTO object_instances (object_definition_id, scene_id, parent_instance_id, code, name, coordinate_space, pos_x, pos_y, pos_z)
        VALUES (v_od1, v_sc1, v_oi3, 'OBJ_BADPARENT', 'Bad Parent', 'LOCAL', 0, 0, 0);
        RAISE EXCEPTION 'T25a FAILED: cross-scene parent object allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        UPDATE object_instances SET scene_id = v_sc2 WHERE id = v_oi2;
        RAISE EXCEPTION 'T25b FAILED: child object scene reassignment allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        UPDATE object_instances SET scene_id = v_sc2, scene_zone_id = NULL WHERE id = v_oi1;
        RAISE EXCEPTION 'T25c FAILED: parent object scene reassignment allowed';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    -- NPC, Conversation & Learning fixtures for T26-T36.
    INSERT INTO npc_roles (role_code, role_name, system_prompt)
    VALUES ('BARISTA', 'Barista', 'You are a friendly barista.') RETURNING id INTO v_role1;
    INSERT INTO npc_roles (role_code, role_name, system_prompt)
    VALUES ('PEDESTRIAN', 'Pedestrian', 'You are walking in the city.') RETURNING id INTO v_role2;

    INSERT INTO npcs (npc_code, npc_type, role_id, scene_id, building_id, spawn_point_id, name, model_asset_id, model_key, interaction_radius)
    VALUES ('NPC_LINA', 'EMPLOYEE', v_role1, v_sc1, v_b1, v_sp_npc1, 'Lina', v_asset_glb, 'barista.glb', 2.5)
    RETURNING id INTO v_npc1;

    -- T31 (inline positive): Pedestrian NPC with NULL building_id & NULL spawn_point_id.
    INSERT INTO npcs (npc_code, npc_type, role_id, scene_id, building_id, spawn_point_id, name, model_key, interaction_radius)
    VALUES ('NPC_WALKER_1', 'PEDESTRIAN', v_role2, v_sc_out, NULL, NULL, 'Alex', 'pedestrian.glb', 2.0)
    RETURNING id INTO v_npc_ped;
    v_passed := v_passed + 1;

    INSERT INTO npc_conversations (npc_id, player_id, started_at, last_activity_at, status, english_level)
    VALUES (v_npc1, v_u1, now(), now(), 'ACTIVE', 'B1') RETURNING id INTO v_conv1;
    INSERT INTO npc_conversations (npc_id, player_id, started_at, last_activity_at, status, english_level)
    VALUES (v_npc1, v_u2, now(), now(), 'ACTIVE', 'A2') RETURNING id INTO v_conv2;

    SELECT message_id, allocated_sequence, was_duplicate INTO v_msg1, v_seq, v_dup
    FROM append_npc_message(v_conv1, 'PLAYER', 'Hi, can I get a latte?', 'client-msg-1');
    IF v_seq <> 1 OR v_dup THEN RAISE EXCEPTION 'append_npc_message failed on msg 1'; END IF;

    SELECT message_id, allocated_sequence, was_duplicate INTO v_msg2, v_seq, v_dup
    FROM append_npc_message(v_conv1, 'NPC', 'Sure! What size would you like?', 'client-msg-2');
    IF v_seq <> 2 OR v_dup THEN RAISE EXCEPTION 'append_npc_message failed on msg 2'; END IF;

    SELECT message_id, allocated_sequence, was_duplicate INTO v_msg_c2, v_seq, v_dup
    FROM append_npc_message(v_conv2, 'PLAYER', 'Hello from Bob');

    INSERT INTO npc_learning_scenarios (role_id, building_id, scenario_code, title, english_level, difficulty)
    VALUES (v_role1, v_b1, 'CAFE_ORDER_A1', 'Order Coffee', 'A1', 'BEGINNER') RETURNING id INTO v_scen1;
    INSERT INTO npc_learning_scenarios (role_id, building_id, scenario_code, title, english_level, difficulty)
    VALUES (v_role2, NULL, 'STREET_DIR_A2', 'Ask Directions', 'A2', 'ELEMENTARY') RETURNING id INTO v_scen2;

    INSERT INTO npc_learning_objectives (scenario_id, objective_code, objective_type, description, sequence_number, xp_reward)
    VALUES (v_scen1, 'OBJ_GREET', 'GREETING', 'Greet the barista politely', 1, 25) RETURNING id INTO v_obj1;
    INSERT INTO npc_learning_objectives (scenario_id, objective_code, objective_type, description, sequence_number, xp_reward)
    VALUES (v_scen2, 'OBJ_ASK', 'QUESTION_ANSWERING', 'Ask for directions', 1, 30) RETURNING id INTO v_obj2;

    INSERT INTO npc_learning_sessions (scenario_id, player_id, conversation_id, started_at, status)
    VALUES (v_scen1, v_u1, v_conv1, now(), 'IN_PROGRESS') RETURNING id INTO v_ls1;

    -- T26: Learning session player owns linked conversation.
    BEGIN
        INSERT INTO npc_learning_sessions (scenario_id, player_id, conversation_id, started_at, status)
        VALUES (v_scen1, v_u2, v_conv1, now(), 'IN_PROGRESS');
        RAISE EXCEPTION 'T26a FAILED: learning session with another player conversation allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        UPDATE npc_conversations SET player_id = v_u3 WHERE id = v_conv1;
        RAISE EXCEPTION 'T26b FAILED: conversation player reassignment allowed';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    -- T27: Learning feedback message belongs to session conversation.
    INSERT INTO npc_learning_feedback (learning_session_id, conversation_id, message_id, feedback_type, original_text, score)
    VALUES (v_ls1, v_conv1, v_msg1, 'GRAMMAR', 'Hi, can I get a latte?', 95);
    BEGIN
        INSERT INTO npc_learning_feedback (learning_session_id, conversation_id, message_id, feedback_type, original_text)
        VALUES (v_ls1, v_conv1, v_msg_c2, 'GRAMMAR', 'Cross conv msg');
        RAISE EXCEPTION 'T27a FAILED: feedback message from another conversation allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        INSERT INTO npc_learning_feedback (learning_session_id, conversation_id, message_id, feedback_type, original_text)
        VALUES (v_ls1, v_conv2, v_msg_c2, 'GRAMMAR', 'Mismatched conv');
        RAISE EXCEPTION 'T27b FAILED: feedback conversation mismatching session allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        INSERT INTO npc_learning_feedback (learning_session_id, conversation_id, message_id, feedback_type, original_text)
        VALUES (v_ls1, NULL, v_msg1, 'GRAMMAR', 'Null conv bypass');
        RAISE EXCEPTION 'T27c FAILED: feedback message with NULL conversation_id allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- T28: Learning objective progress belongs to session scenario & evidence message to session conversation.
    INSERT INTO npc_learning_objective_progress (learning_session_id, scenario_id, objective_id, status)
    VALUES (v_ls1, v_scen1, v_obj1, 'IN_PROGRESS') RETURNING id INTO v_prog1;
    BEGIN
        INSERT INTO npc_learning_objective_progress (learning_session_id, scenario_id, objective_id, status)
        VALUES (v_ls1, v_scen1, v_obj2, 'IN_PROGRESS');
        RAISE EXCEPTION 'T28a FAILED: cross-scenario objective allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        INSERT INTO npc_learning_objective_progress (learning_session_id, scenario_id, objective_id, status)
        VALUES (v_ls1, v_scen1, v_obj1, 'IN_PROGRESS');
        RAISE EXCEPTION 'T28b FAILED: duplicate (session, objective) progress allowed';
    EXCEPTION WHEN unique_violation THEN NULL; END;
    BEGIN
        UPDATE npc_learning_objective_progress
        SET conversation_id = v_conv1, evidence_message_id = v_msg_c2
        WHERE id = v_prog1;
        RAISE EXCEPTION 'T28c FAILED: cross-conversation evidence message allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        UPDATE npc_learning_objective_progress SET status = 'COMPLETED', completed_at = NULL WHERE id = v_prog1;
        RAISE EXCEPTION 'T28d FAILED: COMPLETED without completed_at allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- T29 & T30: NPC schedule routine compatible with NPC role & waypoint in NPC scene.
    INSERT INTO npc_animations (animation_code, animation_name, animation_type, asset_id, asset_key, duration_seconds)
    VALUES ('ANIM_BREW', 'Brewing Coffee', 'WORK', v_asset_anim, 'brew.glb', 4.5) RETURNING id INTO v_anim1;

    INSERT INTO npc_waypoints (scene_id, building_id, waypoint_code, waypoint_type, position_x, position_y, position_z, priority)
    VALUES (v_sc1, v_b1, 'WP_COUNTER_MAIN', 'COUNTER', 0, 0, -2, 1) RETURNING id INTO v_wp1;
    INSERT INTO npc_waypoints (scene_id, building_id, waypoint_code, waypoint_type, position_x, position_y, position_z, priority)
    VALUES (v_sc1, v_b1, 'WP_COUNTER_ALT', 'COUNTER', 2, 0, -2, 5) RETURNING id INTO v_wp2;
    INSERT INTO npc_waypoints (scene_id, building_id, waypoint_code, waypoint_type, position_x, position_y, position_z, priority)
    VALUES (v_sc2, v_b2, 'WP_ALT_COUNTER', 'COUNTER', 0, 0, -2, 1) RETURNING id INTO v_wp3;

    INSERT INTO npc_routines (role_id, routine_code, routine_name) VALUES (v_role1, 'RT_MORNING', 'Morning Shift') RETURNING id INTO v_rt1;
    INSERT INTO npc_routines (role_id, routine_code, routine_name) VALUES (v_role2, 'RT_STROLL', 'City Stroll') RETURNING id INTO v_rt2;

    INSERT INTO npc_schedules (npc_id, role_id, scene_id, routine_id, waypoint_id, animation_id, day_of_week, start_time, end_time, activity)
    VALUES (v_npc1, v_role1, v_sc1, v_rt1, v_wp1, v_anim1, 'MONDAY', '08:00:00', '12:00:00', 'WORKING');

    -- T29: Schedule routine must match NPC role.
    BEGIN
        INSERT INTO npc_schedules (npc_id, role_id, scene_id, routine_id, day_of_week, start_time, end_time, activity)
        VALUES (v_npc1, v_role1, v_sc1, v_rt2, 'TUESDAY', '08:00:00', '12:00:00', 'WORKING');
        RAISE EXCEPTION 'T29a FAILED: cross-role routine in schedule allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        UPDATE npcs SET role_id = v_role2 WHERE id = v_npc1;
        RAISE EXCEPTION 'T29b FAILED: parent NPC role reassignment while scheduled allowed';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    -- T30: Waypoint building matches scene, and schedule waypoint matches NPC scene.
    BEGIN
        INSERT INTO npc_waypoints (scene_id, building_id, waypoint_code, waypoint_type, position_x, position_y, position_z)
        VALUES (v_sc1, v_b2, 'WP_BADBLDG', 'COUNTER', 0, 0, 0);
        RAISE EXCEPTION 'T30a FAILED: waypoint building mismatching scene allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
    BEGIN
        INSERT INTO npc_schedules (npc_id, role_id, scene_id, waypoint_id, day_of_week, start_time, end_time, activity)
        VALUES (v_npc1, v_role1, v_sc1, v_wp3, 'WEDNESDAY', '08:00:00', '12:00:00', 'WORKING');
        RAISE EXCEPTION 'T30b FAILED: cross-scene schedule waypoint allowed';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    -- =========================================================================
    -- GROUP 5: NPC SPAWN TYPE, ROUTINES, WAYPOINT RESOLUTION, BEHAVIORS, SCHEDULES (T32-T36)
    -- =========================================================================

    -- T32: NPC spawn_point_id must be NPC_SPAWN (and cannot flip type while referenced).
    BEGIN
        INSERT INTO npcs (npc_code, npc_type, role_id, scene_id, building_id, spawn_point_id, name, model_key, interaction_radius)
        VALUES ('NPC_BADSP', 'EMPLOYEE', v_role1, v_sc1, v_b1, v_sp_player1, 'Bad Spawn', 'b.glb', 2.0);
        RAISE EXCEPTION 'T32a FAILED: PLAYER_ENTRY assigned to NPC spawn_point_id';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        UPDATE spawn_points SET spawn_type = 'PLAYER_ENTRY' WHERE id = v_sp_npc1;
        RAISE EXCEPTION 'T32b FAILED: referenced NPC_SPAWN flipped to PLAYER_ENTRY';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- T33: Routine steps use logical waypoint_selector & unique sequence_number.
    INSERT INTO npc_routine_steps (routine_id, sequence_number, activity, duration_seconds, waypoint_selector, waypoint_tag, animation_id)
    VALUES (v_rt1, 1, 'WORKING', 300, 'COUNTER', 'WP_COUNTER_MAIN', v_anim1);
    BEGIN
        INSERT INTO npc_routine_steps (routine_id, sequence_number, activity, duration_seconds, waypoint_selector)
        VALUES (v_rt1, 1, 'SERVING', 120, 'SERVING_AREA');
        RAISE EXCEPTION 'T33 FAILED: duplicate routine step sequence allowed';
    EXCEPTION WHEN unique_violation THEN v_passed := v_passed + 1; END;

    -- T34: Deterministic waypoint resolution (priority, tag, missing).
    SELECT resolve_npc_waypoint(v_sc1, 'COUNTER', NULL) INTO v_resolved_wp;
    IF v_resolved_wp <> v_wp1 THEN RAISE EXCEPTION 'T34a FAILED: priority resolution mismatch'; END IF;
    SELECT resolve_npc_waypoint(v_sc1, 'COUNTER', 'WP_COUNTER_ALT') INTO v_resolved_wp;
    IF v_resolved_wp <> v_wp2 THEN RAISE EXCEPTION 'T34b FAILED: tag resolution mismatch'; END IF;
    SELECT resolve_npc_waypoint(v_sc1, 'BREAK_AREA', NULL) INTO v_resolved_wp;
    IF v_resolved_wp IS NOT NULL THEN RAISE EXCEPTION 'T34c FAILED: missing waypoint did not return NULL'; END IF;
    v_passed := v_passed + 1;

    -- T35: NPC behaviors enforce XOR action/routine target and same-role ownership.
    INSERT INTO npc_actions (role_id, action_code, action_name) VALUES (v_role1, 'MAKE_COFFEE', 'Make Coffee') RETURNING id INTO v_act1;
    INSERT INTO npc_actions (role_id, action_code, action_name) VALUES (v_role2, 'WAVE_HI', 'Wave Hi') RETURNING id INTO v_act2;
    INSERT INTO npc_behaviors (role_id, behavior_code, behavior_name, trigger_type, target_action_id)
    VALUES (v_role1, 'BEH_GREET', 'Greet Customer', 'PLAYER_ENTER_RADIUS', v_act1);
    BEGIN
        INSERT INTO npc_behaviors (role_id, behavior_code, behavior_name, trigger_type, target_action_id, target_routine_id)
        VALUES (v_role1, 'BEH_BOTH', 'Both Targets', 'PLAYER_INTERACT', v_act1, v_rt1);
        RAISE EXCEPTION 'T35a FAILED: behavior with both action and routine allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO npc_behaviors (role_id, behavior_code, behavior_name, trigger_type, target_action_id)
        VALUES (v_role1, 'BEH_XROLE', 'Cross Role', 'PLAYER_INTERACT', v_act2);
        RAISE EXCEPTION 'T35b FAILED: cross-role behavior target allowed';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    -- T36: Schedule time order, adjacent shift allowed, overlapping active rejected (23P01), inactive allowed.
    BEGIN
        INSERT INTO npc_schedules (npc_id, role_id, scene_id, day_of_week, start_time, end_time, activity)
        VALUES (v_npc1, v_role1, v_sc1, 'THURSDAY', '14:00:00', '14:00:00', 'WORKING');
        RAISE EXCEPTION 'T36a FAILED: zero-length schedule allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    -- Adjacent 12:00-16:00 on MONDAY (touches 08:00-12:00 at 12:00) MUST succeed.
    INSERT INTO npc_schedules (npc_id, role_id, scene_id, day_of_week, start_time, end_time, activity)
    VALUES (v_npc1, v_role1, v_sc1, 'MONDAY', '12:00:00', '16:00:00', 'SERVING');
    -- Overlapping inactive shift MUST succeed.
    INSERT INTO npc_schedules (npc_id, role_id, scene_id, day_of_week, start_time, end_time, activity, is_active)
    VALUES (v_npc1, v_role1, v_sc1, 'MONDAY', '10:00:00', '14:00:00', 'BREAK', false);
    -- Overlapping active shift MUST fail with exclusion_violation (23P01).
    BEGIN
        INSERT INTO npc_schedules (npc_id, role_id, scene_id, day_of_week, start_time, end_time, activity, is_active)
        VALUES (v_npc1, v_role1, v_sc1, 'MONDAY', '11:00:00', '13:00:00', 'BREAK', true);
        RAISE EXCEPTION 'T36b FAILED: overlapping active schedule allowed';
    EXCEPTION WHEN exclusion_violation THEN v_passed := v_passed + 1; END;

    -- =========================================================================
    -- GROUP 6: OBJECT ARCHITECTURE (T37-T41)
    -- =========================================================================

    -- T37: object_categories multi-hop cycle rejected (23514).
    BEGIN
        UPDATE object_categories SET parent_category_id = v_oc3 WHERE id = v_oc1;
        RAISE EXCEPTION 'T37 FAILED: 3-node category cycle allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- T38: object_instances multi-hop cycle rejected & LOCAL coordinate rule enforced (23514).
    BEGIN
        UPDATE object_instances SET parent_instance_id = v_oi2, coordinate_space = 'LOCAL' WHERE id = v_oi1;
        RAISE EXCEPTION 'T38a FAILED: 2-node object instance cycle allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO object_instances (object_definition_id, scene_id, parent_instance_id, code, name, coordinate_space, pos_x, pos_y, pos_z)
        VALUES (v_od1, v_sc1, v_oi1, 'OBJ_BADSPACE', 'Bad Space', 'SCENE', 0, 0, 0);
        RAISE EXCEPTION 'T38b FAILED: child object with SCENE coordinate_space allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- T39: object_components JSONB schema validation (23514).
    INSERT INTO object_components (object_definition_id, component_type, schema_version, config)
    VALUES (v_od1, 'COLLIDER', 1, '{"shape":"BOX","size":[1,1,1]}'::jsonb);
    BEGIN
        INSERT INTO object_components (object_definition_id, component_type, schema_version, config)
        VALUES (v_od1, 'SEAT', 1, '{"capacity":0}'::jsonb);
        RAISE EXCEPTION 'T39a FAILED: SEAT with capacity=0 allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        UPDATE object_components SET config = '{"shape":"TRIANGLE"}'::jsonb
        WHERE object_definition_id = v_od1 AND component_type = 'COLLIDER';
        RAISE EXCEPTION 'T39b FAILED: invalid COLLIDER shape allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- T40: object_interactions XOR target, unique per target+action, scenario FK.
    INSERT INTO interaction_definitions (code, display_name, action_type, default_radius)
    VALUES ('SIT_CHAIR', 'Sit', 'SIT', 1.5) RETURNING id INTO v_idef1;
    INSERT INTO object_interactions (interaction_definition_id, object_definition_id, learning_scenario_id, xp_reward)
    VALUES (v_idef1, v_od1, v_scen1, 5);
    BEGIN
        INSERT INTO object_interactions (interaction_definition_id, object_definition_id, object_instance_id)
        VALUES (v_idef1, v_od1, v_oi1);
        RAISE EXCEPTION 'T40a FAILED: interaction with both definition and instance allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO object_interactions (interaction_definition_id, object_definition_id)
        VALUES (v_idef1, v_od1);
        RAISE EXCEPTION 'T40b FAILED: duplicate (def, action) interaction allowed';
    EXCEPTION WHEN unique_violation THEN NULL; END;
    BEGIN
        INSERT INTO object_interactions (interaction_definition_id, object_instance_id, learning_scenario_id)
        VALUES (v_idef1, v_oi1, 999999999);
        RAISE EXCEPTION 'T40c FAILED: dangling learning_scenario_id allowed';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    -- T41: object_states scope-owner pairing and scope-aware uniqueness.
    INSERT INTO object_states (object_instance_id, state_scope, player_id, state_payload)
    VALUES (v_oi1, 'PERSISTENT_WORLD', NULL, '{"open":true}'::jsonb);
    INSERT INTO object_states (object_instance_id, state_scope, player_id, state_payload)
    VALUES (v_oi1, 'PLAYER_SCOPED', v_u1, '{"inspected":true}'::jsonb);
    BEGIN
        INSERT INTO object_states (object_instance_id, state_scope, player_id, state_payload)
        VALUES (v_oi1, 'PLAYER_SCOPED', NULL, '{}'::jsonb);
        RAISE EXCEPTION 'T41a FAILED: PLAYER_SCOPED without player_id allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO object_states (object_instance_id, state_scope, player_id, state_payload)
        VALUES (v_oi1, 'SHARED_RUNTIME', v_u1, '{}'::jsonb);
        RAISE EXCEPTION 'T41b FAILED: SHARED_RUNTIME with player_id allowed';
    EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN
        INSERT INTO object_states (object_instance_id, state_scope, player_id, state_payload)
        VALUES (v_oi1, 'PERSISTENT_WORLD', NULL, '{"open":false}'::jsonb);
        RAISE EXCEPTION 'T41c FAILED: duplicate shared object_state allowed';
    EXCEPTION WHEN unique_violation THEN NULL; END;
    BEGIN
        INSERT INTO object_states (object_instance_id, state_scope, player_id, state_payload)
        VALUES (v_oi1, 'PLAYER_SCOPED', v_u1, '{"inspected":false}'::jsonb);
        RAISE EXCEPTION 'T41d FAILED: duplicate player-scoped object_state allowed';
    EXCEPTION WHEN unique_violation THEN v_passed := v_passed + 1; END;

    -- =========================================================================
    -- GROUP 7: CONVERSATION, MEMORY, ALLOCATORS & DELETION PROTECTION (T42-T46)
    -- =========================================================================

    -- T42: One active conversation per (player, npc).
    BEGIN
        INSERT INTO npc_conversations (npc_id, player_id, started_at, last_activity_at, status)
        VALUES (v_npc1, v_u1, now(), now(), 'ACTIVE');
        RAISE EXCEPTION 'T42 FAILED: second ACTIVE conversation for same (player, npc) allowed';
    EXCEPTION WHEN unique_violation THEN v_passed := v_passed + 1; END;

    -- T43: append_npc_message idempotent replay & rejects ended conversation.
    SELECT message_id, allocated_sequence, was_duplicate INTO v_msg1, v_seq, v_dup
    FROM append_npc_message(v_conv1, 'PLAYER', 'Hi, can I get a latte?', 'client-msg-1');
    IF NOT v_dup OR v_seq <> 1 THEN
        RAISE EXCEPTION 'T43a FAILED: idempotent replay did not return existing message';
    END IF;
    UPDATE npc_conversations SET status = 'COMPLETED', ended_at = now() WHERE id = v_conv2;
    BEGIN
        PERFORM append_npc_message(v_conv2, 'PLAYER', 'Too late');
        RAISE EXCEPTION 'T43b FAILED: append to COMPLETED conversation allowed';
    EXCEPTION WHEN object_not_in_prerequisite_state THEN v_passed := v_passed + 1; END;

    -- T44: complete_learning_objective_and_award_xp awards XP exactly once.
    SELECT xp_granted, new_total_xp INTO v_xp_granted, v_total_xp
    FROM complete_learning_objective_and_award_xp(v_prog1, 90, v_msg1, NULL);
    IF v_xp_granted <> 25 OR v_total_xp <> 125 THEN
        RAISE EXCEPTION 'T44a FAILED: expected xp_granted=25, total=125 (got %, %)', v_xp_granted, v_total_xp;
    END IF;
    SELECT xp_granted, new_total_xp INTO v_xp_granted, v_total_xp
    FROM complete_learning_objective_and_award_xp(v_prog1, 90, v_msg1, NULL);
    IF v_xp_granted <> 0 OR v_total_xp <> 125 THEN
        RAISE EXCEPTION 'T44b FAILED: retry double-awarded XP (got %, %)', v_xp_granted, v_total_xp;
    END IF;
    v_passed := v_passed + 1;

    -- T45: npc_memories expiry validation (23514).
    INSERT INTO npc_player_relationships (npc_id, player_id, familiarity_score, interaction_count, first_interaction_at, last_interaction_at)
    VALUES (v_npc1, v_u1, 20, 1, now(), now()) RETURNING id INTO v_rel1;
    BEGIN
        INSERT INTO npc_memories (relationship_id, memory_type, memory_content, importance, expires_at)
        VALUES (v_rel1, 'PREFERENCE', 'Likes oat milk', 3, now() - interval '1 minute');
        RAISE EXCEPTION 'T45 FAILED: memory with expires_at <= created_at allowed';
    EXCEPTION WHEN check_violation THEN v_passed := v_passed + 1; END;

    -- T46: ON DELETE RESTRICT protects conversation/learning history from user hard-delete (23503).
    BEGIN
        DELETE FROM users WHERE id = v_u1;
        RAISE EXCEPTION 'T46 FAILED: deleting user with conversation/learning history was not blocked';
    EXCEPTION WHEN foreign_key_violation THEN v_passed := v_passed + 1; END;

    RAISE NOTICE 'LIFELINGO_V5_VALIDATION_SUMMARY: % / 46 test groups PASSED (0 failed)', v_passed;
    IF v_passed <> 46 THEN
        RAISE EXCEPTION 'Expected 46 passed test groups, got %', v_passed;
    END IF;
END
$$;

ROLLBACK;
