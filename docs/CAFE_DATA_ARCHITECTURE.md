# Juniper Coffee Data Architecture

Updated: 2026-12-30. Scope: café business data foundation only.

## Canonical data path

The existing Store domain remains the single operational catalog. `stores` identifies Juniper by `JUNIPER_COFFEE`; `shop_catalogs` identifies `JUNIPER_MENU`; `shop_catalog_items` owns the store-specific base price, availability and stock-tracking flag. `products` and `product_categories` hold reusable product identity. `product_translations` stores BCP 47 names and descriptions. `product_variants` plus `catalog_item_variants` hold a product's allowed sizes and store-specific prices. `product_modifier_groups` and `product_modifiers` define item-specific options. `ingredients` and `product_ingredients` hold structured recipe assumptions with their own verification and allergen-disclosure states.

`npc_knowledge` remains the NPC static-knowledge table. Its existing topic is the stable knowledge code. It now also carries category, locale, tags, source type/market/URL, verification status, and effective dates. Existing null metadata is treated as unknown; the retrieval service filters inactive, unknown, and expired facts. The bootstrap adds new records by `(owner, topic, language)` and preserves existing content and operator edits.

The 150+ bilingual dialogue examples are a test/evaluation corpus under `src/be/src/test/resources/cafe/`. They are not runtime answer templates and are not mixed into business knowledge. The existing café simulation captions are a separate set of seven bilingual script stages stored in the same `npc_knowledge` table with `DIALOGUE_SCRIPT_*` categories. A bilingual `UNKNOWN_QUESTION` record provides the café's safe persisted fallback.

## Provenance semantics

- `VERIFIED`: an item-specific fact supported by an applicable authoritative source and market.
- `SIMULATED`: a Juniper gameplay value or an explicit simulation boundary.
- `UNVERIFIED` / `UNKNOWN`: no answer may present the value as fact.
- `EXPIRED`: a fact outside its effective period.

The current nine-product Juniper catalog, prices, generic recipes, size volumes, and modifiers are marked `SIMULATED`. Ingredient relations also use `allergenDisclosureStatus=UNKNOWN`; the simulated ingredient list is not an allergen statement. No Starbucks price or Starbucks recipe is assigned to Juniper. The requested 40–60 item range is not met: the repository does not contain an approved Juniper price list for the additional candidates, and using Starbucks facts as Juniper business data would be misleading. Expand only after gameplay prices and product inclusion are approved.

## API and client flow

The frontend calls `GET /api/stores/by-code/JUNIPER_COFFEE/catalogs/JUNIPER_MENU?locale=en-US` (or `vi-VN`) once when the café scene is entered. The protected Store service checks the caller's world access, resolves store/catalog codes, and returns localized items, variants, modifier groups, ingredient disclosure status, availability, provenance, and active dialogue-script rows scoped to the same building. The 3D scene consumes this response for the menu board, visitor items, and scripted captions. The browser does not call the database and does not select an incompatible modifier for checkout. Existing quote/order endpoints remain the authority for order pricing and validation.

Typed staff questions use the reusable Frontend `StaffConversation` component and the existing protected `POST /api/npcs/{npcCode}/dialogue` endpoint. The selected employee's building and role knowledge plus active Backend catalog ground the reply. The café currently wires the flow to Leo or Maya according to the existing interaction; the component/service can be reused by another shop after that shop's own NPC knowledge and SRS scope are ready. Ordering is a separate explicit UI flow: it obtains a quote, asks the player to confirm the order, then records a `LEARNING_SIMULATION` payment result. It does not deduct game-wallet funds, mutate stock, or start NPC fulfillment. The chat does not execute transactions, and the UI does not expose stock quantities or quantity editing.

If catalog loading fails, the scene shows a menu-unavailable state; it does not fall back to the old 20-item hardcoded menu.

## Dynamic values and unsupported operations

Menu price and catalog availability come from Backend. `stockTracked=false` means live stock is not modeled for those items; it does not prove real-world stock. Inventory, waiting time, tax, discounts, refund policy, opening hours, Wi-Fi and real payment acceptance must not be inferred from static knowledge. The learning-payment mode is persisted for practice only and does not represent a real charge.

## Schema lifecycle

New Store entities use JPA schema update under the repository's existing code-first configuration. No Flyway/Liquibase migration or new runtime seed runner was added. `VocabularySeedRunner` executes the existing catalog seed followed by `db/seed/cafe/structured-catalog.sql` in local/dev/test profiles when `app.vocabulary.seed-enabled=true`. Stable product/ingredient codes and conflict-safe translation/relation inserts make reruns additive. Existing prices, translations and business knowledge are never overwritten; metadata columns are backfilled only when null.
