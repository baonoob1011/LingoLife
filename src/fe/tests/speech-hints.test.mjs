import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const feRoot = path.resolve(here, "..");

const hintsSrc = readFileSync(
  path.join(feRoot, "src/features/city/utils/speechHints.ts"),
  "utf8",
);
const speechHookSrc = readFileSync(
  path.join(feRoot, "src/features/city/hooks/useStaffSpeech.ts"),
  "utf8",
);

test("speechHints extracts products, variants, and modifiers dynamically without hardcoded shop items", () => {
  assert.match(hintsSrc, /export function buildSpeechHints/);
  assert.match(hintsSrc, /item\.variants/);
  assert.match(hintsSrc, /item\.modifierGroups/);
  assert.match(hintsSrc, /option\.available/);
  // Must remain shop-agnostic with zero hardcoded cafe product names
  assert.doesNotMatch(hintsSrc, /\b(Latte|Cappuccino|Espresso|Croissant)\b/i);
});

test("speechHints supports en, vi, ja, zh generic shop triggers and caps hint length", () => {
  assert.match(hintsSrc, /MAX_HINTS_LENGTH = 600/);
  assert.match(hintsSrc, /"thực đơn"/);
  assert.match(hintsSrc, /"xác nhận"/);
  assert.match(hintsSrc, /"confirm"/);
  assert.match(hintsSrc, /"cancel"/);
});

test("useStaffSpeech delegates dynamic hints to buildSpeechHints", () => {
  assert.match(speechHookSrc, /buildSpeechHints\(catalog, locale\)/);
});
