# Juniper Coffee AI NPC Readiness

## Ready as a data foundation

- A single Backend catalog API returns localized products, supported variants/modifiers, current catalog price, availability and provenance.
- The same API returns the café's localized simulation dialogue stages and persisted unknown-question response from `npc_knowledge`.
- Product and ingredient identities are structured; product and ingredient names have `en-US` and `vi-VN` translations.
- Static NPC knowledge has role/building ownership, BCP 47 locale, category, source fields, verification state and effective dates.
- Deterministic knowledge retrieval filters inactive, unknown, expired and unsupported-language records. Vietnamese tokenization preserves Unicode letters.
- Café unknown questions use a persisted bilingual response; when other NPCs have no persisted unknown-question response, the service returns unavailable instead of inventing dialogue.
- A 156-case bilingual evaluation corpus covers 26 intents across `en-US` and `vi-VN`, including clarification and fallback expectations.
- The reusable Frontend `StaffConversation` component is connected to the protected dialogue endpoint for the selected café employee and sends the player's profile locale with each typed question. Replies remain read-only; an adjacent, explicit catalog checkout stores the order and a `LEARNING_SIMULATION` payment result, without deducting game-wallet funds or changing stock. NPC text never executes the transaction.

## Not an AI agent yet

There is no LLM provider, speech pipeline, intent classifier, tool-call parser, conversation state store, or validated dialogue action orchestration in this change. The evaluation examples are not runtime answer templates; only the explicitly seeded simulation captions are. Catalog purchase is driven by explicit UI confirmation through existing Backend APIs, not by conversational interpretation.

## Future allowlisted actions

The eventual conversation layer may request only typed Backend operations such as `READ_CATALOG`, `CHECK_AVAILABILITY`, `CALCULATE_QUOTE`, `CREATE_ORDER`, `ADD_ITEM`, `MODIFY_ITEM`, `REMOVE_ITEM`, `CONFIRM_ORDER`, `CANCEL_ORDER`, and `GET_ORDER_STATUS`. Every action must call an existing business service, validate ownership and state, and return its authoritative result. The model must never query SQL or mutate persistence directly.

`REQUEST_REFUND`, exact wait time, live ingredient inventory, tax/discount configuration, allergy safety guarantees, real payment acceptance, Wi-Fi credentials and opening hours are not established by this data slice. The NPC must state that it cannot confirm those facts and escalate where supported.

## Verification still needed

Run the disposable PostgreSQL catalog and NPC integration tests, a signed-in FE café visit across supported locales, and authenticated API verification. The dialogue evaluation corpus checks shape/coverage, not semantic answer quality. Staff conversation does not query stock quantities or implement inventory.
