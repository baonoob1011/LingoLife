-- Juniper game catalog enrichment. Values marked SIMULATED are gameplay data, not Starbucks claims.
-- Inserts use stable codes and conflict-safe natural keys; existing operator edits are preserved.

UPDATE stores
SET brand_name = 'Juniper Coffee', updated_at = now()
WHERE code = 'JUNIPER_COFFEE' AND brand_name = 'Starbucks Coffee'@@

UPDATE buildings
SET display_name = 'Juniper Coffee', updated_at = now()
WHERE code = 'cafe' AND display_name = 'Starbucks Coffee'@@

UPDATE products
SET source_type = 'SIMULATED_GAME',
    source_market = 'GAME',
    verification_status = 'SIMULATED'
WHERE left(code, 5) = 'CAFE_' AND verification_status IS NULL@@

UPDATE shop_catalog_items item
SET price_verification_status = 'SIMULATED'
FROM stores store
WHERE item.store_id = store.id
  AND store.code = 'JUNIPER_COFFEE'
  AND item.price_verification_status IS NULL@@

INSERT INTO product_translations
    (product_id, locale, name, description, verification_status, source_url,
     created_at, updated_at, version)
SELECT product.id, translation.locale, translation.name, translation.description,
       'SIMULATED', NULL, now(), now(), 0
FROM (VALUES
    ('CAFE_ESPRESSO', 'en-US', 'Espresso', 'A concentrated coffee drink for the game catalog.'),
    ('CAFE_ESPRESSO', 'vi-VN', 'Espresso', 'Thức uống cà phê đậm đặc trong catalog mô phỏng.'),
    ('CAFE_ESPRESSO', 'ja-JP', 'エスプレッソ', 'ゲームカタログのコーヒー商品です。'),
    ('CAFE_ESPRESSO', 'zh-CN', '浓缩咖啡', '游戏目录中的咖啡商品。'),
    ('CAFE_LATTE', 'en-US', 'Latte', 'Espresso with milk in the game catalog.'),
    ('CAFE_LATTE', 'vi-VN', 'Latte', 'Espresso pha cùng sữa trong catalog mô phỏng.'),
    ('CAFE_LATTE', 'ja-JP', 'ラテ', 'ゲームカタログのコーヒー商品です。'),
    ('CAFE_LATTE', 'zh-CN', '拿铁', '游戏目录中的咖啡商品。'),
    ('CAFE_CAPPUCCINO', 'en-US', 'Cappuccino', 'Espresso with milk foam in the game catalog.'),
    ('CAFE_CAPPUCCINO', 'vi-VN', 'Cappuccino', 'Espresso cùng lớp bọt sữa trong catalog mô phỏng.'),
    ('CAFE_CAPPUCCINO', 'ja-JP', 'カプチーノ', 'ゲームカタログのコーヒー商品です。'),
    ('CAFE_CAPPUCCINO', 'zh-CN', '卡布奇诺', '游戏目录中的咖啡商品。'),
    ('CAFE_AMERICANO', 'en-US', 'Americano', 'Espresso with water in the game catalog.'),
    ('CAFE_AMERICANO', 'vi-VN', 'Americano', 'Espresso pha với nước trong catalog mô phỏng.'),
    ('CAFE_AMERICANO', 'ja-JP', 'アメリカーノ', 'ゲームカタログのコーヒー商品です。'),
    ('CAFE_AMERICANO', 'zh-CN', '美式咖啡', '游戏目录中的咖啡商品。'),
    ('CAFE_MOCHA', 'en-US', 'Mocha', 'Espresso, milk, and chocolate in the game catalog.'),
    ('CAFE_MOCHA', 'vi-VN', 'Mocha', 'Espresso, sữa và sô-cô-la trong catalog mô phỏng.'),
    ('CAFE_MOCHA', 'ja-JP', 'モカ', 'ゲームカタログのコーヒー商品です。'),
    ('CAFE_MOCHA', 'zh-CN', '摩卡', '游戏目录中的咖啡商品。'),
    ('CAFE_MATCHA_LATTE', 'en-US', 'Matcha Latte', 'Matcha and milk in the game catalog.'),
    ('CAFE_MATCHA_LATTE', 'vi-VN', 'Matcha Latte', 'Matcha và sữa trong catalog mô phỏng.'),
    ('CAFE_MATCHA_LATTE', 'ja-JP', '抹茶ラテ', 'ゲームカタログのドリンク商品です。'),
    ('CAFE_MATCHA_LATTE', 'zh-CN', '抹茶拿铁', '游戏目录中的饮品商品。'),
    ('CAFE_BLACK_TEA', 'en-US', 'Black Tea', 'Brewed black tea in the game catalog.'),
    ('CAFE_BLACK_TEA', 'vi-VN', 'Trà đen', 'Trà đen pha trong catalog mô phỏng.'),
    ('CAFE_BLACK_TEA', 'ja-JP', '紅茶', 'ゲームカタログのお茶商品です。'),
    ('CAFE_BLACK_TEA', 'zh-CN', '红茶', '游戏目录中的茶饮商品。'),
    ('CAFE_CROISSANT', 'en-US', 'Croissant', 'A bakery item in the game catalog.'),
    ('CAFE_CROISSANT', 'vi-VN', 'Bánh croissant', 'Một món bánh trong catalog mô phỏng.'),
    ('CAFE_CROISSANT', 'ja-JP', 'クロワッサン', 'ゲームカタログのベーカリー商品です。'),
    ('CAFE_CROISSANT', 'zh-CN', '可颂', '游戏目录中的烘焙商品。'),
    ('CAFE_CHOCOLATE_MUFFIN', 'en-US', 'Chocolate Muffin', 'A chocolate bakery item in the game catalog.'),
    ('CAFE_CHOCOLATE_MUFFIN', 'vi-VN', 'Bánh muffin sô-cô-la', 'Một món bánh sô-cô-la trong catalog mô phỏng.'),
    ('CAFE_CHOCOLATE_MUFFIN', 'ja-JP', 'チョコレートマフィン', 'ゲームカタログのベーカリー商品です。'),
    ('CAFE_CHOCOLATE_MUFFIN', 'zh-CN', '巧克力玛芬', '游戏目录中的巧克力烘焙商品。')
) AS translation(product_code, locale, name, description)
JOIN products product ON product.code = translation.product_code
ON CONFLICT (product_id, locale) DO NOTHING@@

UPDATE product_variants variant
SET volume_ml = size.volume_ml
FROM products product
JOIN (VALUES ('SMALL', 240), ('MEDIUM', 360), ('LARGE', 480)) size(code, volume_ml)
  ON true
WHERE variant.product_id = product.id
  AND variant.sku = product.code || '-' || size.code
  AND variant.volume_ml IS NULL@@

UPDATE product_variants variant
SET verification_status = 'SIMULATED'
FROM products product
WHERE variant.product_id = product.id
  AND left(product.code, 5) = 'CAFE_'
  AND variant.verification_status IS NULL@@

UPDATE product_modifiers modifier
SET verification_status = 'SIMULATED'
FROM shop_catalog_items item
JOIN stores store ON store.id = item.store_id
WHERE modifier.catalog_item_id = item.id
  AND store.code = 'JUNIPER_COFFEE'
  AND modifier.verification_status IS NULL@@

INSERT INTO ingredients
    (code, name, verification_status, source_type, source_market, source_url,
     created_at, updated_at, version)
VALUES
    ('CAFE_ING_COFFEE', 'Coffee', 'SIMULATED', 'SIMULATED_GAME', 'GAME', NULL, now(), now(), 0),
    ('CAFE_ING_WATER', 'Water', 'SIMULATED', 'SIMULATED_GAME', 'GAME', NULL, now(), now(), 0),
    ('CAFE_ING_MILK', 'Milk', 'SIMULATED', 'SIMULATED_GAME', 'GAME', NULL, now(), now(), 0),
    ('CAFE_ING_CHOCOLATE', 'Chocolate', 'SIMULATED', 'SIMULATED_GAME', 'GAME', NULL, now(), now(), 0),
    ('CAFE_ING_MATCHA', 'Matcha', 'SIMULATED', 'SIMULATED_GAME', 'GAME', NULL, now(), now(), 0),
    ('CAFE_ING_BLACK_TEA', 'Black tea', 'SIMULATED', 'SIMULATED_GAME', 'GAME', NULL, now(), now(), 0),
    ('CAFE_ING_WHEAT_FLOUR', 'Wheat flour', 'SIMULATED', 'SIMULATED_GAME', 'GAME', NULL, now(), now(), 0),
    ('CAFE_ING_BUTTER', 'Butter', 'SIMULATED', 'SIMULATED_GAME', 'GAME', NULL, now(), now(), 0),
    ('CAFE_ING_COCOA', 'Cocoa', 'SIMULATED', 'SIMULATED_GAME', 'GAME', NULL, now(), now(), 0),
    ('CAFE_ING_EGG', 'Egg', 'SIMULATED', 'SIMULATED_GAME', 'GAME', NULL, now(), now(), 0)
ON CONFLICT (code) DO NOTHING@@

INSERT INTO ingredient_translations
    (ingredient_id, locale, name, verification_status, created_at, updated_at, version)
SELECT ingredient.id, translation.locale, translation.name, 'SIMULATED', now(), now(), 0
FROM (VALUES
    ('CAFE_ING_COFFEE', 'en-US', 'Coffee'), ('CAFE_ING_COFFEE', 'vi-VN', 'Cà phê'),
    ('CAFE_ING_WATER', 'en-US', 'Water'), ('CAFE_ING_WATER', 'vi-VN', 'Nước'),
    ('CAFE_ING_MILK', 'en-US', 'Milk'), ('CAFE_ING_MILK', 'vi-VN', 'Sữa'),
    ('CAFE_ING_CHOCOLATE', 'en-US', 'Chocolate'), ('CAFE_ING_CHOCOLATE', 'vi-VN', 'Sô-cô-la'),
    ('CAFE_ING_MATCHA', 'en-US', 'Matcha'), ('CAFE_ING_MATCHA', 'vi-VN', 'Matcha'),
    ('CAFE_ING_BLACK_TEA', 'en-US', 'Black tea'), ('CAFE_ING_BLACK_TEA', 'vi-VN', 'Trà đen'),
    ('CAFE_ING_WHEAT_FLOUR', 'en-US', 'Wheat flour'), ('CAFE_ING_WHEAT_FLOUR', 'vi-VN', 'Bột mì'),
    ('CAFE_ING_BUTTER', 'en-US', 'Butter'), ('CAFE_ING_BUTTER', 'vi-VN', 'Bơ'),
    ('CAFE_ING_COCOA', 'en-US', 'Cocoa'), ('CAFE_ING_COCOA', 'vi-VN', 'Ca cao'),
    ('CAFE_ING_EGG', 'en-US', 'Egg'), ('CAFE_ING_EGG', 'vi-VN', 'Trứng'),
    ('CAFE_ING_COFFEE', 'ja-JP', 'コーヒー'), ('CAFE_ING_COFFEE', 'zh-CN', '咖啡'),
    ('CAFE_ING_WATER', 'ja-JP', '水'), ('CAFE_ING_WATER', 'zh-CN', '水'),
    ('CAFE_ING_MILK', 'ja-JP', '牛乳'), ('CAFE_ING_MILK', 'zh-CN', '牛奶'),
    ('CAFE_ING_CHOCOLATE', 'ja-JP', 'チョコレート'), ('CAFE_ING_CHOCOLATE', 'zh-CN', '巧克力'),
    ('CAFE_ING_MATCHA', 'ja-JP', '抹茶'), ('CAFE_ING_MATCHA', 'zh-CN', '抹茶'),
    ('CAFE_ING_BLACK_TEA', 'ja-JP', '紅茶'), ('CAFE_ING_BLACK_TEA', 'zh-CN', '红茶'),
    ('CAFE_ING_WHEAT_FLOUR', 'ja-JP', '小麦粉'), ('CAFE_ING_WHEAT_FLOUR', 'zh-CN', '小麦粉'),
    ('CAFE_ING_BUTTER', 'ja-JP', 'バター'), ('CAFE_ING_BUTTER', 'zh-CN', '黄油'),
    ('CAFE_ING_COCOA', 'ja-JP', 'ココア'), ('CAFE_ING_COCOA', 'zh-CN', '可可'),
    ('CAFE_ING_EGG', 'ja-JP', '卵'), ('CAFE_ING_EGG', 'zh-CN', '鸡蛋')
) AS translation(ingredient_code, locale, name)
JOIN ingredients ingredient ON ingredient.code = translation.ingredient_code
ON CONFLICT (ingredient_id, locale) DO NOTHING@@

INSERT INTO product_ingredients
    (product_id, ingredient_id, verification_status, allergen_disclosure_status, source_note,
     created_at, updated_at, version)
SELECT product.id, ingredient.id, 'SIMULATED', 'UNKNOWN',
       'Gameplay recipe assumption only; not a verified brand recipe or allergen statement.',
       now(), now(), 0
FROM (VALUES
    ('CAFE_ESPRESSO', 'CAFE_ING_COFFEE'), ('CAFE_ESPRESSO', 'CAFE_ING_WATER'),
    ('CAFE_LATTE', 'CAFE_ING_COFFEE'), ('CAFE_LATTE', 'CAFE_ING_MILK'),
    ('CAFE_CAPPUCCINO', 'CAFE_ING_COFFEE'), ('CAFE_CAPPUCCINO', 'CAFE_ING_MILK'),
    ('CAFE_AMERICANO', 'CAFE_ING_COFFEE'), ('CAFE_AMERICANO', 'CAFE_ING_WATER'),
    ('CAFE_MOCHA', 'CAFE_ING_COFFEE'), ('CAFE_MOCHA', 'CAFE_ING_MILK'), ('CAFE_MOCHA', 'CAFE_ING_CHOCOLATE'),
    ('CAFE_MATCHA_LATTE', 'CAFE_ING_MATCHA'), ('CAFE_MATCHA_LATTE', 'CAFE_ING_MILK'),
    ('CAFE_BLACK_TEA', 'CAFE_ING_BLACK_TEA'), ('CAFE_BLACK_TEA', 'CAFE_ING_WATER'),
    ('CAFE_CROISSANT', 'CAFE_ING_WHEAT_FLOUR'), ('CAFE_CROISSANT', 'CAFE_ING_BUTTER'),
    ('CAFE_CHOCOLATE_MUFFIN', 'CAFE_ING_WHEAT_FLOUR'), ('CAFE_CHOCOLATE_MUFFIN', 'CAFE_ING_COCOA'),
    ('CAFE_CHOCOLATE_MUFFIN', 'CAFE_ING_MILK'), ('CAFE_CHOCOLATE_MUFFIN', 'CAFE_ING_EGG')
) AS mapping(product_code, ingredient_code)
JOIN products product ON product.code = mapping.product_code
JOIN ingredients ingredient ON ingredient.code = mapping.ingredient_code
WHERE NOT EXISTS (
    SELECT 1 FROM product_ingredients existing
    WHERE existing.product_id = product.id AND existing.ingredient_id = ingredient.id
)@@
