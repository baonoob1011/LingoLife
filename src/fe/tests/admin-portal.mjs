import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { build } from "vite";

async function bundleEntry(entry) {
  const [{ output }] = await build({
    logLevel: "silent",
    build: {
      write: false,
      lib: { entry, formats: ["es"] },
    },
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(output[0].code).toString("base64")
  );
}

function collectFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      out.push(...collectFiles(full));
    } else if (/\.(ts|tsx)$/.test(name)) {
      out.push(full);
    }
  }
  return out;
}

test("Admin Portal maintains strict 3D engine isolation (zero Three.js, R3F, or engine imports)", () => {
  const adminFiles = collectFiles("src/features/admin");
  assert.ok(adminFiles.length >= 12, "Expected modular admin files");

  const forbidden =
    /from\s+["'](?:three|@react-three\/|\.\.?\/(?:\.\.?\/)*engine(?:\/|["']))/;
  for (const file of adminFiles) {
    const src = readFileSync(file, "utf8");
    assert.ok(
      !forbidden.test(src),
      `Admin module ${file} must never import Three.js, R3F, or 3D engine code`,
    );
  }
});

test("Auth Portal maintains strict 3D engine isolation and uses static WebP hero asset", () => {
  const authFiles = collectFiles("src/features/auth");
  assert.ok(authFiles.length >= 5, "Expected modular auth files");

  const forbidden =
    /from\s+["'](?:three|@react-three\/|\.\.?\/(?:\.\.?\/)*engine(?:\/|["']))/;
  for (const file of authFiles) {
    const src = readFileSync(file, "utf8");
    assert.ok(
      !forbidden.test(src),
      `Auth module ${file} must never import Three.js, R3F, or 3D engine code`,
    );
  }

  const webpStat = statSync(
    "src/features/auth/assets/lifelingo-city-diorama.webp",
  );
  assert.ok(
    webpStat.size > 20_000 && webpStat.size < 350_000,
    `Expected optimized WebP diorama asset between 20 kB and 350 kB, got ${webpStat.size} bytes`,
  );
});

test("District metadata resolves all 4 Maple City zones cleanly and formats categories", async () => {
  const { resolveDistrictMeta, formatBuildingTypeLabel } = await bundleEntry(
    "src/features/admin/config/districtMeta.ts",
  );

  assert.equal(resolveDistrictMeta("maple-city:0:0").label, "Maple Street");
  assert.equal(resolveDistrictMeta("maple-city:0:-1").label, "Food Quarter");
  assert.equal(resolveDistrictMeta("maple-city:1:-1").label, "Market District");
  assert.equal(resolveDistrictMeta("maple-city:1:0").label, "Garden Quarter");
  assert.equal(
    formatBuildingTypeLabel("ELECTRONICS_STORE"),
    "Electronics Store",
  );
  assert.equal(formatBuildingTypeLabel("GAS_STATION"), "Gas Station");
});

test("Navigation config distinguishes live backend-backed modules from planned roadmap modules", async () => {
  const { ADMIN_NAV_ITEMS, PLANNED_MODULE_SPECS, findNavItem } =
    await bundleEntry("src/features/admin/config/navigation.ts");

  const liveIds = ADMIN_NAV_ITEMS.filter((i) => i.status === "live").map(
    (i) => i.id,
  );
  const plannedIds = ADMIN_NAV_ITEMS.filter((i) => i.status === "planned").map(
    (i) => i.id,
  );

  assert.deepEqual(liveIds, ["overview", "users", "roles", "buildings", "npcs"]);
  assert.deepEqual(plannedIds, ["learning", "system"]);
  for (const id of plannedIds) {
    assert.ok(
      PLANNED_MODULE_SPECS[id]?.requiredBackendApis.length > 0,
      `Planned module ${id} must declare required backend APIs honestly`,
    );
  }
  assert.equal(findNavItem("overview").label, "Overview");
});

test("Admin formatters handle null timestamps, initials, and status labels accurately", async () => {
  const { getInitials, formatDateTime, formatRelativeTime, formatStatusLabel } =
    await bundleEntry("src/features/admin/utils/formatters.ts");

  assert.equal(getInitials("System Admin", "admin@example.invalid"), "SA");
  assert.equal(getInitials(null, "admin@example.invalid"), "AE");
  assert.equal(formatDateTime(null), "Never");
  assert.equal(formatRelativeTime(null), "Never signed in");
  assert.equal(formatStatusLabel("ACTIVE"), "Active");
  assert.equal(formatStatusLabel("SUSPENDED"), "Suspended");
});
