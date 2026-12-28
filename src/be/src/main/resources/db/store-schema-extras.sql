-- LifeLingo V6.2. Run after Hibernate has created or updated the JPA tables.
-- PostgreSQL only. Existing invalid rows must be resolved before these constraints can be added.
-- Statements are idempotent and use the application's @@ separator.

-- Foreign-key lookup indexes, kept outside JPA entity annotations.
CREATE INDEX IF NOT EXISTS idx_catalog_item_variants_product_id ON catalog_item_variants (product_id)@@
CREATE INDEX IF NOT EXISTS idx_shop_catalog_items_store_id ON shop_catalog_items (store_id)@@
CREATE INDEX IF NOT EXISTS idx_product_modifiers_catalog_item_id ON product_modifiers (catalog_item_id)@@
CREATE INDEX IF NOT EXISTS idx_store_order_items_store_id ON store_order_items (store_id)@@
CREATE INDEX IF NOT EXISTS idx_store_order_item_options_catalog_item_id ON store_order_item_options (catalog_item_id)@@
CREATE INDEX IF NOT EXISTS idx_catalog_item_variants_variant_id ON catalog_item_variants (variant_id)@@
CREATE INDEX IF NOT EXISTS idx_inventory_movements_order_id ON inventory_movements (order_id)@@
CREATE INDEX IF NOT EXISTS idx_npc_work_executions_assignment_id ON npc_work_executions (assignment_id)@@
CREATE INDEX IF NOT EXISTS idx_npc_work_executions_routine_id ON npc_work_executions (routine_id)@@
CREATE INDEX IF NOT EXISTS idx_products_object_definition_id ON products (object_definition_id)@@
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products (category_id)@@
CREATE INDEX IF NOT EXISTS idx_product_categories_parent_id ON product_categories (parent_id)@@
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON product_variants (product_id)@@
CREATE INDEX IF NOT EXISTS idx_service_bookings_resource_id ON service_bookings (resource_id)@@
CREATE INDEX IF NOT EXISTS idx_service_resources_object_instance_id ON service_resources (object_instance_id)@@
CREATE INDEX IF NOT EXISTS idx_shop_catalog_items_product_id ON shop_catalog_items (product_id)@@
CREATE INDEX IF NOT EXISTS idx_stores_business_type_id ON stores (business_type_id)@@
CREATE INDEX IF NOT EXISTS idx_stores_building_id ON stores (building_id)@@
CREATE INDEX IF NOT EXISTS idx_stores_scene_id ON stores (scene_id)@@
CREATE INDEX IF NOT EXISTS idx_store_inventory_catalog_item_id ON store_inventory (catalog_item_id)@@
CREATE INDEX IF NOT EXISTS idx_store_inventory_item_variant_id ON store_inventory (item_variant_id)@@
CREATE INDEX IF NOT EXISTS idx_store_orders_player_id ON store_orders (player_id)@@
CREATE INDEX IF NOT EXISTS idx_store_order_items_order_id ON store_order_items (order_id)@@
CREATE INDEX IF NOT EXISTS idx_store_order_items_catalog_item_id ON store_order_items (catalog_item_id)@@
CREATE INDEX IF NOT EXISTS idx_store_order_items_item_variant_id ON store_order_items (item_variant_id)@@
CREATE INDEX IF NOT EXISTS idx_store_order_item_options_modifier_id ON store_order_item_options (modifier_id)@@
CREATE INDEX IF NOT EXISTS idx_store_services_definition_id ON store_services (definition_id)@@

CREATE UNIQUE INDEX IF NOT EXISTS uk_scenes_id_building_store
    ON scenes (id, building_id)@@
CREATE UNIQUE INDEX IF NOT EXISTS uk_store_inventory_base
    ON store_inventory (catalog_item_id) WHERE item_variant_id IS NULL@@
CREATE UNIQUE INDEX IF NOT EXISTS uk_store_inventory_variant
    ON store_inventory (catalog_item_id, item_variant_id) WHERE item_variant_id IS NOT NULL@@
CREATE INDEX IF NOT EXISTS idx_shop_catalog_items_visible
    ON shop_catalog_items (catalog_id, is_available, display_order, id)@@
CREATE INDEX IF NOT EXISTS idx_store_orders_store_status
    ON store_orders (store_id, status, created_at)@@
CREATE INDEX IF NOT EXISTS idx_service_bookings_resource_time
    ON service_bookings (resource_id, start_at, end_at)@@

DO $$
DECLARE
    item record;
BEGIN
    FOR item IN SELECT * FROM (VALUES
        ('stores', 'fk_stores_scene_building', 'FOREIGN KEY (scene_id, building_id) REFERENCES scenes (id, building_id)'),
        ('shop_catalog_items', 'fk_catalog_item_store', 'FOREIGN KEY (catalog_id, store_id) REFERENCES shop_catalogs (id, store_id)'),
        ('catalog_item_variants', 'fk_catalog_variant_item_product', 'FOREIGN KEY (catalog_item_id, product_id) REFERENCES shop_catalog_items (id, product_id)'),
        ('catalog_item_variants', 'fk_catalog_variant_product', 'FOREIGN KEY (variant_id, product_id) REFERENCES product_variants (id, product_id)'),
        ('product_modifiers', 'fk_modifier_group_item', 'FOREIGN KEY (group_id, catalog_item_id) REFERENCES product_modifier_groups (id, catalog_item_id)'),
        ('store_inventory', 'fk_inventory_variant_item', 'FOREIGN KEY (item_variant_id, catalog_item_id) REFERENCES catalog_item_variants (id, catalog_item_id)'),
        ('store_order_items', 'fk_order_item_order_store', 'FOREIGN KEY (order_id, store_id) REFERENCES store_orders (id, store_id)'),
        ('store_order_items', 'fk_order_item_catalog_store', 'FOREIGN KEY (catalog_item_id, store_id) REFERENCES shop_catalog_items (id, store_id)'),
        ('store_order_items', 'fk_order_item_variant', 'FOREIGN KEY (item_variant_id, catalog_item_id) REFERENCES catalog_item_variants (id, catalog_item_id)'),
        ('store_order_item_options', 'fk_order_option_item', 'FOREIGN KEY (order_item_id, catalog_item_id) REFERENCES store_order_items (id, catalog_item_id)'),
        ('store_order_item_options', 'fk_order_option_modifier', 'FOREIGN KEY (modifier_id, catalog_item_id) REFERENCES product_modifiers (id, catalog_item_id)'),
        ('store_payments', 'fk_store_payment_order_amount', 'FOREIGN KEY (order_id, amount, currency) REFERENCES store_orders (id, total, currency)'),
        ('shop_catalogs', 'chk_store_catalog_currency', 'CHECK (currency ~ ''^[A-Z]{3}$'')'),
        ('products', 'chk_store_product_status', 'CHECK (status IN (''ACTIVE'', ''INACTIVE'', ''DRAFT'', ''ARCHIVED''))'),
        ('store_orders', 'chk_store_order_amount', 'CHECK (total >= 0 AND total < ''Infinity''::numeric AND currency ~ ''^[A-Z]{3}$'' AND status IN (''CONFIRMED'', ''PREPARING'', ''READY'', ''COMPLETED'', ''CANCELLED''))'),
        ('shop_catalog_items', 'chk_catalog_item_price', 'CHECK (unit_price >= 0 AND unit_price < ''Infinity''::numeric AND display_order >= 0)'),
        ('catalog_item_variants', 'chk_catalog_variant_price', 'CHECK (unit_price >= 0 AND unit_price < ''Infinity''::numeric)'),
        ('product_modifier_groups', 'chk_modifier_group_bounds', 'CHECK (min_selections >= 0 AND max_selections >= min_selections AND display_order >= 0)'),
        ('product_modifiers', 'chk_modifier_price', 'CHECK (abs(price_delta) < ''Infinity''::numeric AND display_order >= 0)'),
        ('store_inventory', 'chk_store_inventory_quantity', 'CHECK (quantity >= 0)'),
        ('store_order_items', 'chk_store_order_item_amount', 'CHECK (quantity > 0 AND unit_price >= 0 AND unit_price < ''Infinity''::numeric AND line_total = unit_price * quantity)'),
        ('store_order_item_options', 'chk_store_order_option_amount', 'CHECK (abs(price_delta) < ''Infinity''::numeric)'),
        ('game_wallets', 'chk_game_wallet_balance', 'CHECK (balance >= 0 AND balance < ''Infinity''::numeric AND currency ~ ''^[A-Z]{3}$'')'),
        ('store_payments', 'chk_store_payment_amount', 'CHECK (amount >= 0 AND amount < ''Infinity''::numeric AND currency ~ ''^[A-Z]{3}$'' AND status IN (''PAID'', ''REFUNDED''))'),
        ('inventory_movements', 'chk_inventory_movement_kind_delta', 'CHECK ((kind = ''SALE'' AND delta < 0 AND order_id IS NOT NULL AND request_key IS NULL) OR (kind = ''REFUND'' AND delta > 0 AND order_id IS NOT NULL AND request_key IS NULL) OR (kind = ''RESTOCK'' AND delta > 0 AND order_id IS NULL AND request_key IS NOT NULL))'),
        ('service_bookings', 'chk_service_booking_range', 'CHECK (start_at < end_at AND status IN (''CONFIRMED'', ''CANCELLED''))'),
        ('store_services', 'chk_store_service_price', 'CHECK ((price IS NULL AND currency IS NULL) OR (price IS NOT NULL AND price >= 0 AND price < ''Infinity''::numeric AND currency IS NOT NULL AND currency ~ ''^[A-Z]{3}$''))'),
        ('npc_work_executions', 'chk_npc_work_status', 'CHECK (status IN (''ASSIGNED'', ''IN_PROGRESS'', ''COMPLETED'', ''CANCELLED''))')
    ) AS constraints_to_add(table_name, constraint_name, definition)
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = to_regclass(item.table_name) AND conname = item.constraint_name
        ) THEN
            EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I %s',
                item.table_name, item.constraint_name, item.definition);
        END IF;
    END LOOP;
    ALTER TABLE inventory_movements DROP CONSTRAINT IF EXISTS chk_inventory_movement_delta;
    -- Hibernate may have generated this check before RESTOCK was introduced.
    ALTER TABLE inventory_movements DROP CONSTRAINT IF EXISTS inventory_movements_kind_check;
    ALTER TABLE inventory_movements ALTER COLUMN order_id DROP NOT NULL;
END
$$@@

-- Serialize category reparenting so concurrent edits cannot introduce a cycle.
CREATE OR REPLACE FUNCTION fn_guard_store_category_cycle()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    has_cycle boolean;
BEGIN
    IF NEW.parent_id IS NULL THEN
        RETURN NEW;
    END IF;
    PERFORM pg_advisory_xact_lock(62003);
    WITH RECURSIVE ancestors AS (
        SELECT id, parent_id FROM product_categories WHERE id = NEW.parent_id
        UNION
        SELECT c.id, c.parent_id FROM product_categories c JOIN ancestors a ON c.id = a.parent_id
    )
    SELECT EXISTS (SELECT 1 FROM ancestors WHERE id = NEW.id) INTO has_cycle;
    IF has_cycle OR NEW.id = NEW.parent_id THEN
        RAISE EXCEPTION 'Product category hierarchy contains a cycle' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END
$$@@
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = 'product_categories'::regclass AND tgname = 'trg_store_category_cycle'
    ) THEN
        CREATE TRIGGER trg_store_category_cycle
            BEFORE INSERT OR UPDATE OF parent_id ON product_categories
            FOR EACH ROW EXECUTE FUNCTION fn_guard_store_category_cycle();
    END IF;
END
$$@@

-- Built-in range GiST operators avoid requiring the btree_gist extension.
-- Half-open intervals allow adjacent bookings for the same resource.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'service_bookings'::regclass AND conname = 'ex_service_booking_overlap'
    ) THEN
        ALTER TABLE service_bookings ADD CONSTRAINT ex_service_booking_overlap
            EXCLUDE USING gist (
                int8range(resource_id, resource_id, '[]') WITH &&,
                tstzrange(start_at, end_at, '[)') WITH &&
            ) WHERE (status = 'CONFIRMED');
    END IF;
END
$$@@
