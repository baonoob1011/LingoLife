import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const catalog = JSON.parse(
  readFileSync("src/engine/pharmacy/catalogData.json", "utf8"),
);

test("FPT Long Chau pharmacy catalog has 192 distinct SKUs across 8 departments", () => {
  assert.equal(catalog.length, 192);
  const depts = new Set(catalog.map((p) => p.category));
  assert.equal(depts.size, 8);
  for (const required of [
    "Prescription Medicine",
    "Vitamins & Supplements",
    "Personal Care",
    "Skincare",
    "Oral Care",
    "First Aid",
    "Medical Equipment",
    "Mother & Baby Care",
  ]) {
    assert.ok(depts.has(required), `Missing department: ${required}`);
  }
  for (const item of catalog) {
    assert.ok(item.title && item.vi && item.ipa && item.sentence);
    assert.ok(item.cellX >= 0 && item.cellX < 16);
    assert.ok(item.cellY >= 0 && item.cellY < 12);
    if (item.category === "Prescription Medicine") {
      assert.equal(item.prescriptionOnly, true);
      assert.equal(item.price, 0);
    } else {
      assert.equal(item.prescriptionOnly, false);
      assert.ok(item.price > 0);
    }
  }
});

test("FPT Long Chau interior architecture and product GLBs exist and stay lightweight", () => {
  const arch = readFileSync("public/assets/3d/rooms/pharmacy-architecture.glb");
  const prod = readFileSync("public/assets/3d/products/pharmacy-products.glb");
  assert.ok(arch.length > 50_000 && arch.length < 3_000_000);
  assert.ok(prod.length > 10_000 && prod.length < 500_000);
});
