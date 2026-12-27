import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const buildingCatalog = JSON.parse(
  readFileSync(
    new URL("../../be/src/main/resources/db/buildings.json", import.meta.url),
  ),
);
const buildingResponses = buildingCatalog.buildings.map((building) => ({
  ...building,
  worldId: 1,
  worldCode: buildingCatalog.worldCode,
  entrances: [
    {
      ...building.entrance,
      primary: true,
      targetSceneCode: null,
      targetSpawnPointCode: null,
    },
  ],
}));
const server = await preview({
  preview: { host: "127.0.0.1", port: 4188, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 540 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  // The standalone preview has no identity provider or game server.
  const avatar = { id: 1, code: "EXPLORER_CLASSIC", name: "Explorer" };
  const checkpoint = {
    sceneId: 1,
    sceneCode: "maple-street",
    positionX: -4.356,
    positionY: 0,
    positionZ: -3.65,
    rotationY: 0,
  };
  const fixtures = {
    "/api/auth/refresh": { accessToken: "preview-only" },
    "/api/auth/me": {
      email: "preview@example.invalid",
      profile: {
        characterName: "Preview",
        avatar,
        englishLevel: "A1",
        totalXp: 0,
      },
      checkpoint,
    },
    "/api/avatars": [avatar],
    "/api/world/enter": {
      ...checkpoint,
      playerId: 1,
      worldId: 1,
      wsPath: "/ws/world",
      wsTicket: "preview",
      characterName: "Preview",
      avatarCode: avatar.code,
    },
    "/api/worlds/maple-city/buildings": buildingResponses,
  };
  await page.route("**/api/**", (route) => {
    const data = fixtures[new URL(route.request().url()).pathname];
    return data
      ? route.fulfill({ json: { success: true, data } })
      : route.abort();
  });
  await page.routeWebSocket("**/ws/world**", () => {});
  await page.goto("http://127.0.0.1:4188/");
  await page.getByRole("button", { name: "Enter World" }).click();
  await page
    .getByRole("button", { name: "Settings", exact: true })
    .waitFor({ timeout: 60000 });
  await page.screenshot({ path: "dist/street.png" });
  await page.keyboard.down("w");
  const prompt = async (text) =>
    page
      .locator("output")
      .filter({ hasText: text })
      .waitFor({ timeout: 45000 });
  await prompt(/Enter (Starbucks Coffee|Juniper Coffee)/);
  await page.keyboard.up("w");
  await page.keyboard.press("e");
  await prompt("Exit Building");
  await page.locator(".hail").waitFor({ state: "detached" });
  assert.equal(await page.locator(".hail").count(), 0);
  await page.keyboard.down("w");
  await prompt("Talk to Barista");
  await page.keyboard.up("w");
  await page.keyboard.press("e");
  await page.getByLabel("Reply").waitFor();
  for (const s of ["Could I have a latte, please?", "To go"]) {
    await page.getByLabel("Reply").fill(s);
    await page.getByText("Send", { exact: true }).click();
  }
  await page
    .getByText(/Your drink will be ready at the pickup counter/)
    .waitFor();
  await page.keyboard.press("Escape");
  await page.keyboard.down("s");
  await prompt("Exit Building");
  await page.keyboard.up("s");
  await page.getByRole("button", { name: "Morning" }).click();
  await page.getByText("Noon").waitFor();
  await page.screenshot({ path: "dist/cafe.png" });
  await page.keyboard.press("e");
  await prompt(/Enter (Starbucks Coffee|Juniper Coffee)/);
  await page.getByRole("button", { name: "Settings", exact: true }).waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
