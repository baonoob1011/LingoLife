# Café Knowledge Sources and Verification

Research date: 2026-12-30. Starbucks pages are references for market-specific catalog structure only. They are not Juniper Coffee identity, recipes, prices, availability or policy.

## Official sources reviewed

- [Starbucks US menu](https://www.starbucks.com/menu): the live menu is organized into hot/cold coffee, tea, Refreshers, blended drinks, bakery, treats, lunch and other categories. Its availability UI asks the visitor to select a café, so a product shown on the site is not evidence of availability at Juniper.
- [Starbucks US Caffè Latte](https://www.starbucks.com/menu/product/407/hot): the US hot product page lists Short, Tall, Grande and Venti, with 8, 12, 16 and 20 fl oz respectively. This size system is not copied into Juniper's simulated Small/Medium/Large variants.
- [Starbucks US Caffè Latte nutrition and ingredients](https://www.starbucks.com/menu/product/407/hot/nutrition): the page gives product-specific ingredients and nutrition and warns that café preparation uses shared equipment. This evidence is not transferable to Juniper's simulated products.
- [Starbucks US Iced Caffè Latte](https://www.starbucks.com/menu/product/407/Iced): the iced page lists Tall, Grande and Venti at 12, 16 and 24 fl oz. Hot and iced size values differ, so a universal size-to-volume mapping would be inaccurate.
- [Starbucks Vietnam menu](https://www.starbucks.vn/thuc-don/), [Vietnam espresso drinks](https://starbucks.vn/thuc-don/thuc-uong/thuc-uong-espresso/) and [Vietnam drinks](https://en.starbucks.vn/menu-list/beverage-list): the Vietnam menu has market-specific categories and items. It is supplemental evidence only and must not be combined with US size, price or policy data.
- [Starbucks beverage health and wellness fact sheet (June 2024)](https://stories.starbucks.com/uploads/2024/06/Beverage-Health-and-Wellness-Fact-Sheet-June-2024-3.pdf): customization and nutrition information is source-specific and does not authorize those options for Juniper.

## What the repository can safely claim

The nine current Juniper menu products, their USD values, Small/Medium/Large sizes, size volumes and modifiers come from existing project seed/game design. They are marked `SIMULATED`, not verified Starbucks facts. Recipe relations are similarly marked simulated. Allergen disclosure remains `UNKNOWN`, and the application must not claim an item is allergen-free.

Official Starbucks catalog facts are intentionally not seeded as Juniper products. The checked sources do not provide evidence that Juniper sells those products or uses the same recipes, sizes, prices, payment methods, hours or policies. The requested 40–60 count is therefore not a verified Juniper target and was not met by inventing a menu.

## Evidence status policy

Storefront prices, current availability and customizations are location/product specific. Ingredients, caffeine, nutrition and allergen facts require an exact item and market-specific source. Store policy questions require an approved Juniper source. Until that exists, values remain `UNKNOWN` or `SIMULATED` and NPC retrieval must not state them as verified.
