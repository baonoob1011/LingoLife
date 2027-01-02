# Juniper Coffee AI NPC Readiness

## Ready as a data foundation

- A single Backend catalog API returns localized products, supported variants/modifiers, current catalog price, availability and provenance.
- The same API returns the cafÃ©'s localized simulation dialogue stages and persisted unknown-question response from `npc_knowledge`.
- Product and ingredient identities are structured; product and ingredient names have `en-US` and `vi-VN` translations.
- Static NPC knowledge has role/building ownership, BCP 47 locale, category, source fields, verification state and effective dates.
- Deterministic knowledge retrieval filters inactive, unknown, expired and unsupported-language records. Vietnamese tokenization preserves Unicode letters.
- CafÃ© unknown questions use a persisted bilingual response; when other NPCs have no persisted unknown-question response, the service returns unavailable instead of inventing dialogue.
- A 156-case bilingual evaluation corpus covers 26 intents across `en-US` and `vi-VN`, including clarification and fallback expectations.
- The reusable Frontend `StaffConversation` component is connected to the protected dialogue endpoint for the selected cafÃ© employee and sends the player's profile locale with each typed question. Replies remain read-only; an adjacent, explicit catalog checkout stores the order and a `LEARNING_SIMULATION` payment result, without deducting game-wallet funds or changing stock. NPC text never executes the transaction.

## Local Ollama intent classification (FR-12 v2.28)

For one drink, sit down and ask Maya using Speak, Finish and Ask. SUGGEST_ORDER proposes a product code from the active catalog. Check the size manually, review the quote, confirm and complete practice payment. A matching PAID learning payment starts local service at the original seat or counter. Keep chat open until payment returns. No delivery replay after leaving the scene.

Run Ollama on the Spring Boot host with qwen3:1.7b installed. NPC_OLLAMA_URL defaults to http://127.0.0.1:11434/api/chat and accepts loopback HTTP only. NPC_OLLAMA_MODEL selects local weights. NPC_OLLAMA_STAFF lists enabled staff codes. An empty URL disables inference. See [voice setup](../src/speech/README.md).

NPC_OLLAMA_GPU_LAYERS=0 reserves graphics memory for WebGL. NPC_OLLAMA_THREADS=4, NPC_OLLAMA_CONTEXT=2048 and NPC_OLLAMA_KEEP_ALIVE=2m limit CPU use and idle residency. Monitor placement with `ollama ps`. Calls time out after 40 seconds.

Chrome smoke measurement on Intel Iris Xe, 960x540, fixed camera in the R3F cafe using seed positions and synthetic requests. With qwen3:1.7b on CPU, idle measured 60 FPS, ordering 59 FPS (P95 16.9 ms), pricing 60 FPS (P95 16.8 ms). Warm requests took 4.28 and 2.75 seconds. A repeat with the final backend running measured 56 FPS idle (P95 18.3 ms), 56 while ordering (18.5 ms), and 54 during pricing (18.4 ms). These 4.5-second windows include time after inference. A qwen2.5:3b 8-layer trial stalled. Single samples with different memory pressure, prompts and overlapping processes cannot establish a general speedup. Production routes and signed-in voice checkout remain unverified.

Defaults limit the current and previous question to 240 and 100 characters, 16 product names of up to 64 characters and 96 output tokens. Longer names are omitted. Caffeine stores validated classifications for 120 seconds under SHA-256 digests, up to 256 entries per process. Only token counts and duration are logged.

Tune bounds through NPC_QUESTION_LIMIT, NPC_PREVIOUS_LIMIT, NPC_PRODUCT_LIMIT, NPC_PRODUCT_NAME_LIMIT, NPC_MAX_TOKENS, NPC_CONCURRENCY, NPC_CACHE_SIZE and NPC_CACHE_SECONDS.

The model receives the current and previous customer question, role, localized product names and allowed categories. The server derives the answer from available facts and templates. No model-generated prose or SQL runs. The backend allows one inference at a time by default. Busy, unavailable and invalid responses use keyword retrieval. The previous question cannot authorize a transaction.

NOD and SHAKE affect the local avatar for 1.1 seconds. SHOW_MENU opens the existing panel for catalog questions. Neither chat nor gestures create orders. The player confirms checkout explicitly.

## Shared store dialogue routing (FR-12 v2.32)

Active staff with an active role can answer explicit requests even without Ollama enrollment. Bind knowledge to the appropriate building or role and locale. All populated bindings must match. Only current active VERIFIED or SIMULATED facts qualify.

- To open a menu, provide a CATALOG_QUERY fact and a DIALOGUE_RESPONSE_TEMPLATE_CATALOG row tagged `response:menu-handoff`. The first active catalog by code must have an active product. Configure full sentence patterns under `npc.dialogue.menu-request`.
- For a stable informational answer, add a tag such as `exact:where is the exit` to one localized FAQ row in `npc_knowledge`. Separate tags with commas. Case, whitespace and punctuation are normalized. A unique full match returns the stored text with action NONE. Keep prices, stock, order actions and contextual follow-ups out of FAQ aliases.
- Ambiguous matches continue through normal processing. Model access still requires NPC_OLLAMA_STAFF enrollment. The NPC_OLLAMA_TIMEOUT_MS default is 5000. Catalog reuse lasts one request only.

## Future allowlisted actions

The eventual conversation layer may request only typed Backend operations such as `READ_CATALOG`, `CHECK_AVAILABILITY`, `CALCULATE_QUOTE`, `CREATE_ORDER`, `ADD_ITEM`, `MODIFY_ITEM`, `REMOVE_ITEM`, `CONFIRM_ORDER`, `CANCEL_ORDER`, and `GET_ORDER_STATUS`. Every action must call an existing business service, validate ownership and state, and return its authoritative result. The model must never query SQL or mutate persistence directly.

`REQUEST_REFUND`, exact wait time, live ingredient inventory, tax/discount configuration, allergy safety guarantees, real payment acceptance, Wi-Fi credentials and opening hours are not established by this data slice. The NPC must state that it cannot confirm those facts and escalate where supported.

## Verification still needed

Run the disposable PostgreSQL catalog and NPC integration tests, a signed-in FE cafÃ© visit across supported locales, and authenticated API verification. The dialogue evaluation corpus checks shape/coverage, not semantic answer quality. Staff conversation does not query stock quantities or implement inventory.
