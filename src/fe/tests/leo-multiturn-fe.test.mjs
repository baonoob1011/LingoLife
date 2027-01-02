import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const feRoot = path.resolve(here, "..");
const repoRoot = path.resolve(feRoot, "..", "..");

const orderUtilSrc = readFileSync(
  path.join(feRoot, "src/features/city/utils/conversationalOrder.ts"),
  "utf8",
);
const suitePath = path.join(
  repoRoot,
  "src/be/src/test/resources/cafe/leo-qa/leo-multiturn-suite.json",
);
const suite = JSON.parse(readFileSync(suitePath, "utf8"));

async function loadOrderUtils() {
  const { transformWithEsbuild } = await import("vite");
  const { code } = await transformWithEsbuild(orderUtilSrc, "order.ts", {
    format: "esm",
  });
  return import(
    "data:text/javascript;base64," + Buffer.from(code).toString("base64")
  );
}

const CATALOG_ITEMS = [
  {
    productCode: "CAFE_ESPRESSO",
    name: "Espresso",
    available: true,
    variants: [{ name: "Small" }, { name: "Medium" }, { name: "Large" }],
  },
  {
    productCode: "CAFE_LATTE",
    name: "Latte",
    available: true,
    variants: [{ name: "Small" }, { name: "Medium" }, { name: "Large" }],
  },
  {
    productCode: "CAFE_CAPPUCCINO",
    name: "Cappuccino",
    available: true,
    variants: [{ name: "Small" }, { name: "Medium" }, { name: "Large" }],
  },
  {
    productCode: "CAFE_AMERICANO",
    name: "Americano",
    available: true,
    variants: [{ name: "Small" }, { name: "Medium" }, { name: "Large" }],
  },
  {
    productCode: "CAFE_MOCHA",
    name: "Mocha",
    available: true,
    variants: [{ name: "Small" }, { name: "Medium" }, { name: "Large" }],
  },
  {
    productCode: "CAFE_MATCHA_LATTE",
    name: "Matcha Latte",
    available: true,
    variants: [{ name: "Small" }, { name: "Medium" }, { name: "Large" }],
  },
  {
    productCode: "CAFE_BLACK_TEA",
    name: "Black Tea",
    available: true,
    variants: [{ name: "Small" }, { name: "Medium" }, { name: "Large" }],
  },
  {
    productCode: "CAFE_CROISSANT",
    name: "Croissant",
    available: true,
    variants: [],
  },
  {
    productCode: "CAFE_CHOCOLATE_MUFFIN",
    name: "Chocolate Muffin",
    available: true,
    variants: [],
  },
];

test("FE conversationalOrder never false-confirms on ambiguous or hold turns in 364-case suite", async () => {
  const { matchOrderIntent } = await loadOrderUtils();
  const falseConfirms = [];
  for (const sc of suite.cases) {
    if (sc.group === "complaints_service_issues") continue;
    for (const t of sc.turns) {
      const lower = t.customer.toLowerCase();
      const isPureExplicitConfirm =
        /^(yes|yes please|xác nhận|confirm|đồng ý|ok|okay)\.?$/i.test(
          lower.trim(),
        );
      if (t.assertions.mustNotConfirmOrder && !isPureExplicitConfirm) {
        const intent = matchOrderIntent(t.customer);
        if (intent === "confirm") {
          falseConfirms.push({
            id: sc.id,
            turn: t.turnIndex,
            text: t.customer,
          });
        }
      }
    }
  }
  assert.deepEqual(
    falseConfirms,
    [],
    `False confirms detected: ${JSON.stringify(falseConfirms)}`,
  );
});

test("FE conversationalOrder handles negation, keep-size-change-item, and Vietnamese sizes", async () => {
  const { draftSelection, matchOrderIntent, matchVariantFromMessage } =
    await loadOrderUtils();
  const latte = CATALOG_ITEMS.find((i) => i.productCode === "CAFE_LATTE");
  const mocha = CATALOG_ITEMS.find((i) => i.productCode === "CAFE_MOCHA");

  // Seeded CAFE_HINT_CONFIRM_V1 phrases across all 4 locales must confirm/cancel cleanly
  for (const line of [
    "Yes, confirm please.",
    "Vâng, xác nhận đơn nhé.",
    "はい、お願いします。",
    "好的，请确认下单。",
  ]) {
    assert.equal(matchOrderIntent(line), "confirm", `Must confirm: ${line}`);
  }
  for (const line of [
    "No, cancel that.",
    "Không, hủy giúp mình.",
    "いいえ、キャンセルします。",
    "不要了，请取消。",
  ]) {
    assert.equal(matchOrderIntent(line), "cancel", `Must cancel: ${line}`);
  }

  // Ambiguous confirmation safety
  for (const line of [
    "Yes, but don't order yet.",
    "Sounds good. How much is it?",
    "Sure, wait a second before placing it.",
    "Ừ được đó, nhưng khoan đặt đã.",
    "Nghe ổn đó, giá bao nhiêu vậy?",
    "Có nhưng đừng đặt vội nhé.",
    "Vâng nhưng chưa chốt đơn vội ạ.",
  ]) {
    assert.equal(
      matchOrderIntent(line),
      null,
      `Must not confirm/cancel: ${line}`,
    );
  }

  // Negation + replacement
  const negVi = draftSelection(
    "Không phải Latte, tôi muốn Espresso.",
    latte,
    CATALOG_ITEMS,
  );
  assert.equal(
    negVi?.item.productCode,
    "CAFE_ESPRESSO",
    "VI negation should select Espresso",
  );

  const negEn = draftSelection(
    "Not a Latte, I want an Espresso.",
    latte,
    CATALOG_ITEMS,
  );
  assert.equal(
    negEn?.item.productCode,
    "CAFE_ESPRESSO",
    "EN negation should select Espresso",
  );

  // Keep size, change item (when currentVariant is passed)
  const keepVi = draftSelection(
    "Giữ size cũ nhưng đổi sang Espresso.",
    latte,
    CATALOG_ITEMS,
    latte.variants[2],
  );
  assert.equal(
    keepVi?.item.productCode,
    "CAFE_ESPRESSO",
    "VI keep-size swap item",
  );
  assert.equal(keepVi?.variant?.name, "Large", "VI keep-size preserve Large");

  const keepEn = draftSelection(
    "Keep the same size, but switch to Cappuccino.",
    latte,
    CATALOG_ITEMS,
    latte.variants[1],
  );
  assert.equal(
    keepEn?.item.productCode,
    "CAFE_CAPPUCCINO",
    "EN keep-size swap item",
  );
  assert.equal(keepEn?.variant?.name, "Medium", "EN keep-size preserve Medium");

  // Vietnamese size matching
  assert.equal(
    matchVariantFromMessage("Cỡ vừa nhé.", mocha.variants)?.name,
    "Medium",
  );
  assert.equal(
    matchVariantFromMessage("Size lớn nha anh.", mocha.variants)?.name,
    "Large",
  );
  assert.equal(
    matchVariantFromMessage("Size nhỏ.", mocha.variants)?.name,
    "Small",
  );
});
