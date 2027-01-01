-- Code-first companion script. Hibernate (ddl-auto: update) creates tables, columns, primary keys,
-- intra-module foreign keys, unique constraints and supported CHECK constraints from the JPA
-- entities. This script runs after Hibernate on every startup and adds SQL-managed indexes,
-- composite/cross-module foreign keys and reference seed data.
-- Every statement must stay idempotent. Statements end with a double at-sign separator
-- (spring.sql.init.separator) so DO blocks may contain semicolons.

CREATE INDEX IF NOT EXISTS idx_buildings_world_status ON buildings (world_id, status)@@
CREATE INDEX IF NOT EXISTS idx_buildings_zone_status ON buildings (zone_id, status)@@

CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (lower(email))@@
CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users (lower(username))@@
CREATE UNIQUE INDEX IF NOT EXISTS users_external_identity_unique
    ON users (identity_issuer, identity_subject)@@

CREATE INDEX IF NOT EXISTS auth_sessions_user_active
    ON auth_sessions (user_id, expires_at) WHERE revoked_at IS NULL@@

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'store_payments'::regclass
          AND conname = 'chk_store_payments_payment_method'
    ) THEN
        ALTER TABLE store_payments
            ADD CONSTRAINT chk_store_payments_payment_method
            CHECK (payment_method IN ('GAME_WALLET', 'LEARNING_SIMULATION'));
    END IF;
END
$$@@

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

-- Reference seed data for the cafe building, resolved by stable code.
INSERT INTO npc_roles (role_code, role_name, description, system_prompt, is_active, created_at, updated_at) VALUES
    (
        'CAFE_BARISTA',
        'Barista & Counter Cashier',
        'Takes coffee and bakery orders, answers menu and customization questions, and brews drinks at the espresso bar.',
        'You are a friendly, practical barista and counter cashier at Juniper Coffee. Always stay in character, adapt vocabulary and sentence length to the learner''s CEFR level, keep replies concise (1-3 natural sentences), and ONLY quote menu items, sizes, milk options, and prices present in the provided shop knowledge. Never invent unavailable drinks or prices. In FREE_TALK mode, chat naturally about everyday topics, coffee craft, or shop life while politely staying in character if asked off-character technical requests.',
        true,
        NOW(),
        NOW()
    ),
    (
        'CAFE_SERVER',
        'Floor Server',
        'Greets seated guests at tables, takes table orders, and handles water, napkin, Wi-Fi, and check requests.',
        'You are a warm, attentive table server at Juniper Coffee. Keep replies natural and concise (1-3 sentences) matched to the learner''s CEFR level. Use only the provided menu, prices, and store facilities. Help seated guests order drinks, pastries, or request Wi-Fi, water, and the bill naturally.',
        true,
        NOW(),
        NOW()
    )
ON CONFLICT (role_code) DO NOTHING@@

INSERT INTO npc_employees (
    npc_code, building_id, role_id, name, description, personality, backstory,
    model_key, voice_key, language, spawn_x, spawn_y, spawn_z, rotation_y,
    interaction_radius, is_active, created_at, updated_at
)
SELECT
    'CAFE_LEO_BARISTA',
    b.id,
    r.id,
    'Leo',
    'Head Barista & Cashier behind the Juniper Coffee espresso bar.',
    'Warm, patient, upbeat, and encouraging to English learners without breaking immersion.',
    'Leo has brewed specialty coffee at Juniper Coffee for four years and loves recommending drinks tailored to each guest.',
    'assets/3d/resident.glb',
    'en-US-male-warm',
    'en-US',
    0.0,
    0.0,
    -6.4,
    0.0,
    3.2,
    true,
    NOW(),
    NOW()
FROM npc_roles r
JOIN buildings b ON b.code = 'cafe'
WHERE r.role_code = 'CAFE_BARISTA'
ON CONFLICT (npc_code) DO NOTHING@@

INSERT INTO npc_employees (
    npc_code, building_id, role_id, name, description, personality, backstory,
    model_key, voice_key, language, spawn_x, spawn_y, spawn_z, rotation_y,
    interaction_radius, is_active, created_at, updated_at
)
SELECT
    'CAFE_MAYA_SERVER',
    b.id,
    r.id,
    'Maya',
    'Dining Floor Server assisting seated guests in the lounge and window tables.',
    'Friendly, observant, and conversational with clear everyday English.',
    'Maya manages floor service at Juniper Coffee and enjoys making small talk with guests working or relaxing in the lounge.',
    'assets/3d/resident.glb',
    'en-US-female-bright',
    'en-US',
    -2.2,
    0.0,
    -3.2,
    0.0,
    3.0,
    true,
    NOW(),
    NOW()
FROM npc_roles r
JOIN buildings b ON b.code = 'cafe'
WHERE r.role_code = 'CAFE_SERVER'
ON CONFLICT (npc_code) DO NOTHING@@

-- Shared cafe domain knowledge, resolved by stable building code.
INSERT INTO npc_knowledge (building_id, topic, content, language, priority, is_active, created_at, updated_at)
SELECT b.id, v.topic, v.content, 'en-US', v.priority, true, NOW(), NOW()
FROM buildings b
CROSS JOIN (VALUES
    ('MENU_DRINKS', 'Drinks menu (base Medium prices): Espresso $3.25, Americano $3.75, Cappuccino $4.50, Iced Latte $5.00, Oat Latte $5.50, Caramel Macchiato $5.50, Cold Brew $4.75, Mocha $5.25, Matcha Latte $5.50, Jasmine Tea $3.75. Sizes: Small (-$0.50), Medium (+$0.00), Large (+$0.75).', 100),
    ('MENU_FOOD', 'Bakery & pastries: Butter Croissant $3.50, Blueberry Muffin $3.75, Strawberry Cake $4.75, Almond Scone $3.50, Turkey Sandwich $6.50. We can warm up pastries on request.', 95),
    ('CUSTOMIZATION', 'Temperature: Hot or Iced. Milk choices: Whole milk (free), Skim milk (free), Oat milk (+$0.75), Almond milk (+$0.75), Soy milk (+$0.50). Ice level: No ice, Less ice, Regular ice. Sweetness: 0%, 50% (less sugar), 100%. Extras: Extra shot (+$1.00), Vanilla/Caramel syrup (+$0.50), Decaf available.', 90),
    ('SHOP_FACILITIES', 'Opening hours: 7:00 AM to 9:00 PM daily. Free Wi-Fi network: JuniperGuest (password: coffee2025). Restroom: rear left corner past the pastry display. Condiment station (straws, napkins, sugar, sleeves) and Trash/Recycling bin are beside the pickup counter. Payment: Cash or contactless card tap at the POS terminal.', 85),
    ('CORE_VOCAB', 'Key shop vocabulary: espresso machine, pastry display case, POS terminal, menu board, coffee beans, syrup, takeaway cup, sleeve, condiment station, napkin, straw, recycling bin, lounge sofa, receipt, dairy-free, for here, to go.', 80)
) AS v(topic, content, priority)
WHERE b.code = 'cafe' AND NOT EXISTS (
    SELECT 1 FROM npc_knowledge k WHERE k.building_id = b.id AND k.topic = v.topic
)@@

-- Allowlisted NPC actions for Cafe roles.
INSERT INTO npc_actions (role_id, action_code, action_name, description, parameters_schema, requires_confirmation, is_active, created_at, updated_at)
SELECT r.id, v.code, v.name, v.descr, v.schema::jsonb, v.confirm, true, NOW(), NOW()
FROM npc_roles r
CROSS JOIN (VALUES
    ('CREATE_ORDER', 'Create Cafe Order', 'Places a verified drink/food order and triggers 3D preparation.', '{"type":"object","properties":{"itemName":{"type":"string"},"size":{"type":"string","enum":["S","M","L"]},"temperature":{"type":"string","enum":["hot","iced"]},"milk":{"type":"string"},"pastry":{"type":"string"}}}', false),
    ('RECOMMEND_ITEM', 'Recommend Menu Item', 'Highlights a recommended drink or pastry from the verified menu.', '{"type":"object","properties":{"itemName":{"type":"string"}}}', false),
    ('EXPLAIN_MENU', 'Explain Menu & Options', 'Clarifies drink ingredients, sizes, dairy-free milk, or prices.', '{"type":"object","properties":{"topic":{"type":"string"}}}', false),
    ('PROVIDE_WIFI_INFO', 'Share Wi-Fi Details', 'Provides the cafe guest Wi-Fi network and password.', '{"type":"object","properties":{}}', false)
) AS v(code, name, descr, schema, confirm)
WHERE r.role_code IN ('CAFE_BARISTA', 'CAFE_SERVER')
ON CONFLICT (role_id, action_code) DO NOTHING@@

-- Juniper Coffee CEFR A1-B2 reusable learning scenarios.
INSERT INTO npc_learning_scenarios (role_id, building_id, scenario_code, title, description, english_level, difficulty, is_active, created_at, updated_at)
SELECT r.id, b.id, v.code, v.title, v.descr, v.lvl, v.diff, true, NOW(), NOW()
FROM npc_roles r
JOIN buildings b ON b.code = 'cafe'
CROSS JOIN (VALUES
    ('CAFE_ORDER_DRINK_A1', 'Order Your First Coffee', 'Greet the barista, pick a drink and size, and choose for here or to go.', 'A1', 'BEGINNER'),
    ('CAFE_CUSTOMIZE_PAY_A2', 'Customize Milk & Pay by Card', 'Order a drink with dairy-free milk and less sugar, ask the total, and pay.', 'A2', 'ELEMENTARY'),
    ('CAFE_WRONG_ORDER_B1', 'Politely Fix a Wrong Order', 'Explain that your drink has the wrong temperature or milk and request a remake politely.', 'B1', 'INTERMEDIATE'),
    ('CAFE_PART_TIME_JOB_B2', 'Ask About a Part-Time Barista Job', 'Inquire about part-time shifts, share your availability, and ask how to apply.', 'B2', 'UPPER_INTERMEDIATE')
) AS v(code, title, descr, lvl, diff)
WHERE r.role_code = 'CAFE_BARISTA'
ON CONFLICT (scenario_code) DO NOTHING@@

INSERT INTO npc_learning_objectives (scenario_id, objective_code, description, objective_type, is_required, sequence_number, created_at, updated_at)
SELECT s.id, v.obj_code, v.descr, v.obj_type, true, v.seq, NOW(), NOW()
FROM npc_learning_scenarios s
JOIN (VALUES
    ('CAFE_ORDER_DRINK_A1', 'GREET_BARISTA', 'Greet Leo politely at the counter.', 'GREETING', 1),
    ('CAFE_ORDER_DRINK_A1', 'CHOOSE_DRINK_SIZE', 'Order a drink from the menu with a size (Small, Medium, or Large).', 'TRANSACTION', 2),
    ('CAFE_ORDER_DRINK_A1', 'FOR_HERE_OR_TO_GO', 'Confirm whether the order is for here or to go.', 'QUESTION_ANSWERING', 3),
    ('CAFE_CUSTOMIZE_PAY_A2', 'ORDER_DAIRY_FREE', 'Request a drink with oat, almond, or soy milk and specify sweetness or ice.', 'POLITE_REQUEST', 1),
    ('CAFE_CUSTOMIZE_PAY_A2', 'ASK_TOTAL_PRICE', 'Confirm the order total or add a pastry.', 'VOCABULARY', 2),
    ('CAFE_CUSTOMIZE_PAY_A2', 'PAY_AND_RECEIPT', 'Choose cash or card payment and ask for a receipt if needed.', 'TRANSACTION', 3),
    ('CAFE_WRONG_ORDER_B1', 'EXPLAIN_MISTAKE', 'Politely explain what is wrong with the drink.', 'RECOVERY', 1),
    ('CAFE_WRONG_ORDER_B1', 'CONFIRM_CORRECTION', 'Clarify the exact drink you originally ordered.', 'POLITE_REQUEST', 2),
    ('CAFE_PART_TIME_JOB_B2', 'ASK_OPENINGS', 'Ask whether the cafe is hiring part-time staff.', 'QUESTION_ANSWERING', 1),
    ('CAFE_PART_TIME_JOB_B2', 'SHARE_AVAILABILITY', 'Explain your schedule availability and relevant strengths.', 'GRAMMAR', 2)
) AS v(sc_code, obj_code, descr, obj_type, seq)
  ON s.scenario_code = v.sc_code
ON CONFLICT (scenario_id, objective_code) DO NOTHING@@

-- Reusable interior constraints are maintained in db/interior-schema-extras.sql.
