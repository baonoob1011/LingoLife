# Juniper Coffee Seed Guide

## Startup path

The existing `VocabularySeedRunner` is the single local/test catalog seed entry point. It runs `db/vocabulary-schema-extras.sql`, `db/seed/juniper-vocabulary-v2.sql`, then `db/seed/cafe/structured-catalog.sql`. It is enabled only for `dev`, `test` and `local` profiles when `app.vocabulary.seed-enabled=true`. The NPC business knowledge is loaded by the existing `NpcBootstrapRunner` from `db/cafe-business-knowledge.json` under the existing `app.bootstrap.enabled` setting.

Use a disposable local database and set `SPRING_PROFILES_ACTIVE=local`, `VOCABULARY_SEED_ENABLED=true`, and `APP_BOOTSTRAP_ENABLED=true` in the Backend run configuration. The first two settings run the catalog/vocabulary seed; the bootstrap setting loads NPC roles, knowledge and assignments. Do not use a production database for seed verification.

## Current seed footprint

- 4 catalog categories, 9 active Juniper products, 18 product translations (`en-US`, `vi-VN`).
- 21 drink size offers across 7 products, with simulated volume values and prices.
- Existing product-specific modifier groups/options remain the source of compatibility; their configured prices are simulated.
- 10 simulated ingredient identities, 20 ingredient translations and 21 product-ingredient links. Every ingredient link has `allergenDisclosureStatus=UNKNOWN`.
- 36 new bilingual knowledge rows: ten business/role topics, seven persisted simulation dialogue stages, and one unknown-question response, each in `en-US` and `vi-VN`; Leo and Maya assignments use the existing roles. Eight older records remain preserved and have no verification state, so they are excluded from current deterministic retrieval.
- 156 bilingual dialogue evaluation cases (78 per locale) across all 26 intents and CEFR A1–C2 live only in test resources.

## Idempotency and operator edits

Catalog item prices are inserted only when the `(catalog, product)` row is missing. Product and ingredient translations use their natural-key unique constraints and `ON CONFLICT DO NOTHING`. Ingredient links and variants are inserted once by stable codes/SKUs. Existing translations, prices and knowledge content are preserved. Metadata backfill statements update only null columns. Rerun the seed and compare row counts to verify idempotency.

## Add or change an item

1. Add the stable product and category in the existing catalog seed.
2. Add the store catalog item and only the valid variant/modifier relations.
3. Add translations using canonical BCP 47 tags. Add ingredients only when their simulation/source status is explicit; keep allergen disclosure unknown until supported evidence is approved.
4. Set price and recipe provenance. Do not use a Starbucks price as a Juniper price.
5. Add or update SRS acceptance criteria first, then extend the PostgreSQL integration assertions and bilingual evaluation cases.

## Verification command

From `src/be`, set `TEST_DATABASE_URL` to a disposable PostgreSQL database and run:

```powershell
$env:TEST_DATABASE_URL = 'jdbc:postgresql://127.0.0.1:<port>/postgres'
$env:TEST_DATABASE_USERNAME = 'postgres'
$env:TEST_DATABASE_PASSWORD = '<disposable-password>'
mvn -Dtest=VocabularySeedPostgresIntegrationTest test
```

The integration test is skipped unless `TEST_DATABASE_URL` matches the project's local disposable PostgreSQL URL pattern. Do not replace it with H2 and call that PostgreSQL verification.
