-- Explicit development/test seed only. Run after the V6.2 schema is installed.
-- In psql: SET lifelingo.allow_store_demo_seed = 'on'; then \i this_file
-- No existing row is updated. The demo codes are reserved for this fixture.
DO $$
DECLARE
    fixture record;
    extra record;
    building_key bigint;
    scene_key bigint;
    type_key bigint;
    store_key bigint;
    catalog_key bigint;
    item_key bigint;
    product_key bigint;
    group_key bigint;
    definition_key bigint;
    service_key bigint;
BEGIN
    IF current_database() !~ '(_test|_dev)$'
       OR current_setting('lifelingo.allow_store_demo_seed', true) IS DISTINCT FROM 'on' THEN
        RAISE EXCEPTION 'Demo seed requires a database ending in _test or _dev and explicit opt-in';
    END IF;
    PERFORM pg_advisory_xact_lock(62001);
    FOR fixture IN SELECT * FROM (VALUES
        ('cafe', 'DEMO_COFFEE', 'COFFEE_SHOP', 'Coffee shop', 'DEMO_LATTE', 'Latte', 45000::numeric),
        ('market', 'DEMO_MARKET', 'CONVENIENCE_STORE', 'Convenience store', 'DEMO_WATER', 'Water', 12000::numeric),
        ('cinema', 'DEMO_CINEMA', 'CINEMA', 'Cinema', NULL, NULL, NULL::numeric)
    ) AS f(building_code, store_code, type_code, type_name, product_code, product_name, price)
    LOOP
        SELECT b.id, s.id INTO STRICT building_key, scene_key
        FROM buildings b JOIN scenes s ON s.building_id = b.id AND s.world_id = b.world_id
        WHERE b.code = fixture.building_code AND s.code = b.code
          AND b.status = 'ACTIVE' AND s.status = 'ACTIVE';

        INSERT INTO business_types (code, name, description, created_at, updated_at, version)
        VALUES (fixture.type_code, fixture.type_name, 'Development fixture', now(), now(), 0)
        ON CONFLICT (code) DO NOTHING;
        SELECT id INTO STRICT type_key FROM business_types WHERE code = fixture.type_code;
        INSERT INTO stores (code, name, business_type_id, building_id, scene_id, is_active, created_at, updated_at, version)
        SELECT fixture.store_code, b.display_name || ' (demo)', type_key, building_key, scene_key, true, now(), now(), 0
        FROM buildings b WHERE b.id = building_key
        ON CONFLICT (code) DO NOTHING;
        SELECT id INTO STRICT store_key FROM stores
        WHERE code = fixture.store_code AND building_id = building_key
          AND scene_id = scene_key AND business_type_id = type_key;

        IF fixture.product_code IS NOT NULL THEN
            INSERT INTO products (code, name, status, created_at, updated_at, version)
            VALUES (fixture.product_code, fixture.product_name, 'ACTIVE', now(), now(), 0)
            ON CONFLICT (code) DO NOTHING;
            SELECT id INTO STRICT product_key FROM products WHERE code = fixture.product_code;
            INSERT INTO shop_catalogs (store_id, code, name, currency, is_active, created_at, updated_at, version)
            VALUES (store_key, 'DEMO_MENU', 'Demo catalog', 'VND', true, now(), now(), 0)
            ON CONFLICT (store_id, code) DO NOTHING;
            SELECT id INTO STRICT catalog_key FROM shop_catalogs WHERE store_id = store_key AND code = 'DEMO_MENU';
            INSERT INTO shop_catalog_items
                (catalog_id, store_id, product_id, unit_price, is_available, display_order, stock_tracked, created_at, updated_at, version)
            VALUES (catalog_key, store_key, product_key, fixture.price, true, 0, true, now(), now(), 0)
            ON CONFLICT (catalog_id, product_id) DO NOTHING;
            SELECT id INTO STRICT item_key FROM shop_catalog_items WHERE catalog_id = catalog_key AND product_id = product_key;
            IF NOT EXISTS (SELECT 1 FROM store_inventory WHERE catalog_item_id = item_key AND item_variant_id IS NULL) THEN
                INSERT INTO store_inventory (catalog_item_id, quantity, created_at, updated_at, version)
                VALUES (item_key, 20, now(), now(), 0);
            END IF;
            IF fixture.product_code = 'DEMO_LATTE' THEN
                INSERT INTO product_modifier_groups
                    (catalog_item_id, code, name, min_selections, max_selections, display_order, created_at, updated_at, version)
                VALUES (item_key, 'SIZE', 'Size', 1, 1, 0, now(), now(), 0)
                ON CONFLICT (catalog_item_id, code) DO NOTHING;
                SELECT id INTO STRICT group_key FROM product_modifier_groups WHERE catalog_item_id = item_key AND code = 'SIZE';
                INSERT INTO product_modifiers
                    (group_id, catalog_item_id, code, name, price_delta, is_available, display_order, created_at, updated_at, version)
                SELECT group_key, item_key, v.code, v.name, v.price, true, v.position, now(), now(), 0
                FROM (VALUES ('S', 'Small', -5000::numeric, 0), ('M', 'Medium', 0::numeric, 1),
                             ('L', 'Large', 8000::numeric, 2)) AS v(code, name, price, position)
                ON CONFLICT (group_id, code) DO NOTHING;
            END IF;
        ELSE
            INSERT INTO service_definitions (code, name, created_at, updated_at, version)
            VALUES ('DEMO_SEAT_BOOKING', 'Demo cinema seat booking', now(), now(), 0)
            ON CONFLICT (code) DO NOTHING;
            SELECT id INTO STRICT definition_key FROM service_definitions WHERE code = 'DEMO_SEAT_BOOKING';
            INSERT INTO store_services (store_id, definition_id, code, is_active, created_at, updated_at, version)
            VALUES (store_key, definition_key, 'DEMO_SEAT_BOOKING', true, now(), now(), 0)
            ON CONFLICT (store_id, code) DO NOTHING;
            SELECT id INTO STRICT service_key FROM store_services WHERE store_id = store_key AND code = 'DEMO_SEAT_BOOKING';
            INSERT INTO service_resources (store_service_id, code, name, is_active, created_at, updated_at, version)
            VALUES (service_key, 'A01', 'Demo seat A01', true, now(), now(), 0)
            ON CONFLICT (store_service_id, code) DO NOTHING;
        END IF;
    END LOOP;
    FOR extra IN SELECT * FROM (VALUES
        ('DEMO_COFFEE', 'DEMO_CAPPUCCINO', 'Cappuccino', 42000::numeric),
        ('DEMO_COFFEE', 'DEMO_AMERICANO', 'Americano', 35000::numeric),
        ('DEMO_COFFEE', 'DEMO_CROISSANT', 'Croissant', 28000::numeric),
        ('DEMO_MARKET', 'DEMO_MILK', 'Milk', 18000::numeric),
        ('DEMO_MARKET', 'DEMO_SANDWICH', 'Sandwich', 25000::numeric)
    ) AS f(store_code, product_code, product_name, price)
    LOOP
        SELECT id INTO STRICT store_key FROM stores WHERE code = extra.store_code;
        SELECT id INTO STRICT catalog_key FROM shop_catalogs WHERE store_id = store_key AND code = 'DEMO_MENU';
        INSERT INTO products (code, name, status, created_at, updated_at, version)
        VALUES (extra.product_code, extra.product_name, 'ACTIVE', now(), now(), 0)
        ON CONFLICT (code) DO NOTHING;
        SELECT id INTO STRICT product_key FROM products WHERE code = extra.product_code;
        INSERT INTO shop_catalog_items
            (catalog_id, store_id, product_id, unit_price, is_available, display_order, stock_tracked, created_at, updated_at, version)
        VALUES (catalog_key, store_key, product_key, extra.price, true, 0, true, now(), now(), 0)
        ON CONFLICT (catalog_id, product_id) DO NOTHING;
        SELECT id INTO STRICT item_key FROM shop_catalog_items WHERE catalog_id = catalog_key AND product_id = product_key;
        IF NOT EXISTS (SELECT 1 FROM store_inventory WHERE catalog_item_id = item_key AND item_variant_id IS NULL) THEN
            INSERT INTO store_inventory (catalog_item_id, quantity, created_at, updated_at, version)
            VALUES (item_key, 20, now(), now(), 0);
        END IF;
    END LOOP;
END
$$;
