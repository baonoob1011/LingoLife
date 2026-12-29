-- Run after JPA creates object_definition_translations on a disposable database first.
-- Additive and repeatable: existing object IDs, columns, and foreign keys are untouched.
INSERT INTO languages (language_tag, display_name, native_name, enabled, created_at, updated_at, version)
VALUES ('en', 'English', 'English', true, now(), now(), 0),
       ('en-US', 'English (United States)', 'English (United States)', true, now(), now(), 0),
       ('vi', 'Vietnamese', 'Tiếng Việt', true, now(), now(), 0),
       ('ja', 'Japanese', '日本語', true, now(), now(), 0)
ON CONFLICT (language_tag) DO NOTHING;

INSERT INTO object_definition_translations
    (object_definition_id, language_tag, display_name, description, created_at, updated_at, version)
SELECT id, 'en', name, NULLIF(btrim(description), ''), now(), now(), 0
FROM object_definitions
WHERE NULLIF(btrim(name), '') IS NOT NULL
ON CONFLICT (object_definition_id, language_tag) DO NOTHING;

INSERT INTO object_definition_translations
    (object_definition_id, language_tag, display_name, description, created_at, updated_at, version)
SELECT definition.id, localized.language_tag, localized.display_name, NULL, now(), now(), 0
FROM (VALUES
    ('CAFE_ESPRESSO', 'vi', 'Máy pha cà phê espresso'),
    ('CAFE_ESPRESSO', 'ja', 'エスプレッソマシン'),
    ('CAFE_COFFEE_CUP', 'vi', 'Tách cà phê'),
    ('CAFE_COFFEE_CUP', 'ja', 'コーヒーカップ'),
    ('CAFE_MENU_BOARD', 'vi', 'Bảng thực đơn'),
    ('CAFE_MENU_BOARD', 'ja', 'メニューボード'),
    ('CAFE_COUNTER', 'vi', 'Quầy gọi món'),
    ('CAFE_REFRIGERATOR', 'vi', 'Tủ lạnh')
) AS localized(code, language_tag, display_name)
JOIN object_definitions definition ON definition.code = localized.code
ON CONFLICT (object_definition_id, language_tag) DO NOTHING;

INSERT INTO vocabulary_translations
    (sense_id, language_code, translated_text, is_preferred, note, created_at, updated_at, version)
SELECT sense.id, 'ja', localized.translation, true, NULL, now(), now(), 0
FROM (VALUES
    ('espresso machine', 'エスプレッソマシン'),
    ('coffee cup', 'コーヒーカップ'),
    ('menu board', 'メニューボード')
) AS localized(normalized_term, translation)
JOIN vocabulary_terms term ON term.normalized_term = localized.normalized_term AND term.language_code = 'en-US'
JOIN vocabulary_senses sense ON sense.term_id = term.id AND sense.sense_code = 'GENERAL'
ON CONFLICT (sense_id, language_code, translated_text) DO NOTHING;

-- Compare coverage before retiring any legacy display columns:
-- SELECT count(*) FROM object_definitions;
-- SELECT count(*) FROM object_definition_translations WHERE language_tag = 'en';
