"""Regenerate the V6.2 DBML from the V6.1 baseline and store JPA declarations."""

from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[3]
JAVA = ROOT / "src/be/src/main/java/com/lingolife/backend"
BASE = ROOT / "docs/database/v6_1/LifeLingo_Database_V6_1.dbml"
SQL = ROOT / "src/be/src/main/resources/db/store-schema-extras.sql"
OUTPUT = Path(__file__).with_name("LifeLingo_Database_V6_2.dbml")
FILES = sorted((JAVA / "store/entity").glob("*.java")) + [
    JAVA / "npc/entity/NpcJobAssignment.java"
]
EXTERNAL = {
    "Building": "buildings", "Scene": "scenes", "User": "users",
    "ObjectDefinition": "object_definitions", "ObjectInstance": "object_instances",
    "Npc": "npcs", "NpcRole": "npc_roles", "NpcRoutine": "npc_routines",
    "SceneZone": "scene_zones",
}
CHECKS = {
    "shop_catalogs": ["currency ~ '^[A-Z]{3}$'"],
    "shop_catalog_items": ["unit_price >= 0 AND unit_price < 'Infinity'::numeric AND display_order >= 0"],
    "catalog_item_variants": ["unit_price >= 0 AND unit_price < 'Infinity'::numeric"],
    "product_modifier_groups": ["min_selections >= 0 AND max_selections >= min_selections AND display_order >= 0"],
    "product_modifiers": ["abs(price_delta) < 'Infinity'::numeric AND display_order >= 0"],
    "store_inventory": ["quantity >= 0"],
    "store_orders": ["total >= 0 AND total < 'Infinity'::numeric AND currency ~ '^[A-Z]{3}$'",
                     "status IN ('CONFIRMED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED')"],
    "store_order_items": ["quantity > 0 AND unit_price >= 0 AND line_total = unit_price * quantity"],
    "store_order_item_options": ["abs(price_delta) < 'Infinity'::numeric"],
    "game_wallets": ["balance >= 0 AND balance < 'Infinity'::numeric AND currency ~ '^[A-Z]{3}$'"],
    "store_payments": ["amount >= 0 AND amount < 'Infinity'::numeric AND currency ~ '^[A-Z]{3}$'",
                       "status IN ('PAID', 'REFUNDED')"],
    "inventory_movements": ["(kind = 'SALE' AND delta < 0 AND order_id IS NOT NULL AND request_key IS NULL) OR (kind = 'REFUND' AND delta > 0 AND order_id IS NOT NULL AND request_key IS NULL) OR (kind = 'RESTOCK' AND delta > 0 AND order_id IS NULL AND request_key IS NOT NULL)"],
    "service_bookings": ["start_at < end_at AND status IN ('CONFIRMED', 'CANCELLED')"],
    "store_services": ["(price IS NULL AND currency IS NULL) OR (price IS NOT NULL AND price >= 0 AND price < 'Infinity'::numeric AND currency IS NOT NULL AND currency ~ '^[A-Z]{3}$')"],
    "npc_work_executions": ["status IN ('ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')"],
}
COMPOSITE = [
    ("stores", ["scene_id", "building_id"], "scenes", ["id", "building_id"]),
    ("shop_catalog_items", ["catalog_id", "store_id"], "shop_catalogs", ["id", "store_id"]),
    ("catalog_item_variants", ["catalog_item_id", "product_id"], "shop_catalog_items", ["id", "product_id"]),
    ("catalog_item_variants", ["variant_id", "product_id"], "product_variants", ["id", "product_id"]),
    ("product_modifiers", ["group_id", "catalog_item_id"], "product_modifier_groups", ["id", "catalog_item_id"]),
    ("store_inventory", ["item_variant_id", "catalog_item_id"], "catalog_item_variants", ["id", "catalog_item_id"]),
    ("store_order_items", ["order_id", "store_id"], "store_orders", ["id", "store_id"]),
    ("store_order_items", ["catalog_item_id", "store_id"], "shop_catalog_items", ["id", "store_id"]),
    ("store_order_items", ["item_variant_id", "catalog_item_id"], "catalog_item_variants", ["id", "catalog_item_id"]),
    ("store_order_item_options", ["order_item_id", "catalog_item_id"], "store_order_items", ["id", "catalog_item_id"]),
    ("store_order_item_options", ["modifier_id", "catalog_item_id"], "product_modifiers", ["id", "catalog_item_id"]),
    ("store_payments", ["order_id", "amount", "currency"], "store_orders", ["id", "total", "currency"]),
]


def quoted_columns(columns):
    return "(" + ", ".join(f'"{column}"' for column in columns) + ")"


sources = {path.stem: path.read_text(encoding="utf-8") for path in FILES}
sql_indexes = {}
for match in re.finditer(r"CREATE INDEX IF NOT EXISTS (\w+)\s+ON (\w+)\s*\(([^)]+)\)@@",
                         SQL.read_text(encoding="utf-8")):
    index_name, table_name, columns = match.groups()
    sql_indexes.setdefault(table_name, []).append((index_name, columns))
names = dict(EXTERNAL)
for name, source in sources.items():
    names[name] = re.search(r'@Table\(\s*name\s*=\s*"([^"]+)"', source).group(1)

tables, refs = [], []
for name, source in sources.items():
    table = names[name]
    columns = ['  "id" bigint [pk, increment, not null]',
               '  "created_at" timestamptz [not null]',
               '  "updated_at" timestamptz [not null]',
               '  "version" bigint [not null]']
    indexes = []
    annotations = []
    for line in source.splitlines():
        if line.startswith("  @"):
            annotations.append(line.strip())
            continue
        field = re.match(r"  private (\w+) (\w+)(?:\s*=.*)?;", line)
        if not field:
            if line.startswith("  private "):
                annotations = []
            continue
        field_type, field_name = field.groups()
        metadata = " ".join(annotations)
        annotations = []
        join = re.search(r'@JoinColumn\(name\s*=\s*"([^"]+)"', metadata)
        column = re.search(r'@Column\(name\s*=\s*"([^"]+)"', metadata)
        if join:
            column_name = join.group(1)
            sql_type = "bigint"
            refs.append(f'Ref: "{table}"."{column_name}" > "{names[field_type]}"."id" [delete: restrict, update: restrict]')
        elif column:
            column_name = column.group(1)
            if 'columnDefinition = "char(3)"' in metadata:
                sql_type = "char(3)"
            elif 'columnDefinition = "text"' in metadata:
                sql_type = "text"
            elif field_type == "BigDecimal":
                sql_type = "numeric(12,2)"
            elif field_type == "Instant":
                sql_type = "timestamptz"
            elif field_type in ("long", "Long"):
                sql_type = "bigint"
            elif field_type in ("int", "Integer"):
                sql_type = "integer"
            elif field_type in ("boolean", "Boolean"):
                sql_type = "boolean"
            else:
                length = re.search(r"length\s*=\s*(\d+)", metadata)
                sql_type = f"varchar({length.group(1) if length else 255})"
            if "unique = true" in metadata:
                indexes.append(f'    "{column_name}" [unique]')
        else:
            continue
        nullable = "" if "nullable = false" not in metadata else " [not null]"
        columns.append(f'  "{column_name}" {sql_type}{nullable}')
    for match in re.finditer(r'@UniqueConstraint\(\s*columnNames\s*=\s*(?:"([^"]+)"|\{([^}]+)\})', source):
        names_list = re.findall(r'"([^"]+)"', match.group(0))
        key = f'"{names_list[0]}"' if len(names_list) == 1 else quoted_columns(names_list)
        indexes.append(f"    {key} [unique]")
    for index_name, columns_list in sql_indexes.get(table, []):
        cols = [c.strip() for c in columns_list.split(',')]
        key = f'"{cols[0]}"' if len(cols) == 1 else quoted_columns(cols)
        indexes.append(f"    {key} [name: '{index_name}']")
    if indexes:
        columns += ["", "  Indexes {", *indexes, "  }"]
    if table in CHECKS:
        columns += ["", "  Checks {", *[f"    `{check}`" for check in CHECKS[table]], "  }"]
    tables.append(f'Table "{table}" {{\n' + "\n".join(columns) + "\n}\n")

baseline = BASE.read_text(encoding="utf-8")
baseline = baseline[baseline.index('Table "users"'):]
new_tables = {names[name] for name in sources}
for table in new_tables:
    baseline = re.sub(rf'^Table "{table}" \{{[\s\S]*?^\}}\s*', "", baseline, flags=re.M)
baseline = "\n".join(
    line for line in baseline.splitlines()
    if not (line.startswith("Ref ") and any(f'"{table}".' in line for table in new_tables))
)
for child, child_cols, parent, parent_cols in COMPOSITE:
    refs.append(f'Ref: "{child}".{quoted_columns(child_cols)} > "{parent}".{quoted_columns(parent_cols)} [delete: restrict, update: restrict]')

header = """// LifeLingo V6.2 — V6.1 baseline with the JPA store business model.
// PostgreSQL-specific partial indexes and booking exclusion are in store-schema-extras.sql.
// Existing baseline modules are retained; this is a design snapshot, not a production migration.
Project LifeLingo_V6_2 {
  database_type: 'PostgreSQL'
  Note: 'Store business extension. See the architecture handoff for rollout and verification.'
}

"""
OUTPUT.write_text(header + "\n".join(tables) + "\n" + baseline + "\n\n// Store relationships\n"
                  + "\n".join(refs) + "\n", encoding="utf-8")
