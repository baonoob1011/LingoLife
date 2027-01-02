import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const feRoot = path.resolve(here, "..");

const orderUtilSrc = readFileSync(
  path.join(feRoot, "src/features/city/utils/conversationalOrder.ts"),
  "utf8",
);
const menuRefSrc = readFileSync(
  path.join(feRoot, "src/features/city/components/StoreMenuReference.tsx"),
  "utf8",
);
const staffConvSrc = readFileSync(
  path.join(feRoot, "src/features/city/components/StaffConversation.tsx"),
  "utf8",
);

test("StoreMenuReference is strictly read-only with no click-to-order buttons", () => {
  assert.doesNotMatch(menuRefSrc, /Add to order/i);
  assert.doesNotMatch(menuRefSrc, /role="radio"/);
  assert.doesNotMatch(menuRefSrc, /onToggleItem/);
  assert.doesNotMatch(menuRefSrc, /onSelectVariant/);
  assert.match(menuRefSrc, /Reference menu/);
});

test("StaffConversation keeps chat active alongside reference menu and inline confirmation", () => {
  assert.match(staffConvSrc, /StoreMenuReference/);
  assert.match(staffConvSrc, /InlineOrderCard/);
  assert.match(staffConvSrc, /matchVariantFromMessage/);
  assert.match(staffConvSrc, /matchOrderIntent/);
  assert.doesNotMatch(staffConvSrc, /StoreOrderPanel/);
});

test("conversationalOrder utility covers multilingual confirm/cancel and variant matching", () => {
  assert.match(orderUtilSrc, /export function matchVariantFromMessage/);
  assert.match(orderUtilSrc, /export function matchOrderIntent/);
  assert.match(orderUtilSrc, /"xac nhan"/);
  assert.match(orderUtilSrc, /"confirm"/);
  assert.match(orderUtilSrc, /"cancel"/);
});

test("customer changes products and sizes before confirming", async () => {
  const { transformWithEsbuild } = await import("vite");
  const { code } = await transformWithEsbuild(orderUtilSrc, "order.ts", {
    format: "esm",
  });
  const { draftSelection, matchOrderIntent } = await import(
    "data:text/javascript;base64," + Buffer.from(code).toString("base64")
  );
  const items = ["Latte", "Espresso", "Iced Latte"].map((name) => ({
    name,
    productCode: name,
    available: true,
    variants: ["Small", "Medium", "Large"].map((name) => ({ name })),
  }));
  for (const original of items)
    for (const replacement of items)
      for (const size of replacement.variants) {
        for (const prefix of [
          "Actually, make it",
          "Switch to",
          "Change it to",
          "No, I want",
          "Doi sang",
        ]) {
          const line = [prefix, size.name, replacement.name, "please"].join(
            " ",
          );
          assert.equal(matchOrderIntent(line), null);
          const next = draftSelection(line, original, items);
          assert.equal(next?.item, replacement, line);
          assert.equal(next?.variant, size);
          assert.equal(
            draftSelection("Small instead", next.item, items)?.variant.name,
            "Small",
          );
          assert.equal(matchOrderIntent("Yes please!"), "confirm");
        }
      }
  for (const line of [
    "Can I pay now?",
    "Sounds good but wait",
    "Don't confirm order",
    "No latte",
    "Wrong drink",
    "How much is a large?",
    "Small or large",
    "Yes please?",
    "I want a refund",
  ]) {
    assert.equal(matchOrderIntent(line), null, line);
    assert.equal(draftSelection(line, items[0], items), null, line);
  }
});
