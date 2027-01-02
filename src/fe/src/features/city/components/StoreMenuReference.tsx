import { useMemo, useState } from "react";
import {
  MessageCircle,
  SlidersHorizontal,
  Store,
  Volume2,
  X,
} from "lucide-react";
import type {
  CafeCatalogData,
  CafeCatalogItem,
  CafeCatalogModifier,
} from "../../../contracts/cafeCatalog";
import { formatOrderMoney } from "../utils/conversationalOrder";

type StoreMenuReferenceProps = {
  catalog: CafeCatalogData;

  staffName: string;

  highlightedCatalogItemId?: number;

  speakingText?: string | null;

  onSpeak?: (text: string) => void;

  onClose: () => void;
};

type MenuSection = {
  category: string;

  variantColumns: string[];

  items: CafeCatalogItem[];
};

type SharedModifierGroup = {
  name: string;

  options: CafeCatalogModifier[];
};

function shortVariantLabel(name: string): string {
  const trimmed = name.trim();
  if (/^small$/i.test(trimmed)) return "S";
  if (/^medium$/i.test(trimmed)) return "M";
  if (/^large$/i.test(trimmed)) return "L";
  return trimmed;
}

export function StoreMenuReference({
  catalog,
  staffName,
  highlightedCatalogItemId,
  speakingText,
  onSpeak,
  onClose,
}: StoreMenuReferenceProps) {
  const [activeCategory, setActiveCategory] = useState("ALL");

  const categories = useMemo(() => {
    const names = new Set<string>();
    for (const item of catalog.items) {
      if (item.categoryName?.trim()) names.add(item.categoryName.trim());
    }
    return Array.from(names);
  }, [catalog.items]);

  const sections = useMemo<MenuSection[]>(() => {
    const filtered =
      activeCategory === "ALL"
        ? catalog.items
        : catalog.items.filter(
            (item) => item.categoryName?.trim() === activeCategory,
          );

    const grouped = new Map<string, CafeCatalogItem[]>();
    for (const item of filtered) {
      const cat = item.categoryName?.trim() || "Menu";
      const list = grouped.get(cat) ?? [];
      list.push(item);
      grouped.set(cat, list);
    }

    return Array.from(grouped.entries()).map(([category, items]) => {
      const variantCols: string[] = [];
      for (const item of items) {
        for (const variant of item.variants) {
          if (!variantCols.includes(variant.name)) {
            variantCols.push(variant.name);
          }
        }
      }
      return { category, variantColumns: variantCols, items };
    });
  }, [catalog.items, activeCategory]);

  const sharedModifiers = useMemo<SharedModifierGroup[]>(() => {
    const groupMap = new Map<string, Map<string, CafeCatalogModifier>>();
    for (const item of catalog.items) {
      if (!item.available) continue;
      for (const group of item.modifierGroups) {
        const groupName = group.name?.trim() || "Options";
        const optionMap =
          groupMap.get(groupName) ?? new Map<string, CafeCatalogModifier>();
        for (const option of group.options) {
          if (!option.available) continue;
          const key = `${option.name.toLowerCase()}:${option.priceDelta}`;
          if (!optionMap.has(key)) {
            optionMap.set(key, option);
          }
        }
        if (optionMap.size > 0) {
          groupMap.set(groupName, optionMap);
        }
      }
    }
    return Array.from(groupMap.entries()).map(([name, options]) => ({
      name,
      options: Array.from(options.values()),
    }));
  }, [catalog.items]);

  return (
    <aside className="desk store-menu-reference" aria-label="Reference menu">
      <header className="store-order-header">
        <div className="store-order-title-group">
          <span className="store-order-eyebrow">
            <Store size={13} aria-hidden="true" />
            {catalog.storeName}
          </span>
          <h3>Menu Board</h3>
        </div>
        <button
          type="button"
          className="store-back-btn"
          onClick={onClose}
          aria-label="Hide menu"
        >
          <X size={15} aria-hidden="true" />
          <span>Hide</span>
        </button>
      </header>

      <div className="store-reference-hint">
        <MessageCircle size={14} aria-hidden="true" />
        <span>
          Reference menu — tap the speaker icon to hear pronunciation, then tell{" "}
          {staffName} what you&apos;d like.
        </span>
      </div>

      {categories.length > 1 && (
        <div
          className="store-category-tabs"
          role="tablist"
          aria-label="Menu categories"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === "ALL"}
            className={`store-category-tab${activeCategory === "ALL" ? " active" : ""}`}
            onClick={() => setActiveCategory("ALL")}
          >
            All ({catalog.items.length})
          </button>
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={activeCategory === category}
              className={`store-category-tab${activeCategory === category ? " active" : ""}`}
              onClick={() => setActiveCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>
      )}

      <div className="menu-board-sections">
        {sections.map((section) => {
          const hasColumns = section.variantColumns.length > 0;
          return (
            <section
              key={section.category}
              className="menu-board-section"
              aria-label={section.category}
            >
              <div className="menu-board-section-head">
                <h4>{section.category}</h4>
                {hasColumns ? (
                  <div className="menu-board-col-headers" aria-hidden="true">
                    {section.variantColumns.map((col) => (
                      <span key={col} title={col}>
                        {shortVariantLabel(col)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="menu-board-col-single" aria-hidden="true">
                    Price
                  </span>
                )}
              </div>

              <ul className="menu-board-rows">
                {section.items.map((item) => {
                  const highlighted =
                    highlightedCatalogItemId !== undefined &&
                    item.catalogItemId === highlightedCatalogItemId;
                  return (
                    <li
                      key={item.catalogItemId}
                      className={`menu-board-row${highlighted ? " highlighted" : ""}${!item.available ? " unavailable" : ""}`}
                    >
                      <div className="menu-board-item-name">
                        {onSpeak && (
                          <button
                            type="button"
                            className={`menu-board-speak-btn${speakingText === item.name ? " speaking" : ""}`}
                            aria-label={`Listen to pronunciation of ${item.name}`}
                            title={`Listen: ${item.name}`}
                            onClick={() => onSpeak(item.name)}
                          >
                            <Volume2 size={13} aria-hidden="true" />
                          </button>
                        )}
                        <strong>{item.name}</strong>
                        {!item.available && (
                          <span className="store-unavailable-tag">
                            Sold out
                          </span>
                        )}
                      </div>

                      {hasColumns ? (
                        <div className="menu-board-prices">
                          {section.variantColumns.map((col) => {
                            const variant = item.variants.find(
                              (entry) => entry.name === col,
                            );
                            return (
                              <span
                                key={col}
                                className="menu-board-price-cell"
                                aria-label={
                                  variant
                                    ? `${col} ${formatOrderMoney(variant.unitPrice, catalog.currency)}`
                                    : undefined
                                }
                              >
                                {variant
                                  ? formatOrderMoney(
                                      variant.unitPrice,
                                      catalog.currency,
                                    )
                                  : "—"}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="menu-board-price-cell single">
                          {formatOrderMoney(item.basePrice, catalog.currency)}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}

        {sharedModifiers.length > 0 && (
          <section
            className="menu-board-customize"
            aria-label="Drink options and add-ons"
          >
            <div className="menu-board-customize-head">
              <SlidersHorizontal size={13} aria-hidden="true" />
              <h4>Customize &amp; Add-ons</h4>
            </div>
            <div className="menu-board-modifier-groups">
              {sharedModifiers.map((group) => (
                <div key={group.name} className="menu-board-modifier-row">
                  <span className="menu-board-modifier-group-name">
                    {group.name}
                  </span>
                  <div className="store-modifier-badges">
                    {group.options.map((option) =>
                      onSpeak ? (
                        <button
                          key={option.id}
                          type="button"
                          className={`store-modifier-badge store-modifier-badge-btn${speakingText === option.name ? " speaking" : ""}`}
                          aria-label={`Listen to pronunciation of ${option.name}`}
                          title={`Listen: ${option.name}`}
                          onClick={() => onSpeak(option.name)}
                        >
                          <Volume2 size={11} aria-hidden="true" />
                          <span>{option.name}</span>
                          {option.priceDelta > 0 && (
                            <small>
                              +
                              {formatOrderMoney(
                                option.priceDelta,
                                catalog.currency,
                              )}
                            </small>
                          )}
                        </button>
                      ) : (
                        <span key={option.id} className="store-modifier-badge">
                          <span>{option.name}</span>
                          {option.priceDelta > 0 && (
                            <small>
                              +
                              {formatOrderMoney(
                                option.priceDelta,
                                catalog.currency,
                              )}
                            </small>
                          )}
                        </span>
                      ),
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </aside>
  );
}
