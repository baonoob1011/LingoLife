import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "vite";

const [{ output: stateOut }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/gas/state.ts", formats: ["es"] },
  },
});

const [{ output: layoutOut }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/engine/gas/layout.ts", formats: ["es"] },
  },
});

const [{ output: dataOut }] = await build({
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/features/gas/data.ts", formats: ["es"] },
  },
});

const { computeGasQuote, useGasSim } = await import(
  "data:text/javascript;base64," +
    Buffer.from(stateOut[0].code).toString("base64")
);
const { GAS_OBJECT_ANCHORS, GAS_WALLS } = await import(
  "data:text/javascript;base64," +
    Buffer.from(layoutOut[0].code).toString("base64")
);
const { GAS_SCENARIOS, GAS_VOCAB } = await import(
  "data:text/javascript;base64," +
    Buffer.from(dataOut[0].code).toString("base64")
);

test("BR-CGS-01: 12kg new cylinder separates gas ($18) + refundable deposit ($27) = $45", () => {
  const quote = computeGasQuote({
    itemId: "gas-12kg-new",
    quantity: 1,
    fulfillment: "pickup",
    deliveryAddress: "",
    checkSealAndWeight: true,
  });
  assert.equal(quote.gasSubtotalCents, 1800);
  assert.equal(quote.depositCents, 2700);
  assert.equal(quote.totalCents, 4500);
  assert.equal(quote.tankMode, "new");
  assert.equal(quote.requiresMotorbike, false);
});

test("BR-CGS-01 / AC-CGS-01: exchange rejects order when empty tank is not confirmed", () => {
  const res = useGasSim.getState().submitOrder({
    itemId: "gas-12kg-exchange",
    quantity: 1,
    fulfillment: "delivery-standard",
    deliveryAddress: "Maple House",
    checkSealAndWeight: true,
    hasEmptyTank: false,
  });
  assert.equal(res.ok, false);
});

test("BR-CGS-02: small canister rejects motorbike delivery and enforces counter pickup", () => {
  const res = useGasSim.getState().submitOrder({
    itemId: "gas-mini",
    quantity: 1,
    fulfillment: "delivery-standard",
    deliveryAddress: "Maple House",
    checkSealAndWeight: true,
  });
  assert.equal(res.ok, false);
});

test("BR-CGS-01 & BR-CGS-02: 12kg exchange with standard delivery totals $20 and triggers motorbike", () => {
  const quote = computeGasQuote({
    itemId: "gas-12kg-exchange",
    quantity: 1,
    fulfillment: "delivery-standard",
    deliveryAddress: "Maple House",
    checkSealAndWeight: true,
    hasEmptyTank: true,
  });
  assert.equal(quote.gasSubtotalCents, 1800);
  assert.equal(quote.depositCents, 0);
  assert.equal(quote.deliveryFeeCents, 200);
  assert.equal(quote.totalCents, 2000);
  assert.equal(quote.requiresMotorbike, true);
  assert.equal(quote.cylinderSize, "12kg");
});

test("BR-CGS-04: Standard delivery is FREE when ordering 2+ large cylinders, express stays $5", () => {
  const freeStd = computeGasQuote({
    itemId: "gas-45kg-exchange",
    quantity: 2,
    fulfillment: "delivery-standard",
    deliveryAddress: "Sunny Diner",
    checkSealAndWeight: true,
    hasEmptyTank: true,
  });
  assert.equal(freeStd.freeStandardDelivery, true);
  assert.equal(freeStd.deliveryFeeCents, 0);
  assert.equal(freeStd.totalCents, 12400);

  const express = computeGasQuote({
    itemId: "gas-45kg-exchange",
    quantity: 2,
    fulfillment: "delivery-express",
    deliveryAddress: "Sunny Diner",
    checkSealAndWeight: true,
    hasEmptyTank: true,
  });
  assert.equal(express.freeStandardDelivery, false);
  assert.equal(express.deliveryFeeCents, 500);
  assert.equal(express.totalCents, 12900);
});

test("BR-CGS-03: Delivery order rejects empty address", () => {
  const res = useGasSim.getState().submitOrder({
    itemId: "gas-12kg-exchange",
    quantity: 1,
    fulfillment: "delivery-standard",
    deliveryAddress: "   ",
    checkSealAndWeight: true,
    hasEmptyTank: true,
  });
  assert.equal(res.ok, false);
});

test("FR-CGS-02: 18 Object Vocabulary anchors match GAS_VOCAB keys 1:1 with valid collider boxes", () => {
  assert.equal(GAS_OBJECT_ANCHORS.length, 18);
  assert.equal(Object.keys(GAS_VOCAB).length, 18);
  for (const anchor of GAS_OBJECT_ANCHORS) {
    assert.ok(GAS_VOCAB[anchor.id], `Missing GAS_VOCAB entry for ${anchor.id}`);
  }
  assert.ok(GAS_WALLS.length >= 5);
  for (const [minX, minZ, maxX, maxZ] of GAS_WALLS) {
    assert.ok(minX < maxX && minZ < maxZ);
  }
});

test("BR-CGS-05: Gas leak safety scenario accepts all 3 rules in any order", () => {
  const leak = GAS_SCENARIOS.find((s) => s.id === "cgs-gas-leak-safety");
  assert.ok(leak);
  assert.ok(
    leak.matchPattern.test(
      "First open all windows, do not switch on any lights, and shut off the valve!",
    ),
  );
  assert.ok(
    !leak.matchPattern.test("I will open the window and turn off the valve."),
  );
});

test("AC-SYS-02: Exit Learning Summary only fires on visits with actual activity and captures per-session deltas", () => {
  const sim = useGasSim.getState();
  sim.markVocab("safety-seal", "Encountered");
  sim.triggerExitSummaryIfNeeded();
  assert.equal(useGasSim.getState().showExitSummary, true);
  assert.deepEqual(useGasSim.getState().lastExitSnapshot?.newWords, [
    "safety-seal",
  ]);

  // Dismiss and immediately exit an empty second visit -> must NOT pop up stale summary
  useGasSim.getState().dismissExitSummary();
  useGasSim.getState().triggerExitSummaryIfNeeded();
  assert.equal(useGasSim.getState().showExitSummary, false);
});
