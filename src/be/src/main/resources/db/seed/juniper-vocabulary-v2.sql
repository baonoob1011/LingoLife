-- Idempotent development/test seed for Juniper Coffee vocabulary and catalog.
-- Hibernate creates the schema first. No existing row is updated or deleted.
INSERT INTO object_categories (code, name, description, parent_category_id, created_at, updated_at, version)
SELECT 'INTERIOR_FURNITURE', 'Interior furniture', 'Reusable interior object definitions', NULL, now(), now(), 0
WHERE NOT EXISTS (SELECT 1 FROM object_categories WHERE code = 'INTERIOR_FURNITURE')@@

INSERT INTO object_definitions (code, name, description, schema_version, status, asset_id, category_id, default_properties, created_at, updated_at, version)
SELECT item.code, item.name, NULL, 1, 'ACTIVE', NULL, category.id, '{"renderer":"vocabulary-anchor"}'::jsonb, now(), now(), 0
FROM (VALUES
    ('CAFE_COUNTER', 'Cafe service counter'),
    ('CAFE_ESPRESSO', 'Espresso machine'),
    ('CAFE_GRINDER', 'Coffee grinder'),
    ('CAFE_COUNTER_DECOR', 'Counter drinkware and decor'),
    ('CAFE_PASTRY', 'Pastry display case'),
    ('CAFE_POS', 'Point of sale terminal'),
    ('CAFE_MENU_BOARD', 'Menu board'),
    ('CAFE_COFFEE_CUP', 'Coffee cup'),
    ('CAFE_PAPER_CUP', 'Paper cup'),
    ('CAFE_WINDOW', 'Window'),
    ('CAFE_PENDANT_LIGHT', 'Pendant light'),
    ('CAFE_REFRIGERATOR', 'Refrigerator'),
    ('CAFE_MILK_CARTON', 'Milk carton'),
    ('CAFE_SUGAR_DISPENSER', 'Sugar dispenser'),
    ('CAFE_SPECIALS_BOARD', 'Today specials board'),
    ('CAFE_CONDIMENT_STATION', 'Condiment station'),
    ('CAFE_TRASH_RECYCLING', 'Trash and recycling bin'),
    ('CAFE_LOUNGE_SEATING', 'Lounge sofa'),
    ('CAFE_WORK_TABLE', 'Work table and laptop'),
    ('CAFE_RESTROOM_SIGN', 'Restroom sign'),
    ('CAFE_STAFF_SIGN', 'Employees only sign'),
    ('CAFE_PICKUP_COUNTER', 'Pickup counter'),
    ('CAFE_BEAN_GRINDER', 'Coffee grinder'),
    ('CAFE_SYRUP_BOTTLES', 'Syrup bottles'),
    ('CAFE_TIP_JAR', 'Tip jar'),
    ('CAFE_COFFEE_TABLE', 'Coffee table'),
    ('CAFE_FLOOR_LAMP', 'Floor lamp'),
    ('CAFE_DINING_TABLE', 'Dining table'),
    ('CAFE_ARMCHAIR', 'Armchair'),
    ('CAFE_POTTED_PLANT', 'Potted plant'),
    ('CAFE_FRAMED_ART', 'Wall art'),
    ('CAFE_AREA_RUG', 'Area rug'),
    ('CAFE_ENTRANCE_DOOR', 'Entrance door'),
    ('CAFE_QUEUE_SIGN', 'Queue sign'),
    ('CAFE_MILK_CARAFE', 'Milk carafe')
) AS item(code, name)
CROSS JOIN (SELECT id FROM object_categories WHERE code = 'INTERIOR_FURNITURE') category
WHERE NOT EXISTS (SELECT 1 FROM object_definitions existing WHERE existing.code = item.code)@@

INSERT INTO business_types (code, name, description, created_at, updated_at, version)
VALUES ('COFFEE_SHOP', 'Coffee shop', 'Coffee and bakery retail', now(), now(), 0)
ON CONFLICT (code) DO NOTHING@@

INSERT INTO stores (code, name, brand_name, is_active, opening_hours, business_type_id, building_id, scene_id, created_at, updated_at, version)
SELECT 'JUNIPER_COFFEE', 'Juniper Coffee', 'Juniper Coffee', true, NULL, business_type.id, building.id, scene.id, now(), now(), 0
FROM business_types business_type
JOIN buildings building ON building.code = 'cafe'
JOIN scenes scene ON scene.building_id = building.id AND scene.code = 'cafe'
WHERE business_type.code = 'COFFEE_SHOP'
  AND building.status = 'ACTIVE'
  AND scene.status = 'ACTIVE'
  AND NOT EXISTS (SELECT 1 FROM stores WHERE code = 'JUNIPER_COFFEE')@@

INSERT INTO shop_catalogs (store_id, code, name, description, currency, is_active, created_at, updated_at, version)
SELECT store.id, 'JUNIPER_MENU', 'Juniper Coffee Menu', 'Simulated in-game café menu', 'USD', true, now(), now(), 0
FROM stores store
WHERE store.code = 'JUNIPER_COFFEE'
  AND NOT EXISTS (SELECT 1 FROM shop_catalogs catalog WHERE catalog.store_id = store.id AND catalog.code = 'JUNIPER_MENU')@@

INSERT INTO product_categories (code, name, parent_id, created_at, updated_at, version)
VALUES
    ('COFFEE', 'Coffee', NULL, now(), now(), 0),
    ('TEA', 'Tea', NULL, now(), now(), 0),
    ('COLD_DRINKS', 'Cold drinks', NULL, now(), now(), 0),
    ('BAKERY', 'Bakery', NULL, now(), now(), 0)
ON CONFLICT (code) DO NOTHING@@

INSERT INTO products (code, name, description, status, category_id, object_definition_id, created_at, updated_at, version)
SELECT item.code, item.name, item.description, 'ACTIVE', category.id, NULL, now(), now(), 0
FROM (VALUES
    ('CAFE_ESPRESSO', 'Espresso', 'A concentrated coffee drink brewed by forcing hot water through finely ground coffee.', 'COFFEE'),
    ('CAFE_LATTE', 'Latte', 'Espresso combined with steamed milk.', 'COFFEE'),
    ('CAFE_CAPPUCCINO', 'Cappuccino', 'Espresso topped with steamed milk and milk foam.', 'COFFEE'),
    ('CAFE_AMERICANO', 'Americano', 'Espresso diluted with hot water.', 'COFFEE'),
    ('CAFE_MOCHA', 'Mocha', 'Espresso and chocolate combined with steamed milk.', 'COFFEE'),
    ('CAFE_MATCHA_LATTE', 'Matcha latte', 'Ground green tea blended with milk.', 'COLD_DRINKS'),
    ('CAFE_BLACK_TEA', 'Black tea', 'A brewed tea made from fully oxidized tea leaves.', 'TEA'),
    ('CAFE_CROISSANT', 'Croissant', 'A flaky, crescent-shaped pastry.', 'BAKERY'),
    ('CAFE_CHOCOLATE_MUFFIN', 'Chocolate muffin', 'A soft baked muffin with chocolate.', 'BAKERY')
) AS item(code, name, description, category_code)
JOIN product_categories category ON category.code = item.category_code
WHERE NOT EXISTS (SELECT 1 FROM products existing WHERE existing.code = item.code)@@

INSERT INTO shop_catalog_items (catalog_id, store_id, product_id, unit_price, is_available, display_order, stock_tracked, created_at, updated_at, version)
SELECT catalog.id, catalog.store_id, product.id, item.unit_price, true, item.display_order, false, now(), now(), 0
FROM (VALUES
    ('CAFE_ESPRESSO', 3.25::numeric, 1),
    ('CAFE_LATTE', 4.75::numeric, 2),
    ('CAFE_CAPPUCCINO', 4.50::numeric, 3),
    ('CAFE_AMERICANO', 3.75::numeric, 4),
    ('CAFE_MOCHA', 5.25::numeric, 5),
    ('CAFE_MATCHA_LATTE', 5.25::numeric, 6),
    ('CAFE_BLACK_TEA', 3.25::numeric, 7),
    ('CAFE_CROISSANT', 3.75::numeric, 8),
    ('CAFE_CHOCOLATE_MUFFIN', 3.95::numeric, 9)
) AS item(product_code, unit_price, display_order)
JOIN products product ON product.code = item.product_code
JOIN stores store ON store.code = 'JUNIPER_COFFEE'
JOIN shop_catalogs catalog ON catalog.store_id = store.id AND catalog.code = 'JUNIPER_MENU'
WHERE NOT EXISTS (
    SELECT 1 FROM shop_catalog_items existing
    WHERE existing.catalog_id = catalog.id AND existing.product_id = product.id
)@@

INSERT INTO product_variants (product_id, sku, name, is_active, created_at, updated_at, version)
SELECT product.id, product.code || '-' || size.code, size.name, true, now(), now(), 0
FROM products product
CROSS JOIN (VALUES ('SMALL', 'Small'), ('MEDIUM', 'Medium'), ('LARGE', 'Large')) size(code, name)
WHERE product.code IN (
    'CAFE_ESPRESSO', 'CAFE_LATTE', 'CAFE_CAPPUCCINO', 'CAFE_AMERICANO',
    'CAFE_MOCHA', 'CAFE_MATCHA_LATTE', 'CAFE_BLACK_TEA'
)
ON CONFLICT (sku) DO NOTHING@@

INSERT INTO catalog_item_variants (catalog_item_id, variant_id, product_id, unit_price, is_available, created_at, updated_at, version)
SELECT item.id, variant.id, item.product_id,
       item.unit_price + size.price_delta, true, now(), now(), 0
FROM shop_catalog_items item
JOIN products product ON product.id = item.product_id
JOIN product_variants variant ON variant.product_id = product.id
JOIN (VALUES ('SMALL', -0.50::numeric), ('MEDIUM', 0.00::numeric), ('LARGE', 0.75::numeric)) size(code, price_delta)
  ON variant.sku = product.code || '-' || size.code
WHERE product.code IN (
    'CAFE_ESPRESSO', 'CAFE_LATTE', 'CAFE_CAPPUCCINO', 'CAFE_AMERICANO',
    'CAFE_MOCHA', 'CAFE_MATCHA_LATTE', 'CAFE_BLACK_TEA'
)
AND NOT EXISTS (
    SELECT 1 FROM catalog_item_variants existing
    WHERE existing.catalog_item_id = item.id AND existing.variant_id = variant.id
)@@

INSERT INTO product_modifier_groups (catalog_item_id, code, name, min_selections, max_selections, display_order, created_at, updated_at, version)
SELECT item.id, group_spec.code, group_spec.name, 0, group_spec.max_selections, group_spec.display_order, now(), now(), 0
FROM shop_catalog_items item
JOIN products product ON product.id = item.product_id
CROSS JOIN (VALUES
    ('TEMPERATURE', 'Temperature', 1, 1),
    ('SUGAR', 'Sugar', 1, 2)
) group_spec(code, name, max_selections, display_order)
WHERE product.code IN (
    'CAFE_ESPRESSO', 'CAFE_LATTE', 'CAFE_CAPPUCCINO', 'CAFE_AMERICANO',
    'CAFE_MOCHA', 'CAFE_MATCHA_LATTE', 'CAFE_BLACK_TEA'
)
AND NOT EXISTS (
    SELECT 1 FROM product_modifier_groups existing
    WHERE existing.catalog_item_id = item.id AND existing.code = group_spec.code
)
UNION ALL
SELECT item.id, group_spec.code, group_spec.name, 0, group_spec.max_selections, group_spec.display_order, now(), now(), 0
FROM shop_catalog_items item
JOIN products product ON product.id = item.product_id
CROSS JOIN (VALUES ('MILK', 'Milk choice', 1, 3)) group_spec(code, name, max_selections, display_order)
WHERE product.code IN ('CAFE_LATTE', 'CAFE_CAPPUCCINO', 'CAFE_MOCHA', 'CAFE_MATCHA_LATTE')
AND NOT EXISTS (
    SELECT 1 FROM product_modifier_groups existing
    WHERE existing.catalog_item_id = item.id AND existing.code = group_spec.code
)
UNION ALL
SELECT item.id, 'EXTRAS', 'Extras', 0, 2, 4, now(), now(), 0
FROM shop_catalog_items item
JOIN products product ON product.id = item.product_id
WHERE product.code IN ('CAFE_ESPRESSO', 'CAFE_LATTE', 'CAFE_CAPPUCCINO', 'CAFE_AMERICANO', 'CAFE_MOCHA')
AND NOT EXISTS (
    SELECT 1 FROM product_modifier_groups existing
    WHERE existing.catalog_item_id = item.id AND existing.code = 'EXTRAS'
)@@

INSERT INTO product_modifiers (group_id, catalog_item_id, code, name, price_delta, is_available, display_order, created_at, updated_at, version)
SELECT modifier_group.id, modifier_group.catalog_item_id, modifier.code, modifier.name, modifier.price_delta, true, modifier.display_order, now(), now(), 0
FROM product_modifier_groups modifier_group
JOIN shop_catalog_items item ON item.id = modifier_group.catalog_item_id
JOIN products product ON product.id = item.product_id
JOIN (VALUES
    ('TEMPERATURE', 'HOT', 'Hot', 0.00::numeric, 1),
    ('TEMPERATURE', 'ICED', 'Iced', 0.00::numeric, 2),
    ('SUGAR', 'LESS_SUGAR', 'Less sugar', 0.00::numeric, 1),
    ('SUGAR', 'EXTRA_SUGAR', 'Extra sugar', 0.00::numeric, 2),
    ('MILK', 'OAT_MILK', 'Oat milk', 0.70::numeric, 1),
    ('MILK', 'SOY_MILK', 'Soy milk', 0.70::numeric, 2),
    ('EXTRAS', 'EXTRA_ESPRESSO_SHOT', 'Extra espresso shot', 1.00::numeric, 1)
) modifier(group_code, code, name, price_delta, display_order)
  ON modifier.group_code = modifier_group.code
WHERE (modifier.code NOT IN ('OAT_MILK', 'SOY_MILK') OR product.code IN ('CAFE_LATTE', 'CAFE_CAPPUCCINO', 'CAFE_MOCHA', 'CAFE_MATCHA_LATTE'))
  AND (modifier.code <> 'EXTRA_ESPRESSO_SHOT' OR product.code IN ('CAFE_ESPRESSO', 'CAFE_LATTE', 'CAFE_CAPPUCCINO', 'CAFE_AMERICANO', 'CAFE_MOCHA'))
  AND NOT EXISTS (
      SELECT 1 FROM product_modifiers existing
      WHERE existing.group_id = modifier_group.id AND existing.code = modifier.code
  )@@

INSERT INTO vocabulary_terms (term, normalized_term, language_code, term_type, part_of_speech, is_active, created_at, updated_at, version)
VALUES
    ('Espresso machine', 'espresso machine', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Pastry display case', 'pastry display case', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('POS terminal', 'pos terminal', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Menu board', 'menu board', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Coffee beans and syrups', 'coffee beans and syrups', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Takeaway cup and sleeve', 'takeaway cup and sleeve', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Today specials board', 'today specials board', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Condiment station', 'condiment station', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Trash and recycling bin', 'trash and recycling bin', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Lounge sofa', 'lounge sofa', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Work table and laptop', 'work table and laptop', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Restroom', 'restroom', 'en-US', 'WORD', 'NOUN', true, now(), now(), 0),
    ('Employees only', 'employees only', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Pickup counter', 'pickup counter', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Order counter', 'order counter', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Coffee cup', 'coffee cup', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Paper cup', 'paper cup', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Table', 'table', 'en-US', 'WORD', 'NOUN', true, now(), now(), 0),
    ('Chair', 'chair', 'en-US', 'WORD', 'NOUN', true, now(), now(), 0),
    ('Window', 'window', 'en-US', 'WORD', 'NOUN', true, now(), now(), 0),
    ('Pendant light', 'pendant light', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Refrigerator', 'refrigerator', 'en-US', 'WORD', 'NOUN', true, now(), now(), 0),
    ('Milk carton', 'milk carton', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Sugar dispenser', 'sugar dispenser', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Espresso', 'espresso', 'en-US', 'WORD', 'NOUN', true, now(), now(), 0),
    ('Latte', 'latte', 'en-US', 'WORD', 'NOUN', true, now(), now(), 0),
    ('Cappuccino', 'cappuccino', 'en-US', 'WORD', 'NOUN', true, now(), now(), 0),
    ('Americano', 'americano', 'en-US', 'WORD', 'NOUN', true, now(), now(), 0),
    ('Mocha', 'mocha', 'en-US', 'WORD', 'NOUN', true, now(), now(), 0),
    ('Matcha latte', 'matcha latte', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Black tea', 'black tea', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Croissant', 'croissant', 'en-US', 'WORD', 'NOUN', true, now(), now(), 0),
    ('Chocolate muffin', 'chocolate muffin', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Coffee grinder', 'coffee grinder', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Syrup bottles', 'syrup bottles', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Tip jar', 'tip jar', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Coffee table', 'coffee table', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Floor lamp', 'floor lamp', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Dining table', 'dining table', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Armchair', 'armchair', 'en-US', 'WORD', 'NOUN', true, now(), now(), 0),
    ('Potted plant', 'potted plant', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Wall art', 'wall art', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Area rug', 'area rug', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Entrance door', 'entrance door', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Queue sign', 'queue sign', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0),
    ('Milk carafe', 'milk carafe', 'en-US', 'PHRASE', 'NOUN_PHRASE', true, now(), now(), 0)
ON CONFLICT (normalized_term, language_code, part_of_speech) DO NOTHING@@

INSERT INTO vocabulary_senses (term_id, sense_code, definition_en, context_note, cefr_level, difficulty_score, is_active, created_at, updated_at, version)
SELECT term.id, 'GENERAL', data.definition_en, data.context_note, NULL, NULL, true, now(), now(), 0
FROM (VALUES
    ('espresso machine', 'A machine that makes espresso by forcing hot water through finely ground coffee.', 'Coffee equipment'),
    ('pastry display case', 'A glass cabinet used to show pastries and baked goods.', 'Bakery display'),
    ('pos terminal', 'An electronic device used to accept and record payments at a point of sale.', 'Payment counter'),
    ('menu board', 'A board that displays the food and drinks available for order.', 'Ordering area'),
    ('coffee beans and syrups', 'Coffee beans and flavored liquids used to prepare coffee drinks.', 'Barista workstation'),
    ('takeaway cup and sleeve', 'A disposable cup and an insulating cover for a drink taken away.', 'To-go order'),
    ('today specials board', 'A board showing featured food or drinks for the current day.', 'Cafe signage'),
    ('condiment station', 'A self-service area with items customers add to food or drinks.', 'Customer area'),
    ('trash and recycling bin', 'Containers used to discard or recycle waste.', 'Cafe cleanup'),
    ('lounge sofa', 'A long, comfortable seat for several people.', 'Cafe seating'),
    ('work table and laptop', 'A table used for working with a portable computer.', 'Cafe workspace'),
    ('restroom', 'A room with a toilet and a sink for guests.', 'Public place'),
    ('employees only', 'A sign or phrase indicating that an area is restricted to staff.', 'Restricted area'),
    ('pickup counter', 'A counter where customers collect completed orders.', 'Order collection'),
    ('order counter', 'A counter where customers place an order.', 'Ordering area'),
    ('coffee cup', 'A cup used for serving coffee.', 'Drinkware'),
    ('paper cup', 'A disposable cup made primarily from paper.', 'Takeaway drinkware'),
    ('table', 'A piece of furniture with a flat top used for eating or working.', 'Cafe furniture'),
    ('chair', 'A seat for one person, usually with a back.', 'Cafe furniture'),
    ('window', 'An opening in a wall fitted with glass to let in light and provide a view.', 'Cafe interior'),
    ('pendant light', 'A light fixture suspended from the ceiling.', 'Cafe lighting'),
    ('refrigerator', 'An appliance that keeps food and drinks cold.', 'Cafe equipment'),
    ('milk carton', 'A carton used to store and pour milk.', 'Drink ingredient'),
    ('sugar dispenser', 'A container used to serve sugar.', 'Condiment station'),
    ('espresso', 'A small, concentrated coffee drink made under pressure.', 'Coffee menu'),
    ('latte', 'A coffee drink made with espresso and steamed milk.', 'Coffee menu'),
    ('cappuccino', 'A coffee drink made with espresso, steamed milk, and milk foam.', 'Coffee menu'),
    ('americano', 'A coffee drink made by adding hot water to espresso.', 'Coffee menu'),
    ('mocha', 'A coffee drink that combines espresso, chocolate, and milk.', 'Coffee menu'),
    ('matcha latte', 'A drink made with matcha green tea and milk.', 'Tea menu'),
    ('black tea', 'Tea made from fully oxidized leaves of the tea plant.', 'Tea menu'),
    ('croissant', 'A flaky, crescent-shaped pastry.', 'Bakery menu'),
    ('chocolate muffin', 'A small baked cake containing chocolate.', 'Bakery menu'),
    ('coffee grinder', 'A machine that grinds roasted coffee beans before brewing.', 'Barista equipment'),
    ('syrup bottles', 'Bottles with pumps holding flavored syrups for drinks.', 'Barista workstation'),
    ('tip jar', 'A container at the counter where customers may leave gratuities.', 'Payment counter'),
    ('coffee table', 'A low table placed in front of a sofa for drinks and books.', 'Lounge area'),
    ('floor lamp', 'A tall standing lamp that illuminates a seating area.', 'Cafe lighting'),
    ('dining table', 'A table where guests sit to enjoy food and drinks.', 'Cafe furniture'),
    ('armchair', 'A comfortable single seat with side rests for the arms.', 'Cafe seating'),
    ('potted plant', 'An indoor plant grown in a decorative pot.', 'Cafe decor'),
    ('wall art', 'Framed artwork hung on the wall to decorate the room.', 'Cafe decor'),
    ('area rug', 'A woven rug covering part of the floor in a seating or walkway zone.', 'Cafe interior'),
    ('entrance door', 'The main door customers use to enter and exit the cafe.', 'Cafe entrance'),
    ('queue sign', 'A sign or floor marker showing where customers should wait in line.', 'Ordering area'),
    ('milk carafe', 'An insulated pitcher used to serve cold milk at the condiment bar.', 'Condiment station')
) AS data(normalized_term, definition_en, context_note)
JOIN vocabulary_terms term
  ON term.normalized_term = data.normalized_term
 AND term.language_code = 'en-US'
WHERE NOT EXISTS (
    SELECT 1 FROM vocabulary_senses existing
    WHERE existing.term_id = term.id AND existing.sense_code = 'GENERAL'
)@@

INSERT INTO vocabulary_translations (sense_id, language_code, translated_text, is_preferred, note, created_at, updated_at, version)
SELECT sense.id, 'vi', data.translation, true, NULL, now(), now(), 0
FROM (VALUES
    ('espresso machine', 'Máy pha cà phê espresso'),
    ('pastry display case', 'Tủ kính trưng bày bánh ngọt'),
    ('pos terminal', 'Máy thanh toán tại quầy'),
    ('menu board', 'Bảng thực đơn'),
    ('coffee beans and syrups', 'Hạt cà phê và các loại si-rô'),
    ('takeaway cup and sleeve', 'Ly mang đi và đai giấy chống nóng'),
    ('today specials board', 'Bảng món đặc biệt trong ngày'),
    ('condiment station', 'Quầy tự phục vụ gia vị'),
    ('trash and recycling bin', 'Thùng rác và thùng tái chế'),
    ('lounge sofa', 'Ghế sofa thư giãn'),
    ('work table and laptop', 'Bàn làm việc và máy tính xách tay'),
    ('restroom', 'Nhà vệ sinh'),
    ('employees only', 'Chỉ dành cho nhân viên'),
    ('pickup counter', 'Quầy nhận món'),
    ('order counter', 'Quầy gọi món'),
    ('coffee cup', 'Tách cà phê'),
    ('paper cup', 'Ly giấy'),
    ('table', 'Bàn'),
    ('chair', 'Ghế'),
    ('window', 'Cửa sổ'),
    ('pendant light', 'Đèn thả trần'),
    ('refrigerator', 'Tủ lạnh'),
    ('milk carton', 'Hộp sữa'),
    ('sugar dispenser', 'Lọ đựng đường'),
    ('espresso', 'Cà phê espresso'),
    ('latte', 'Cà phê latte'),
    ('cappuccino', 'Cà phê cappuccino'),
    ('americano', 'Cà phê Americano'),
    ('mocha', 'Cà phê mocha'),
    ('matcha latte', 'Trà xanh matcha pha sữa'),
    ('black tea', 'Trà đen'),
    ('croissant', 'Bánh sừng bò'),
    ('chocolate muffin', 'Bánh muffin sô-cô-la'),
    ('coffee grinder', 'Máy xay cà phê'),
    ('syrup bottles', 'Chai si-rô'),
    ('tip jar', 'Hũ tiền boa'),
    ('coffee table', 'Bàn trà thấp'),
    ('floor lamp', 'Đèn cây đứng'),
    ('dining table', 'Bàn ăn'),
    ('armchair', 'Ghế bành'),
    ('potted plant', 'Cây cảnh trong chậu'),
    ('wall art', 'Tranh treo tường'),
    ('area rug', 'Thảm trải sàn'),
    ('entrance door', 'Cửa ra vào'),
    ('queue sign', 'Biển xếp hàng'),
    ('milk carafe', 'Bình đựng sữa')
) AS data(normalized_term, translation)
JOIN vocabulary_terms term
  ON term.normalized_term = data.normalized_term AND term.language_code = 'en-US'
JOIN vocabulary_senses sense ON sense.term_id = term.id AND sense.sense_code = 'GENERAL'
ON CONFLICT (sense_id, language_code, translated_text) DO NOTHING@@

INSERT INTO vocabulary_examples (sense_id, sentence, language_code, context, cefr_level, is_active, created_at, updated_at, version)
SELECT sense.id, data.sentence, 'en-US', data.context, NULL, true, now(), now(), 0
FROM (VALUES
    ('espresso machine', 'The espresso machine is behind the counter.', 'Cafe layout'),
    ('pastry display case', 'Could I get a croissant from the pastry display case?', 'Ordering'),
    ('pos terminal', 'Please tap your card on the POS terminal.', 'Payment'),
    ('menu board', 'The seasonal drinks are on the menu board.', 'Ordering'),
    ('coffee beans and syrups', 'Can I add a pump of syrup to my latte?', 'Customizing a drink'),
    ('takeaway cup and sleeve', 'I need a sleeve for my hot drink.', 'Takeaway order'),
    ('today specials board', 'Today’s special is written on the board.', 'Cafe signage'),
    ('condiment station', 'Straws and napkins are at the condiment station.', 'Customer area'),
    ('trash and recycling bin', 'Please put the empty cup in the recycling bin.', 'Cafe cleanup'),
    ('lounge sofa', 'Let’s sit on the lounge sofa by the window.', 'Cafe seating'),
    ('work table and laptop', 'I need a work table near an outlet.', 'Cafe workspace'),
    ('restroom', 'Excuse me, where is the restroom?', 'Asking for directions'),
    ('employees only', 'That door says employees only.', 'Restricted area'),
    ('pickup counter', 'Your drink is ready at the pickup counter.', 'Order collection'),
    ('order counter', 'Please order at the counter.', 'Ordering'),
    ('coffee cup', 'The coffee cup is on the table.', 'Cafe table'),
    ('paper cup', 'Would you like a lid for your paper cup?', 'Takeaway order'),
    ('table', 'We found a table near the window.', 'Cafe seating'),
    ('chair', 'Is this chair available?', 'Cafe seating'),
    ('window', 'We sat by the window.', 'Cafe seating'),
    ('pendant light', 'A pendant light hangs above the counter.', 'Cafe interior'),
    ('refrigerator', 'The milk is in the refrigerator.', 'Cafe workstation'),
    ('milk carton', 'The barista opened a new milk carton.', 'Cafe workstation'),
    ('sugar dispenser', 'You can add sugar from the dispenser.', 'Condiment station'),
    ('espresso', 'I would like an espresso, please.', 'Ordering'),
    ('latte', 'I would like a latte, please.', 'Ordering'),
    ('cappuccino', 'Can I have a cappuccino?', 'Ordering'),
    ('americano', 'I would like an iced Americano.', 'Ordering'),
    ('mocha', 'Could I get a mocha with oat milk?', 'Ordering'),
    ('matcha latte', 'Can I have a matcha latte?', 'Ordering'),
    ('black tea', 'I would like a cup of black tea.', 'Ordering'),
    ('croissant', 'Could I have a croissant, please?', 'Ordering'),
    ('chocolate muffin', 'I would like a chocolate muffin.', 'Ordering'),
    ('coffee grinder', 'The barista uses the coffee grinder for fresh espresso.', 'Barista equipment'),
    ('syrup bottles', 'Do you have vanilla or caramel in those syrup bottles?', 'Customizing a drink'),
    ('tip jar', 'I left a dollar in the tip jar by the register.', 'Payment'),
    ('coffee table', 'Set your latte down on the coffee table.', 'Lounge area'),
    ('floor lamp', 'The warm floor lamp makes this corner cozy for reading.', 'Cafe lighting'),
    ('dining table', 'Let’s grab that open dining table near the counter.', 'Cafe seating'),
    ('armchair', 'This leather armchair is super comfortable.', 'Cafe seating'),
    ('potted plant', 'The tall potted plant brightens up the corner.', 'Cafe decor'),
    ('wall art', 'I love the framed coffee wall art between the windows.', 'Cafe decor'),
    ('area rug', 'Follow the area rug straight to the counter.', 'Cafe interior'),
    ('entrance door', 'Please pull the entrance door on your way out.', 'Cafe entrance'),
    ('queue sign', 'The queue sign says please wait here to order.', 'Ordering'),
    ('milk carafe', 'You can pour extra milk from the milk carafe.', 'Condiment station')
) AS data(normalized_term, sentence, context)
JOIN vocabulary_terms term
  ON term.normalized_term = data.normalized_term AND term.language_code = 'en-US'
JOIN vocabulary_senses sense ON sense.term_id = term.id AND sense.sense_code = 'GENERAL'
WHERE NOT EXISTS (
    SELECT 1 FROM vocabulary_examples existing
    WHERE existing.sense_id = sense.id AND existing.language_code = 'en-US' AND existing.sentence = data.sentence
)@@

-- Reusable café transaction, ingredient, and customer/staff phrase vocabulary.
-- Sentence terms intentionally have no part of speech; the NOT EXISTS check uses NULL-safe equality.
INSERT INTO vocabulary_terms (term, normalized_term, language_code, term_type, part_of_speech, is_active, created_at, updated_at, version)
SELECT data.term, data.normalized_term, 'en-US', data.term_type, data.part_of_speech, true, now(), now(), 0
FROM (VALUES
    ('Order', 'order', 'WORD', 'NOUN'),
    ('Receipt', 'receipt', 'WORD', 'NOUN'),
    ('Payment', 'payment', 'WORD', 'NOUN'),
    ('Cash', 'cash', 'WORD', 'NOUN'),
    ('Change', 'change', 'WORD', 'NOUN'),
    ('Credit card', 'credit card', 'PHRASE', 'NOUN_PHRASE'),
    ('Takeaway', 'takeaway', 'WORD', 'NOUN'),
    ('Dine in', 'dine in', 'PHRASE', 'VERB_PHRASE'),
    ('Milk', 'milk', 'WORD', 'NOUN'),
    ('Oat milk', 'oat milk', 'PHRASE', 'NOUN_PHRASE'),
    ('Soy milk', 'soy milk', 'PHRASE', 'NOUN_PHRASE'),
    ('Whipped cream', 'whipped cream', 'PHRASE', 'NOUN_PHRASE'),
    ('Coffee beans', 'coffee beans', 'PHRASE', 'NOUN_PHRASE'),
    ('I''d like a latte, please.', 'i''d like a latte please', 'SENTENCE', NULL),
    ('What sizes do you have?', 'what sizes do you have', 'SENTENCE', NULL),
    ('Can I have it iced?', 'can i have it iced', 'SENTENCE', NULL),
    ('Could I have less sugar?', 'could i have less sugar', 'SENTENCE', NULL),
    ('How much is it?', 'how much is it', 'SENTENCE', NULL),
    ('Can I pay by card?', 'can i pay by card', 'SENTENCE', NULL),
    ('Would you like a receipt?', 'would you like a receipt', 'SENTENCE', NULL),
    ('Your order is ready.', 'your order is ready', 'SENTENCE', NULL)
) AS data(term, normalized_term, term_type, part_of_speech)
WHERE NOT EXISTS (
    SELECT 1 FROM vocabulary_terms existing
    WHERE existing.normalized_term = data.normalized_term
      AND existing.language_code = 'en-US'
      AND existing.part_of_speech IS NOT DISTINCT FROM data.part_of_speech
)@@

INSERT INTO vocabulary_senses (term_id, sense_code, definition_en, context_note, cefr_level, difficulty_score, is_active, created_at, updated_at, version)
SELECT term.id, 'GENERAL', data.definition_en, data.context_note, NULL, NULL, true, now(), now(), 0
FROM (VALUES
    ('order', 'A request for food or drinks that a customer wants to buy.', 'Cafe transaction'),
    ('receipt', 'A document that shows what was purchased and paid for.', 'Cafe transaction'),
    ('payment', 'The act of paying money for goods or services.', 'Cafe transaction'),
    ('cash', 'Money in the form of notes and coins.', 'Cafe payment'),
    ('change', 'Money returned when a customer pays more than the price.', 'Cafe payment'),
    ('credit card', 'A payment card that lets the cardholder pay for purchases using credit.', 'Cafe payment'),
    ('takeaway', 'Food or a drink prepared to be taken away and consumed elsewhere.', 'Cafe order'),
    ('dine in', 'To eat or drink at the place where it was purchased.', 'Cafe order'),
    ('milk', 'A drink or ingredient produced by mammals and commonly added to coffee.', 'Drink ingredient'),
    ('oat milk', 'A plant-based drink made from oats and used as a milk alternative.', 'Drink ingredient'),
    ('soy milk', 'A plant-based drink made from soybeans and used as a milk alternative.', 'Drink ingredient'),
    ('whipped cream', 'Cream that has been beaten until it is light and fluffy.', 'Drink topping'),
    ('coffee beans', 'The seeds of coffee plants that are roasted and ground to make coffee.', 'Coffee ingredient'),
    ('i''d like a latte please', 'A polite way to order a latte.', 'Ordering phrase'),
    ('what sizes do you have', 'A question asking which drink or food sizes are available.', 'Ordering phrase'),
    ('can i have it iced', 'A polite request to serve a drink cold with ice.', 'Customizing a drink'),
    ('could i have less sugar', 'A polite request to reduce the amount of sugar in a drink.', 'Customizing a drink'),
    ('how much is it', 'A question asking for the price of an item.', 'Price question'),
    ('can i pay by card', 'A question asking whether card payment is accepted.', 'Payment phrase'),
    ('would you like a receipt', 'A polite staff question offering the customer a receipt.', 'Staff phrase'),
    ('your order is ready', 'A staff phrase telling a customer that their order can be collected.', 'Staff phrase')
) AS data(normalized_term, definition_en, context_note)
JOIN vocabulary_terms term
  ON term.normalized_term = data.normalized_term AND term.language_code = 'en-US'
WHERE NOT EXISTS (
    SELECT 1 FROM vocabulary_senses existing
    WHERE existing.term_id = term.id AND existing.sense_code = 'GENERAL'
)@@

INSERT INTO vocabulary_translations (sense_id, language_code, translated_text, is_preferred, note, created_at, updated_at, version)
SELECT sense.id, 'vi', data.translation, true, NULL, now(), now(), 0
FROM (VALUES
    ('order', 'Đơn gọi món'),
    ('receipt', 'Biên lai'),
    ('payment', 'Thanh toán'),
    ('cash', 'Tiền mặt'),
    ('change', 'Tiền thối lại'),
    ('credit card', 'Thẻ tín dụng'),
    ('takeaway', 'Đồ ăn hoặc thức uống mang đi'),
    ('dine in', 'Dùng tại quán'),
    ('milk', 'Sữa'),
    ('oat milk', 'Sữa yến mạch'),
    ('soy milk', 'Sữa đậu nành'),
    ('whipped cream', 'Kem tươi đánh bông'),
    ('coffee beans', 'Hạt cà phê'),
    ('i''d like a latte please', 'Cho mình một ly latte.'),
    ('what sizes do you have', 'Quán có những cỡ nào?'),
    ('can i have it iced', 'Cho mình món này pha đá được không?'),
    ('could i have less sugar', 'Cho mình ít đường hơn được không?'),
    ('how much is it', 'Món này giá bao nhiêu?'),
    ('can i pay by card', 'Mình thanh toán bằng thẻ được không?'),
    ('would you like a receipt', 'Bạn có muốn lấy biên lai không?'),
    ('your order is ready', 'Đơn của bạn đã sẵn sàng.')
) AS data(normalized_term, translation)
JOIN vocabulary_terms term
  ON term.normalized_term = data.normalized_term AND term.language_code = 'en-US'
JOIN vocabulary_senses sense ON sense.term_id = term.id AND sense.sense_code = 'GENERAL'
ON CONFLICT (sense_id, language_code, translated_text) DO NOTHING@@

INSERT INTO vocabulary_examples (sense_id, sentence, language_code, context, cefr_level, is_active, created_at, updated_at, version)
SELECT sense.id, data.sentence, 'en-US', data.context, NULL, true, now(), now(), 0
FROM (VALUES
    ('espresso machine', 'The barista is using the espresso machine.', 'Cafe workstation'),
    ('order', 'I placed an order for two drinks.', 'Cafe transaction'),
    ('receipt', 'Could I have a receipt, please?', 'Cafe transaction'),
    ('payment', 'Payment is due at the counter.', 'Cafe transaction'),
    ('cash', 'Can I pay in cash?', 'Cafe payment'),
    ('change', 'The cashier gave me my change.', 'Cafe payment'),
    ('credit card', 'Do you accept credit cards?', 'Cafe payment'),
    ('takeaway', 'This drink is for takeaway.', 'Cafe order'),
    ('dine in', 'Is that for dine in or takeaway?', 'Cafe order'),
    ('milk', 'Would you like whole milk or oat milk?', 'Drink ingredients'),
    ('oat milk', 'Can I get my latte with oat milk?', 'Drink ingredients'),
    ('soy milk', 'Do you have soy milk?', 'Drink ingredients'),
    ('whipped cream', 'Could you add whipped cream?', 'Drink topping'),
    ('coffee beans', 'These coffee beans are roasted in small batches.', 'Coffee ingredient'),
    ('i''d like a latte please', 'I''d like a latte with oat milk, please.', 'Ordering'),
    ('what sizes do you have', 'What sizes do you have for the cold brew?', 'Ordering'),
    ('can i have it iced', 'Can I have the mocha iced?', 'Customizing a drink'),
    ('could i have less sugar', 'Could I have less sugar in my tea?', 'Customizing a drink'),
    ('how much is it', 'How much is it for a large latte?', 'Price question'),
    ('can i pay by card', 'Can I pay by card at this counter?', 'Payment'),
    ('would you like a receipt', 'Would you like a printed receipt?', 'Staff phrase'),
    ('your order is ready', 'Your order is ready at the pickup counter.', 'Order collection')
) AS data(normalized_term, sentence, context)
JOIN vocabulary_terms term
  ON term.normalized_term = data.normalized_term AND term.language_code = 'en-US'
JOIN vocabulary_senses sense ON sense.term_id = term.id AND sense.sense_code = 'GENERAL'
WHERE NOT EXISTS (
    SELECT 1 FROM vocabulary_examples existing
    WHERE existing.sense_id = sense.id AND existing.language_code = 'en-US' AND existing.sentence = data.sentence
)@@

INSERT INTO vocabulary_example_translations (example_id, language_code, translated_sentence, created_at, updated_at, version)
SELECT example.id, 'vi', data.translation, now(), now(), 0
FROM (VALUES
    ('espresso machine', 'The barista is using the espresso machine.', 'Nhân viên pha chế đang sử dụng máy pha espresso.'),
    ('order', 'I placed an order for two drinks.', 'Tôi đã gọi hai món đồ uống.'),
    ('receipt', 'Could I have a receipt, please?', 'Cho mình xin biên lai được không?'),
    ('payment', 'Payment is due at the counter.', 'Bạn thanh toán tại quầy nhé.'),
    ('cash', 'Can I pay in cash?', 'Tôi thanh toán bằng tiền mặt được không?'),
    ('change', 'The cashier gave me my change.', 'Thu ngân trả lại tiền thối cho tôi.'),
    ('credit card', 'Do you accept credit cards?', 'Quán có nhận thẻ tín dụng không?'),
    ('takeaway', 'This drink is for takeaway.', 'Thức uống này để mang đi.'),
    ('dine in', 'Is that for dine in or takeaway?', 'Bạn dùng tại quán hay mang đi?'),
    ('milk', 'Would you like whole milk or oat milk?', 'Bạn muốn sữa tươi hay sữa yến mạch?'),
    ('oat milk', 'Can I get my latte with oat milk?', 'Cho mình latte pha với sữa yến mạch được không?'),
    ('soy milk', 'Do you have soy milk?', 'Quán có sữa đậu nành không?'),
    ('whipped cream', 'Could you add whipped cream?', 'Bạn thêm kem tươi đánh bông giúp mình được không?'),
    ('coffee beans', 'These coffee beans are roasted in small batches.', 'Những hạt cà phê này được rang theo từng mẻ nhỏ.'),
    ('i''d like a latte please', 'I''d like a latte with oat milk, please.', 'Cho mình một ly latte với sữa yến mạch.'),
    ('what sizes do you have', 'What sizes do you have for the cold brew?', 'Cold brew có những cỡ nào?'),
    ('can i have it iced', 'Can I have the mocha iced?', 'Cho mình mocha pha đá được không?'),
    ('could i have less sugar', 'Could I have less sugar in my tea?', 'Cho mình ít đường hơn trong trà được không?'),
    ('how much is it', 'How much is it for a large latte?', 'Một ly latte cỡ lớn giá bao nhiêu?'),
    ('can i pay by card', 'Can I pay by card at this counter?', 'Mình thanh toán bằng thẻ tại quầy này được không?'),
    ('would you like a receipt', 'Would you like a printed receipt?', 'Bạn có muốn lấy biên lai in không?'),
    ('your order is ready', 'Your order is ready at the pickup counter.', 'Đơn của bạn đã sẵn sàng tại quầy nhận món.')
) AS data(normalized_term, sentence, translation)
JOIN vocabulary_terms term
  ON term.normalized_term = data.normalized_term AND term.language_code = 'en-US'
JOIN vocabulary_senses sense ON sense.term_id = term.id AND sense.sense_code = 'GENERAL'
JOIN vocabulary_examples example
  ON example.sense_id = sense.id AND example.language_code = 'en-US' AND example.sentence = data.sentence
ON CONFLICT (example_id, language_code) DO NOTHING@@

INSERT INTO vocabulary_example_translations (example_id, language_code, translated_sentence, created_at, updated_at, version)
SELECT example.id, 'vi', data.translation, now(), now(), 0
FROM (VALUES
    ('espresso machine', 'Máy pha espresso ở phía sau quầy.'),
    ('pastry display case', 'Cho mình một cái bánh sừng bò trong tủ bánh được không?'),
    ('pos terminal', 'Vui lòng chạm thẻ vào máy thanh toán.'),
    ('menu board', 'Các món theo mùa được ghi trên bảng thực đơn.'),
    ('coffee beans and syrups', 'Mình thêm một lần si-rô vào latte được không?'),
    ('takeaway cup and sleeve', 'Mình cần một đai giấy cho đồ uống nóng.'),
    ('today specials board', 'Món đặc biệt hôm nay được ghi trên bảng.'),
    ('condiment station', 'Ống hút và khăn giấy ở quầy tự phục vụ gia vị.'),
    ('trash and recycling bin', 'Vui lòng bỏ ly rỗng vào thùng tái chế.'),
    ('lounge sofa', 'Mình ngồi ở ghế sofa gần cửa sổ nhé.'),
    ('work table and laptop', 'Mình cần một bàn làm việc gần ổ cắm.'),
    ('restroom', 'Xin lỗi, nhà vệ sinh ở đâu ạ?'),
    ('employees only', 'Cánh cửa đó ghi chỉ dành cho nhân viên.'),
    ('pickup counter', 'Đồ uống của bạn đã sẵn sàng ở quầy nhận món.'),
    ('order counter', 'Vui lòng gọi món tại quầy.'),
    ('coffee cup', 'Tách cà phê ở trên bàn.'),
    ('paper cup', 'Bạn có muốn nắp cho ly giấy không?'),
    ('table', 'Chúng tôi tìm được một cái bàn gần cửa sổ.'),
    ('chair', 'Chiếc ghế này còn trống không?'),
    ('window', 'Chúng tôi ngồi cạnh cửa sổ.'),
    ('pendant light', 'Một chiếc đèn thả trần nằm phía trên quầy.'),
    ('refrigerator', 'Sữa ở trong tủ lạnh.'),
    ('milk carton', 'Nhân viên pha chế mở một hộp sữa mới.'),
    ('sugar dispenser', 'Bạn có thể lấy đường từ lọ đựng.'),
    ('espresso', 'Cho mình một ly espresso.'),
    ('latte', 'Cho mình một ly latte.'),
    ('cappuccino', 'Mình gọi một ly cappuccino được không?'),
    ('americano', 'Cho mình một ly Americano đá.'),
    ('mocha', 'Cho mình mocha với sữa yến mạch được không?'),
    ('matcha latte', 'Cho mình một ly matcha latte.'),
    ('black tea', 'Cho mình một tách trà đen.'),
    ('croissant', 'Cho mình một cái bánh sừng bò.'),
    ('chocolate muffin', 'Cho mình một cái muffin sô-cô-la.'),
    ('coffee grinder', 'Nhân viên pha chế dùng máy xay cà phê để xay hạt tươi.'),
    ('syrup bottles', 'Trong mấy chai si-rô kia có vị vani hay caramel không?'),
    ('tip jar', 'Mình bỏ một đô la vào hũ tiền boa cạnh máy tính tiền.'),
    ('coffee table', 'Đặt ly latte của bạn xuống bàn trà thấp nhé.'),
    ('floor lamp', 'Chiếc đèn cây đứng ánh vàng làm góc này thật ấm cúng để đọc sách.'),
    ('dining table', 'Mình ngồi ở chiếc bàn ăn còn trống gần quầy nhé.'),
    ('armchair', 'Chiếc ghế bành bọc da này ngồi rất êm.'),
    ('potted plant', 'Chậu cây cảnh cao làm sáng bừng cả góc quán.'),
    ('wall art', 'Mình rất thích bức tranh treo tường về cà phê giữa hai cửa sổ.'),
    ('area rug', 'Đi dọc theo tấm thảm trải sàn là tới thẳng quầy gọi món.'),
    ('entrance door', 'Vui lòng kéo cửa ra vào khi đi ra ngoài.'),
    ('queue sign', 'Biển xếp hàng ghi vui lòng chờ ở đây để gọi món.'),
    ('milk carafe', 'Bạn có thể rót thêm sữa từ bình đựng sữa.')
) AS data(normalized_term, translation)
JOIN vocabulary_terms term
  ON term.normalized_term = data.normalized_term AND term.language_code = 'en-US'
JOIN vocabulary_senses sense ON sense.term_id = term.id AND sense.sense_code = 'GENERAL'
JOIN vocabulary_examples example ON example.sense_id = sense.id AND example.language_code = 'en-US'
ON CONFLICT (example_id, language_code) DO NOTHING@@

INSERT INTO vocabulary_topics (code, name, description, parent_id, is_active, created_at, updated_at, version)
VALUES ('COFFEE_SHOP', 'Coffee shop', 'Words used in a coffee shop and its interior.', NULL, true, now(), now(), 0)
ON CONFLICT (code) DO NOTHING@@

INSERT INTO vocabulary_topic_terms (topic_id, sense_id, display_order, created_at, updated_at, version)
SELECT topic.id, sense.id, row_number() OVER (ORDER BY term.normalized_term)::integer, now(), now(), 0
FROM vocabulary_topics topic
CROSS JOIN vocabulary_senses sense
JOIN vocabulary_terms term ON term.id = sense.term_id
WHERE topic.code = 'COFFEE_SHOP'
  AND term.language_code = 'en-US'
  AND NOT EXISTS (
      SELECT 1 FROM vocabulary_topic_terms existing
      WHERE existing.topic_id = topic.id AND existing.sense_id = sense.id
  )@@

INSERT INTO object_vocabularies (object_definition_id, sense_id, is_primary, display_order, created_at, updated_at, version)
SELECT definition.id, sense.id, true, 0, now(), now(), 0
FROM (VALUES
    ('CAFE_ESPRESSO', 'espresso machine'),
    ('CAFE_PASTRY', 'pastry display case'),
    ('CAFE_POS', 'pos terminal'),
    ('CAFE_MENU_BOARD', 'menu board'),
    ('CAFE_GRINDER', 'coffee beans and syrups'),
    ('CAFE_COUNTER_DECOR', 'takeaway cup and sleeve'),
    ('CAFE_SPECIALS_BOARD', 'today specials board'),
    ('CAFE_CONDIMENT_STATION', 'condiment station'),
    ('CAFE_TRASH_RECYCLING', 'trash and recycling bin'),
    ('CAFE_LOUNGE_SEATING', 'lounge sofa'),
    ('CAFE_WORK_TABLE', 'work table and laptop'),
    ('CAFE_RESTROOM_SIGN', 'restroom'),
    ('CAFE_STAFF_SIGN', 'employees only'),
    ('CAFE_PICKUP_COUNTER', 'pickup counter'),
    ('CAFE_COUNTER', 'order counter'),
    ('CAFE_COFFEE_CUP', 'coffee cup'),
    ('CAFE_PAPER_CUP', 'paper cup'),
    ('CAFE_WINDOW', 'window'),
    ('CAFE_PENDANT_LIGHT', 'pendant light'),
    ('CAFE_REFRIGERATOR', 'refrigerator'),
    ('CAFE_MILK_CARTON', 'milk carton'),
    ('CAFE_SUGAR_DISPENSER', 'sugar dispenser'),
    ('CAFE_BEAN_GRINDER', 'coffee grinder'),
    ('CAFE_SYRUP_BOTTLES', 'syrup bottles'),
    ('CAFE_TIP_JAR', 'tip jar'),
    ('CAFE_COFFEE_TABLE', 'coffee table'),
    ('CAFE_FLOOR_LAMP', 'floor lamp'),
    ('CAFE_DINING_TABLE', 'dining table'),
    ('CAFE_ARMCHAIR', 'armchair'),
    ('CAFE_POTTED_PLANT', 'potted plant'),
    ('CAFE_FRAMED_ART', 'wall art'),
    ('CAFE_AREA_RUG', 'area rug'),
    ('CAFE_ENTRANCE_DOOR', 'entrance door'),
    ('CAFE_QUEUE_SIGN', 'queue sign'),
    ('CAFE_MILK_CARAFE', 'milk carafe')
) AS mapping(object_code, normalized_term)
JOIN object_definitions definition ON definition.code = mapping.object_code
JOIN vocabulary_terms term ON term.normalized_term = mapping.normalized_term AND term.language_code = 'en-US'
JOIN vocabulary_senses sense ON sense.term_id = term.id AND sense.sense_code = 'GENERAL'
WHERE NOT EXISTS (
    SELECT 1 FROM object_vocabularies existing
    WHERE existing.object_definition_id = definition.id AND existing.sense_id = sense.id
)@@

INSERT INTO product_vocabularies (product_id, sense_id, is_primary, created_at, updated_at, version)
SELECT product.id, sense.id, true, now(), now(), 0
FROM (VALUES
    ('CAFE_ESPRESSO', 'espresso'),
    ('CAFE_LATTE', 'latte'),
    ('CAFE_CAPPUCCINO', 'cappuccino'),
    ('CAFE_AMERICANO', 'americano'),
    ('CAFE_MOCHA', 'mocha'),
    ('CAFE_MATCHA_LATTE', 'matcha latte'),
    ('CAFE_BLACK_TEA', 'black tea'),
    ('CAFE_CROISSANT', 'croissant'),
    ('CAFE_CHOCOLATE_MUFFIN', 'chocolate muffin')
) AS mapping(product_code, normalized_term)
JOIN products product ON product.code = mapping.product_code
JOIN vocabulary_terms term ON term.normalized_term = mapping.normalized_term AND term.language_code = 'en-US'
JOIN vocabulary_senses sense ON sense.term_id = term.id AND sense.sense_code = 'GENERAL'
WHERE NOT EXISTS (
    SELECT 1 FROM product_vocabularies existing
    WHERE existing.product_id = product.id AND existing.sense_id = sense.id
)@@

INSERT INTO product_vocabularies (product_id, sense_id, is_primary, created_at, updated_at, version)
SELECT product.id, sense.id, false, now(), now(), 0
FROM (VALUES
    ('CAFE_ESPRESSO', 'coffee beans'),
    ('CAFE_LATTE', 'milk'),
    ('CAFE_LATTE', 'oat milk'),
    ('CAFE_LATTE', 'soy milk'),
    ('CAFE_CAPPUCCINO', 'milk'),
    ('CAFE_CAPPUCCINO', 'oat milk'),
    ('CAFE_CAPPUCCINO', 'soy milk'),
    ('CAFE_MOCHA', 'milk'),
    ('CAFE_MOCHA', 'oat milk'),
    ('CAFE_MOCHA', 'soy milk'),
    ('CAFE_MOCHA', 'whipped cream'),
    ('CAFE_MATCHA_LATTE', 'milk'),
    ('CAFE_MATCHA_LATTE', 'oat milk'),
    ('CAFE_MATCHA_LATTE', 'soy milk'),
    ('CAFE_AMERICANO', 'coffee beans')
) AS mapping(product_code, normalized_term)
JOIN products product ON product.code = mapping.product_code
JOIN vocabulary_terms term ON term.normalized_term = mapping.normalized_term AND term.language_code = 'en-US'
JOIN vocabulary_senses sense ON sense.term_id = term.id AND sense.sense_code = 'GENERAL'
WHERE NOT EXISTS (
    SELECT 1 FROM product_vocabularies existing
    WHERE existing.product_id = product.id AND existing.sense_id = sense.id
)@@
