import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const testDirectory = dirname(fileURLToPath(import.meta.url));
const cafeObjectsPath = resolve(testDirectory, "../src/engine/cafeObjects.ts");
const cafeMappingPath = resolve(
  testDirectory,
  "../src/features/city/cafeVocabulary.ts",
);
const seedPath = resolve(
  testDirectory,
  "../../../src/be/src/main/resources/db/seed/juniper-vocabulary-v2.sql",
);
const layoutPath = resolve(
  testDirectory,
  "../../../src/be/src/main/resources/db/interior-layouts.json",
);

test("all interactive cafe anchors map to vocabulary seeded for their object code", async () => {
  const [objectSource, mappingSource, seedSource, layoutSource] =
    await Promise.all([
      readFile(cafeObjectsPath, "utf8"),
      readFile(cafeMappingPath, "utf8"),
      readFile(seedPath, "utf8"),
      readFile(layoutPath, "utf8"),
    ]);
  const anchorBlock = objectSource.match(
    /export const CAFE_OBJECTS:[\s\S]*?const originalCafeObjects/,
  )?.[0];
  assert.ok(anchorBlock, "CAFE_OBJECTS declaration should exist");
  const anchorIds = [...anchorBlock.matchAll(/\bid:\s*"([^"]+)"/g)].map(
    (match) => match[1],
  );

  const mappings = [
    ...mappingSource.matchAll(
      /^\s*(?:"([^"]+)"|([a-z][\w-]*)):\s*"([A-Z0-9_]+)"/gm,
    ),
  ].map((match) => [match[1] ?? match[2], match[3]]);
  const mappingById = new Map(mappings);
  const objectMappingBlock = seedSource.match(
    /INSERT INTO object_vocabularies[\s\S]*?\) AS mapping\(object_code, normalized_term\)/,
  )?.[0];
  assert.ok(objectMappingBlock, "object vocabulary seed mapping should exist");
  const seededObjectCodes = new Set(
    [...objectMappingBlock.matchAll(/\('([A-Z0-9_]+)',\s*'[^']+'\)/g)].map(
      (match) => match[1],
    ),
  );
  const allObjectCodes = new Set([
    ...[...seedSource.matchAll(/\('([A-Z0-9_]+)',\s*'[^']+'\)/g)].map(
      (match) => match[1],
    ),
    ...[...layoutSource.matchAll(/"definition"\s*:\s*"([A-Z0-9_]+)"/g)].map(
      (match) => match[1],
    ),
  ]);

  assert.equal(
    anchorIds.length,
    32,
    "the cafe interaction target count should match the 32 full-cafe anchors",
  );
  assert.equal(
    mappingById.size,
    anchorIds.length,
    "each anchor needs one stable object code",
  );
  for (const anchorId of anchorIds) {
    const objectCode = mappingById.get(anchorId);
    assert.ok(objectCode, `missing Backend object code for ${anchorId}`);
    assert.ok(
      allObjectCodes.has(objectCode),
      `missing object definition for ${objectCode}`,
    );
    assert.ok(
      seededObjectCodes.has(objectCode),
      `missing vocabulary link for ${objectCode}`,
    );
  }
});
