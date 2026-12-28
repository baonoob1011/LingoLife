# LifeLingo V6.2 — Store business

## Scope and architecture

The shared store module is a Spring Boot modular-monolith feature. Controllers map HTTP, the service owns authorization, pricing and transactions, repositories own persistence, and MapStruct maps entities to response DTOs. The game loop remains authoritative for the player's current world. No database writes occur per frame.

V6.2 extends the V6.1 design and retains its historical file. The generated DBML represents the store JPA model plus the existing `NpcJobAssignment` entity. The rest of V6.1 is retained as a baseline, and is not a claim of fresh JPA parity for every legacy module.

The implemented slice covers catalog, options, price calculation, order confirmation, simulated wallet payment, refund of a confirmed order, inventory, NPC work assignment and service bookings. Real payments, medical decisions, LLM tools and 3D integration are outside this slice. The demo seed is opt-in and never runs at application startup.

## Tables and relationships

All new entities inherit the Long primary key, timestamps and version from `BaseEntity`. Foreign keys retain history by restricting deletion. The existing `products`, `shop_catalogs`, `shop_catalog_items`, `product_modifier_groups` and `product_modifiers` tables are revised from V6.1. The existing world, building, scene, object definition/instance, user and NPC modules are reused.

| Table / Java entity | Responsibility and relationships |
|---|---|
| `business_types` / BusinessType | Business classification, unique code. |
| `stores` / Store | Branch linked to a business type, building and optional scene. A building may host multiple stores. World comes from the building. |
| `product_categories` / ProductCategory | Hierarchical product classification, optional parent. PostgreSQL rejects cycles. |
| `products` / Product | Shared product description, category and optional object definition. No store price. |
| `product_variants` / ProductVariant | Product SKU and configuration with an independent stock identity. |
| `shop_catalogs` / ShopCatalog | Store-specific catalog and currency. |
| `shop_catalog_items` / ShopCatalogItem | Product offer, price, availability and stock policy. Store ID is constrained to the catalog's store. |
| `catalog_item_variants` / CatalogItemVariant | Variant offer and store-specific price. Composite FKs require the same product as the catalog item. |
| `product_modifier_groups` / ProductModifierGroup | Required and optional selection bounds for an offer. |
| `product_modifiers` / ProductModifier | Choice and price delta. Its group and catalog item must agree. |
| `store_inventory` / StoreInventory | Quantity for one offer or one variant offer. Partial unique indexes distinguish base and variant stock. |
| `store_orders` / StoreOrder | Player, store, currency, total, state and scoped idempotency key/fingerprint. |
| `store_order_items` / StoreOrderItem | Order lines with immutable-at-purchase price, name, SKU and stock-policy snapshots. Composite FKs prevent cross-store lines. |
| `store_order_item_options` / StoreOrderItemOption | Selected modifiers and price/name snapshots, constrained to the line's offer. |
| `game_wallets` / GameWallet | Simulated balance per user and currency. No real money or payment credentials. |
| `store_payments` / StorePayment | One payment per order and unique retry key. Composite FK fixes amount and currency to the order. |
| `inventory_movements` / InventoryMovement | Restock, sale and refund ledger. Order movements are unique per stock row, order and kind; restocks use an idempotency key. |
| `npc_work_executions` / NpcWorkExecution | One execution per order, referencing an existing job assignment and routine. |
| `npc_job_assignments` / NpcJobAssignment | Existing NPC feature entity identifying role, scene, optional zone and time window. |
| `service_definitions` / ServiceDefinition | Reusable service type, independent of retail products. |
| `store_services` / StoreService | Store offering and optional price/currency. |
| `service_resources` / ServiceResource | Bookable resource, optionally linked to a scene object instance. |
| `service_bookings` / ServiceBooking | Player reservation for a half-open time interval. PostgreSQL excludes overlapping confirmed reservations. |

```mermaid
erDiagram
    BUSINESS_TYPES ||--o{ STORES : classifies
    BUILDINGS ||--o{ STORES : contains
    SCENES o|--o{ STORES : hosts
    PRODUCT_CATEGORIES o|--o{ PRODUCTS : categorizes
    PRODUCTS ||--o{ PRODUCT_VARIANTS : has
    STORES ||--o{ SHOP_CATALOGS : publishes
    SHOP_CATALOGS ||--o{ SHOP_CATALOG_ITEMS : lists
    PRODUCTS ||--o{ SHOP_CATALOG_ITEMS : offered_as
    SHOP_CATALOG_ITEMS ||--o{ CATALOG_ITEM_VARIANTS : offers
    PRODUCT_VARIANTS ||--o{ CATALOG_ITEM_VARIANTS : priced_as
    SHOP_CATALOG_ITEMS ||--o{ PRODUCT_MODIFIER_GROUPS : configures
    PRODUCT_MODIFIER_GROUPS ||--o{ PRODUCT_MODIFIERS : contains
    SHOP_CATALOG_ITEMS ||--o{ STORE_INVENTORY : tracks
    USERS ||--o{ STORE_ORDERS : places
    STORES ||--o{ STORE_ORDERS : receives
    STORE_ORDERS ||--o{ STORE_ORDER_ITEMS : contains
    STORE_ORDER_ITEMS ||--o{ STORE_ORDER_ITEM_OPTIONS : selects
    STORE_ORDERS ||--o| STORE_PAYMENTS : paid_by
    USERS ||--o{ GAME_WALLETS : owns
    STORE_ORDERS ||--o{ INVENTORY_MOVEMENTS : records
    STORE_INVENTORY ||--o{ INVENTORY_MOVEMENTS : changes
    STORE_ORDERS ||--o| NPC_WORK_EXECUTIONS : fulfilled_by
    NPC_JOB_ASSIGNMENTS ||--o{ NPC_WORK_EXECUTIONS : assigns
    NPC_ROUTINES ||--o{ NPC_WORK_EXECUTIONS : executes
    SERVICE_DEFINITIONS ||--o{ STORE_SERVICES : defines
    STORES ||--o{ STORE_SERVICES : offers
    STORE_SERVICES ||--o{ SERVICE_RESOURCES : provides
    SERVICE_RESOURCES ||--o{ SERVICE_BOOKINGS : reserves
    USERS ||--o{ SERVICE_BOOKINGS : books
```

## Transactions and security

- A player must have a live server world matching the store's building. Catalog lookup also checks store scope. Owned order reads and mutations filter by the authenticated user. Administrative work endpoints require `ADMIN_STORE_MANAGE`.
- Order creation requires explicit confirmation and calculates prices from the catalog. A repeated request key with different lines is rejected. No client-supplied amount is accepted.
- Payment locks the order, stock rows in stable order and the player's wallet. Stock deduction, wallet debit, payment and movement commit together. A repeated payment key returns the existing payment. Cancellation of a confirmed paid order restores stock and balance in one transaction.
- Permissioned restocks lock the inventory row and record the increment with a retry key. Reusing the key for a different quantity or stock row is rejected.
- The order remains CONFIRMED after payment. A paid order can be assigned to an active NPC whose role, routine, scene, building, world and assignment window match. Work transitions ASSIGNED → IN_PROGRESS → COMPLETED advance the order through PREPARING and READY. The owner can then collect it. The service rejects invalid transitions.
- Booking locks the resource before checking overlap. A PostgreSQL GiST exclusion constraint additionally protects against direct concurrent inserts. Adjacent intervals are permitted.
- Database checks and composite FKs live in `src/be/src/main/resources/db/store-schema-extras.sql`. They require the PostgreSQL schema initialization step described below. Application validation alone does not replace these constraints.
- NPC execution is business state, not a simulation loop. The current API lets a permissioned administrator assign and advance work. No autonomous NPC tool or worker has been connected.

## Example flows

### Latte

1. Read the store catalog and item details. The size group has a minimum and maximum of one.
2. Quote a latte with the selected size. The backend adds the modifier delta to the store price.
3. After player confirmation, create the order with a fresh request key, then confirm payment with a separate key.
4. Assign a matching barista routine. Mark work in progress and completed. The player collects the READY order.
5. If the paid order is still CONFIRMED, cancellation records a refund and restores stock.

### Cinema extension

The generic booking mechanism can reserve a resource for a time range, but the implemented model does **not** represent films, screenings, tickets or ticket inspection. The demo cinema seed contains one example seat resource only. A cinema-specific extension needs a film, auditorium, physical seat, screening and ticket/reservation model. Each seat belongs to an auditorium, each screening uses that auditorium, and a reservation must reference a seat in the same auditorium. Use composite FKs for this scope and a unique key on `(screening_id, seat_id)` for confirmed allocations. If cancelled history must remain, use a partial unique index for active allocations. Lock the allocation or rely on the unique index and retry conflicts. Payment and ticket issuance need an explicit atomic transition. Define this extension in the cinema SRS before implementation.

The proposed ticket flow is to select a film and screening, choose available seats, confirm the quoted total, and allocate the seats in a transaction. On successful simulated payment, issue tickets against those allocations. A competing allocation must fail and return the player to seat selection. Ticket inspection checks the issued ticket and screening. This flow is a design example and has no ticketing endpoint yet.

## PostgreSQL rollout and seed

The application uses Hibernate code-first update. For a new disposable PostgreSQL database, initialize the JPA schema, then run the idempotent SQL extras. The existing default is `SPRING_SQL_INIT_MODE=never`. Set `SPRING_SQL_INIT_MODE=always` to execute the configured PostgreSQL interior and store scripts after Hibernate. This requires appropriate DDL privileges. Review the SQL and run it on a disposable copy before any deployment. H2 tests deliberately skip PostgreSQL SQL.

For an existing V6.1 catalog schema, first back up and inspect actual columns. The manual `upgrade_v6_1_to_v6_2.sql` requires an explicitly reviewed temporary `store_v62_catalog_map` and `SET lifelingo.approve_store_v62_upgrade = 'on'` in the same psql session. The map uses building and catalog codes, store codes, names, business type codes/names and an optional scene code. The script rejects missing or conflicting mappings, retains the legacy building column and backfills new scope columns without deleting rows. Run Hibernate update and the SQL extras afterward, then validate the schema. No production migration was run.

The seed `src/be/src/main/resources/db/seed/store-demo-v6_2.sql` is never included in startup initialization. It requires a database ending in `_dev` or `_test`, and `SET lifelingo.allow_store_demo_seed = 'on'` in the same session. It resolves existing `cafe`, `market` and `cinema` building/scene codes, inserts only missing demo rows and rejects conflicting store mappings. These are illustrative data, not official brand catalogs. A transaction-level advisory lock makes repeated seed runs safe. No database IDs are hard-coded.

Regenerate the DBML after changing store JPA declarations with `python docs/database/v6_2/generate_store_dbml.py`. Review changes against SQL extras because DBML cannot express PostgreSQL partial indexes, exclusion constraints or triggers.

## Adding a store

1. Resolve the existing building and optional scene in the same world. Create or reuse a business type and a unique branch code.
2. Create a catalog with its currency. Reuse products and categories, then create store offers with matching store IDs.
3. Add variants only for independently tracked SKUs. Add modifier groups and choices for optional selections. Populate inventory only for tracked offers.
4. Configure service definitions/resources when a booking is needed. Link physical resources to object instances in the store's scene.
5. Configure existing NPC roles, assignments and routines for fulfillment. Give players the seeded store permissions and reserve work administration for the admin permission.

Wallets must be provisioned by the game's economy policy before a player can pay. The store module does not grant currency or connect to a real payment provider.

## Design audit

| Criterion | Evidence | Remaining limitation / next step |
|---|---|---|
| Flexibility | Shared products, per-store prices and optional services | Specialty domains need explicit extensions. |
| Extensibility | Variant offers and modifier groups are independent | Add promotion rules only when required. |
| Scalability | Pessimistic locks target order, stock and wallet rows | Store lock serializes order creation within one store; benchmark before changing it. |
| Normalization | Products, offers, choices and executions are separate | Scope columns are deliberately repeated to enforce composite FKs. |
| Data integrity | Composite FKs, checks, partial unique indexes and booking exclusion | Order aggregate totals and workflow are enforced by the service. |
| Performance | Paginated catalog, batched pricing lookups, indexed FKs | No load benchmark was run. Measure query counts before caching. |
| Maintainability | Feature-local entities, DTOs, mapper and service interface | The business service covers several workflows and may need splitting as they grow. |
| Reusability | Same catalog and booking contracts across branches | The demo seed is not production catalog data. |
| Modularity | World and NPC entities are reused through existing modules | Live-world authorization currently uses the single-process game loop. |
| Security | Permission checks, ownership filters and server-calculated prices | Confirmation is an API flag; future AI tools need a trusted user-confirmation flow. |
| Concurrency | PostgreSQL row locks, unique retry keys and booking exclusion | Multi-instance world presence needs a shared authoritative registry. |
| Business coverage | Catalog → order → wallet → NPC work and generic booking | Cinema ticketing, hotel stays, returns after completion and specialty workflows remain extensions. |

The design avoids payment gateways, a second NPC system, per-frame persistence and speculative industry tables. The PostgreSQL integration test is opt-in using a loopback database named `lingolife_store_test`. Run it from `src/be` with `mvn -Dtest=StoreBusinessPostgresTest -Dlingolife.store.pg.url=jdbc:postgresql://127.0.0.1:PORT/lingolife_store_test test`. Set `-Dlingolife.store.ddl=validate` after the first schema update to check JPA parity.
