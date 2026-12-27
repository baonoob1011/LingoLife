-- LifeLingo V6.1 validation checks.
-- Run only after V6.1 DBML DDL, constraints, seed, and baseline world rows against a
-- disposable PostgreSQL database. Never point this file at production.
-- This is a smoke suite; concurrency requires the separate two-session file.
\set ON_ERROR_STOP on

BEGIN;

DO $$
DECLARE
    required_table text;
    required_constraint text;
    invalid_count bigint;
BEGIN
    FOREACH required_table IN ARRAY ARRAY[
        'products', 'shop_catalogs', 'shop_catalog_items',
        'product_modifier_groups', 'product_modifiers',
        'vocabularies', 'vocabulary_senses', 'interaction_vocabulary_bindings',
        'player_characters', 'character_appearances', 'cosmetic_items',
        'character_equipment'
    ] LOOP
        IF to_regclass(format('public.%I', required_table)) IS NULL THEN
            RAISE EXCEPTION 'missing V6 table: %', required_table;
        END IF;
    END LOOP;

    SELECT count(*) INTO invalid_count
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname IN (
          'products', 'shop_catalogs', 'shop_catalog_items',
          'product_modifier_groups', 'product_modifiers', 'vocabularies',
          'vocabulary_senses', 'interaction_vocabulary_bindings',
          'player_characters', 'character_appearances', 'cosmetic_items',
          'character_equipment'
      )
      AND NOT c.convalidated;
    IF invalid_count <> 0 THEN
        RAISE EXCEPTION 'found % unvalidated V6 constraints', invalid_count;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
          AND indexname = 'uk_building_entrances_one_primary'
    ) THEN
        RAISE EXCEPTION 'missing one-primary-entrance partial unique index';
    END IF;

    FOREACH required_constraint IN ARRAY ARRAY[
        'fk_building_entrances_building_world',
        'fk_building_entrances_target_scene_world',
        'fk_object_components_schema_version'
    ] LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conname = required_constraint AND convalidated
        ) THEN
            RAISE EXCEPTION 'missing or unvalidated V6 constraint: %', required_constraint;
        END IF;
    END LOOP;
END;
$$;

-- Expected failure checks execute in nested PL/pgSQL subtransactions.
DO $$
DECLARE
    v_catalog_id bigint;
    v_product_id bigint;
BEGIN
    BEGIN
        INSERT INTO products (created_at, updated_at, version, code, name, status)
        VALUES (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0,
                '__V6_INVALID_STATUS__', 'invalid fixture', 'INVALID');
        RAISE EXCEPTION 'negative test failed: invalid product status was accepted';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;

    BEGIN
        INSERT INTO products (created_at, updated_at, version, code, name, status)
        VALUES (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0,
                '__V6_INVALID_VERSION__', 'invalid fixture', 'ACTIVE');
        UPDATE products SET version = -1 WHERE code = '__V6_INVALID_VERSION__';
        RAISE EXCEPTION 'negative test failed: negative version was accepted';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;

    SELECT c.id, p.id INTO v_catalog_id, v_product_id
    FROM shop_catalogs c
    CROSS JOIN products p
    WHERE NOT EXISTS (
        SELECT 1 FROM shop_catalog_items i
        WHERE i.catalog_id = c.id AND i.product_id = p.id
    )
    ORDER BY c.id, p.id
    LIMIT 1;
    IF v_catalog_id IS NULL THEN
        RAISE EXCEPTION 'validation prerequisite failed: no unlisted catalog/product pair for negative-price test';
    ELSE
        BEGIN
            INSERT INTO shop_catalog_items (
                created_at, updated_at, version, catalog_id, product_id,
                unit_price, is_available, display_order
            ) VALUES (
                CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, v_catalog_id,
                v_product_id, -1.00, false, 0
            );
            RAISE EXCEPTION 'negative test failed: negative catalog price was accepted';
        EXCEPTION WHEN check_violation THEN
            NULL;
        END;
    END IF;
END;
$$;

-- Normalized lexical uniqueness and plural collider shape regression checks.
DO $$
DECLARE
    v_definition_id bigint;
    v_building_id bigint;
    v_world_id bigint;
    v_category_id bigint;
BEGIN
    BEGIN
        INSERT INTO vocabularies (
            created_at, updated_at, version, code, lemma, ipa,
            part_of_speech, language_code, status
        ) VALUES (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0,
                  'V6-VALIDATION-LEXEME-A', 'V6ValidationLemma', '/v6/',
                  'NOUN', 'en-US', 'ACTIVE');
        INSERT INTO vocabularies (
            created_at, updated_at, version, code, lemma, ipa,
            part_of_speech, language_code, status
        ) VALUES (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0,
                  'V6-VALIDATION-LEXEME-B', 'v6validationlemma', '/V6/',
                  'NOUN', 'en-US', 'ACTIVE');
        RAISE EXCEPTION 'negative test failed: normalized duplicate vocabulary was accepted';
    EXCEPTION WHEN unique_violation THEN
        NULL;
    END;

    INSERT INTO object_categories (code, name, description)
    VALUES ('V61-VALIDATION-CATEGORY', 'V6.1 validation fixture', 'Rolled back validation fixture')
    RETURNING id INTO v_category_id;
    INSERT INTO object_definitions (code, name, category_id, default_properties)
    VALUES ('V61-VALIDATION-OBJECT', 'V6.1 validation fixture', v_category_id, '{}'::jsonb)
    RETURNING id INTO v_definition_id;
    IF NOT EXISTS (
        SELECT 1 FROM component_schemas
        WHERE component_type = 'COLLIDER' AND schema_version = 1
    ) THEN
        RAISE EXCEPTION 'validation prerequisite failed: missing active COLLIDER schema version 1';
    ELSE
        INSERT INTO object_components (
            created_at, updated_at, component_type, config, is_enabled,
            schema_version, object_definition_id
        ) VALUES (
            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'COLLIDER',
            '{"shapes":[{"shape":"BOX"},{"shape":"CAPSULE"}]}'::jsonb,
            true, 1, v_definition_id
        );
        BEGIN
            UPDATE object_components
            SET config = '{"shapes":[{"shape":"INVALID"}]}'::jsonb
            WHERE object_definition_id = v_definition_id AND component_type = 'COLLIDER';
            RAISE EXCEPTION 'negative test failed: invalid collider shape was accepted';
        EXCEPTION WHEN check_violation THEN
            NULL;
        END;
    END IF;

    SELECT b.id, b.world_id INTO v_building_id, v_world_id
    FROM buildings b
    JOIN building_entrances e ON e.building_id = b.id AND e.is_primary
    ORDER BY b.id
    LIMIT 1;
    IF v_building_id IS NULL THEN
        RAISE EXCEPTION 'validation prerequisite failed: no primary entrance for duplicate-primary test';
    ELSE
        BEGIN
            INSERT INTO building_entrances (
                created_at, updated_at, code, facing_yaw, name, pos_x, pos_y,
                pos_z, is_primary, trigger_radius, building_id, world_id
            ) VALUES (
                CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'V6-VALIDATION-SECOND-PRIMARY',
                0, 'validation duplicate primary', 0, 0, 0, true, 1,
                v_building_id, v_world_id
            );
            RAISE EXCEPTION 'negative test failed: duplicate primary entrance was accepted';
        EXCEPTION WHEN unique_violation THEN
            NULL;
        END;
    END IF;
END;
$$;

-- Seed is deliberately repeatable. Check sample-building coverage when the
-- fixture is expected to include the project's known building codes.
DO $$
DECLARE
    missing_codes text[];
BEGIN
    SELECT array_agg(required.code ORDER BY required.code)
    INTO missing_codes
    FROM (VALUES ('cafe'), ('market'), ('cinema')) required(code)
    WHERE NOT EXISTS (SELECT 1 FROM buildings b WHERE b.code = required.code);
    IF missing_codes IS NOT NULL THEN
        RAISE EXCEPTION 'validation prerequisite failed: sample building codes absent: %', missing_codes;
    END IF;
END;
$$;

-- The nullable composite relationship must reject NULL building ownership for
-- an interior NPC while still allowing an outdoor NPC with NULL/NULL pairing.
DO $$
DECLARE
    v_role_id bigint;
    v_interior_scene_id bigint;
    v_outdoor_scene_id bigint;
BEGIN
    SELECT id INTO v_interior_scene_id
    FROM scenes WHERE building_id IS NOT NULL ORDER BY id LIMIT 1;
    SELECT id INTO v_outdoor_scene_id
    FROM scenes WHERE building_id IS NULL ORDER BY id LIMIT 1;
    IF v_interior_scene_id IS NULL OR v_outdoor_scene_id IS NULL THEN
        RAISE EXCEPTION 'validation prerequisite failed: need both interior and outdoor scenes';
    END IF;

    INSERT INTO npc_roles (role_code, role_name, system_prompt)
    VALUES ('V61-VALIDATION-PAIRING-ROLE', 'V6.1 pairing fixture', 'Validation-only role.')
    RETURNING id INTO v_role_id;

    BEGIN
        INSERT INTO npcs (npc_code, name, model_key, interaction_radius, role_id, scene_id, building_id)
        VALUES ('V61-VALIDATION-INTERIOR-NULL', 'V6.1 invalid pairing', 'validation-only',
                1.0, v_role_id, v_interior_scene_id, NULL);
        RAISE EXCEPTION 'negative test failed: interior NPC with NULL building was accepted';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;

    INSERT INTO npcs (npc_code, name, model_key, interaction_radius, role_id, scene_id, building_id)
    VALUES ('V61-VALIDATION-OUTDOOR-NULL', 'V6.1 outdoor fixture', 'validation-only',
            1.0, v_role_id, v_outdoor_scene_id, NULL);
END;
$$;

-- Query-plan evidence. The disposable schema must contain representative rows;
-- an index scan is not required for tiny fixtures, and this is not a render FPS test.
EXPLAIN (ANALYZE, BUFFERS)
SELECT b.code, b.display_name, c.code AS catalog_code, p.code AS product_code,
       i.unit_price, c.currency
FROM worlds w
JOIN buildings b ON b.world_id = w.id
JOIN shop_catalogs c ON c.building_id = b.id AND c.is_active
JOIN shop_catalog_items i ON i.catalog_id = c.id AND i.is_available
JOIN products p ON p.id = i.product_id AND p.status = 'ACTIVE'
WHERE w.code = 'maple-city' AND b.status = 'ACTIVE'
ORDER BY b.code, c.code, i.display_order, p.code;

-- Sequential idempotency check for message append. Fixtures are transaction-local
-- and rolled back at the end of this validation file.
DO $$
DECLARE
    v_conversation_id bigint;
    v_user_id bigint;
    v_npc_id bigint;
    v_scene_id bigint;
    v_scene_building_id bigint;
    v_role_id bigint;
    v_first record;
    v_second record;
    v_now timestamptz := transaction_timestamp();
BEGIN
    INSERT INTO users (created_at, updated_at, version, cognito_sub, email, status)
    VALUES (v_now, v_now, 0, 'v61-validation-user',
            'v61-validation@example.invalid', 'ACTIVE')
    RETURNING id INTO v_user_id;

    SELECT id INTO v_npc_id FROM npcs ORDER BY id LIMIT 1;
    IF v_npc_id IS NULL THEN
        SELECT id, building_id INTO v_scene_id, v_scene_building_id
        FROM scenes ORDER BY id LIMIT 1;
        IF v_scene_id IS NULL THEN
            RAISE EXCEPTION 'append idempotency validation requires at least one scene';
        END IF;
        INSERT INTO npc_roles (role_code, role_name, system_prompt)
        VALUES ('V61-VALIDATION-ROLE', 'V6.1 validation fixture', 'Validation-only role.')
        RETURNING id INTO v_role_id;
        INSERT INTO npcs (
            npc_code, name, model_key, interaction_radius, role_id, scene_id, building_id
        )
        VALUES ('V61-VALIDATION-NPC', 'V6.1 validation fixture', 'validation-only',
                1.0, v_role_id, v_scene_id, v_scene_building_id)
        RETURNING id INTO v_npc_id;
    END IF;

    INSERT INTO npc_conversations (
        created_at, updated_at, started_at, last_activity_at, npc_id, player_id, status
    ) VALUES (
        v_now, v_now, v_now, v_now,
        v_npc_id, v_user_id, 'ACTIVE'
    ) RETURNING id INTO v_conversation_id;

    SELECT * INTO v_first
    FROM append_npc_message(v_conversation_id, 'PLAYER', 'V6 validation fixture',
                            'v6-validation-idempotency-key', NULL, NULL, NULL);
    SELECT * INTO v_second
    FROM append_npc_message(v_conversation_id, 'PLAYER', 'V6 validation fixture',
                            'v6-validation-idempotency-key', NULL, NULL, NULL);

    IF v_first.message_id <> v_second.message_id
       OR v_first.allocated_sequence <> v_second.allocated_sequence
       OR v_second.was_duplicate IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'append_npc_message idempotency check failed';
    END IF;
END;
$$;

ROLLBACK;
