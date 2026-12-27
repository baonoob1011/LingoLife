-- Test-only V6 catalog fixture. Run only in the disposable validation database.
-- It uses the existing maple-city building codes cafe, market (GS25) and cinema and
-- never creates or moves buildings. The example data is not production menu data.
\set ON_ERROR_STOP on

BEGIN;

INSERT INTO products (created_at, updated_at, version, code, name, description, status)
VALUES
    (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, 'V6-TEST-AMERICANO', 'Americano', 'Catalog fixture', 'ACTIVE'),
    (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, 'V6-TEST-WATER', 'Spring Water (16 oz)', 'Disposable catalog fixture', 'ACTIVE'),
    (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, 'V6-TEST-CINEMA-TICKET', 'Matinee Movie Ticket', 'Disposable catalog fixture', 'ACTIVE')
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    status = EXCLUDED.status,
    updated_at = CURRENT_TIMESTAMP;

INSERT INTO shop_catalogs (
    created_at, updated_at, version, building_id, code, name, currency, is_active
)
SELECT CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, b.id, fixture.catalog_code,
       fixture.catalog_name, 'USD', true
FROM (VALUES
    ('cafe', 'DRINKS', 'Juniper Coffee test fixture'),
    ('market', 'CONVENIENCE', 'GS25 test fixture'),
    ('cinema', 'TICKETS', 'CGV test fixture')
) AS fixture(building_code, catalog_code, catalog_name)
JOIN buildings b ON b.code = fixture.building_code
ON CONFLICT (building_id, code) DO UPDATE
SET name = EXCLUDED.name,
    currency = EXCLUDED.currency,
    is_active = true,
    updated_at = CURRENT_TIMESTAMP;

INSERT INTO shop_catalog_items (
    created_at, updated_at, version, catalog_id, product_id, unit_price, is_available, display_order
)
SELECT CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, c.id, p.id, fixture.unit_price, true, 0
FROM (VALUES
    ('cafe', 'DRINKS', 'V6-TEST-AMERICANO', 3.75::numeric),
    ('market', 'CONVENIENCE', 'V6-TEST-WATER', 1.75::numeric),
    ('cinema', 'TICKETS', 'V6-TEST-CINEMA-TICKET', 9.00::numeric)
) AS fixture(building_code, catalog_code, product_code, unit_price)
JOIN buildings b ON b.code = fixture.building_code
JOIN shop_catalogs c ON c.building_id = b.id AND c.code = fixture.catalog_code
JOIN products p ON p.code = fixture.product_code
ON CONFLICT (catalog_id, product_id) DO UPDATE
SET unit_price = EXCLUDED.unit_price,
    is_available = true,
    updated_at = CURRENT_TIMESTAMP;

INSERT INTO product_modifier_groups (
    created_at, updated_at, version, catalog_item_id, code, name,
    min_selections, max_selections, display_order
)
SELECT CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, item.id, 'SIZE', 'Size', 1, 1, 0
FROM shop_catalog_items item
JOIN products p ON p.id = item.product_id
JOIN shop_catalogs c ON c.id = item.catalog_id
JOIN buildings b ON b.id = c.building_id
WHERE b.code = 'cafe' AND p.code = 'V6-TEST-AMERICANO'
ON CONFLICT (catalog_item_id, code) DO UPDATE
SET min_selections = EXCLUDED.min_selections,
    max_selections = EXCLUDED.max_selections,
    updated_at = CURRENT_TIMESTAMP;

INSERT INTO product_modifiers (
    created_at, updated_at, version, group_id, code, name, price_delta,
    is_available, display_order
)
SELECT CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, grp.id, fixture.code,
       fixture.name, fixture.price_delta, true, fixture.display_order
FROM product_modifier_groups grp
JOIN shop_catalog_items item ON item.id = grp.catalog_item_id
JOIN products p ON p.id = item.product_id
JOIN shop_catalogs c ON c.id = item.catalog_id
JOIN buildings b ON b.id = c.building_id
CROSS JOIN (VALUES
    ('SMALL', 'Small', -0.50::numeric, 0),
    ('REGULAR', 'Regular', 0.00::numeric, 1),
    ('LARGE', 'Large', 0.75::numeric, 2)
) AS fixture(code, name, price_delta, display_order)
WHERE b.code = 'cafe' AND p.code = 'V6-TEST-AMERICANO' AND grp.code = 'SIZE'
ON CONFLICT (group_id, code) DO UPDATE
SET name = EXCLUDED.name,
    price_delta = EXCLUDED.price_delta,
    is_available = true,
    display_order = EXCLUDED.display_order,
    updated_at = CURRENT_TIMESTAMP;

INSERT INTO vocabularies (
    created_at, updated_at, version, code, lemma, language_code,
    cefr_level, status
)
VALUES
    (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, 'V6-TEST-POLITE-REQUEST', 'Could you please', 'en-US', 'A2', 'ACTIVE'),
    (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, 'V6-TEST-RECEIPT', 'receipt', 'en-US', 'A2', 'ACTIVE')
ON CONFLICT (code) DO UPDATE
SET lemma = EXCLUDED.lemma,
    language_code = EXCLUDED.language_code,
    cefr_level = EXCLUDED.cefr_level,
    status = EXCLUDED.status,
    updated_at = CURRENT_TIMESTAMP;

INSERT INTO vocabulary_senses (
    created_at, updated_at, version, vocabulary_id, sense_number,
    meaning_vi, example_sentence, example_translation_vi, is_active
)
SELECT CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, vocabulary.id, 1,
       fixture.meaning_vi, fixture.example_sentence, fixture.example_translation_vi, true
FROM (VALUES
    ('V6-TEST-POLITE-REQUEST', 'Bạn có thể vui lòng…', 'Could you please show me the menu?', 'Bạn có thể vui lòng cho tôi xem thực đơn không?'),
    ('V6-TEST-RECEIPT', 'Hóa đơn/biên lai', 'Would you like a receipt?', 'Bạn có muốn lấy hóa đơn không?')
) AS fixture(vocabulary_code, meaning_vi, example_sentence, example_translation_vi)
JOIN vocabularies vocabulary ON vocabulary.code = fixture.vocabulary_code
ON CONFLICT (vocabulary_id, sense_number) DO UPDATE
SET meaning_vi = EXCLUDED.meaning_vi,
    example_sentence = EXCLUDED.example_sentence,
    example_translation_vi = EXCLUDED.example_translation_vi,
    is_active = true,
    updated_at = CURRENT_TIMESTAMP;

INSERT INTO component_schemas (
    created_at, updated_at, version, component_type, schema_version, json_schema, is_active
)
VALUES
    (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, 'COLLIDER', 1,
     '{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","oneOf":[{"required":["shape"]},{"required":["shapes"]}],"properties":{"shape":{"enum":["BOX","SPHERE","CAPSULE","MESH"]},"shapes":{"type":"array","minItems":1,"items":{"type":"object","required":["shape"],"properties":{"shape":{"enum":["BOX","SPHERE","CAPSULE","MESH"]}}}}}}'::jsonb, true),
    (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, 'SEAT', 1,
     '{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"capacity":{"type":"integer","minimum":1},"anchors":{"type":"array","items":{"type":"object"}}}}'::jsonb, true),
    (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, 'LIGHT', 1,
     '{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"intensity":{"type":"number","minimum":0}}}'::jsonb, true),
    (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, 'INTERACTABLE', 1,
     '{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"radius":{"type":"number","exclusiveMinimum":0}}}'::jsonb, true)
ON CONFLICT (component_type, schema_version) DO NOTHING;

COMMIT;

