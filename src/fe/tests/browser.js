import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const buildingCatalog = JSON.parse(
  readFileSync(
    new URL("../../be/src/main/resources/db/buildings.json", import.meta.url),
  ),
);
const npcCatalog = JSON.parse(
  readFileSync(
    new URL("../../be/src/main/resources/db/npcs.json", import.meta.url),
  ),
);
const buildingSceneIds = new Map(
  buildingCatalog.buildings.map((building, index) => [
    building.code,
    100 + index,
  ]),
);
const buildingResponses = buildingCatalog.buildings.map((building, index) => ({
  ...building,
  worldId: 1,
  worldCode: buildingCatalog.worldCode,
  entrances: [
    {
      ...building.entrance,
      primary: true,
      targetSceneId: 100 + index,
      targetSceneCode: building.code,
      targetSpawnPointCode: `${building.code.toUpperCase().replaceAll("-", "_")}_SPAWN`,
    },
  ],
}));
const npcResponses = new Map();
let nextNpcId = 1000;
for (const npc of npcCatalog.npcs) {
  if (npc.active === false) continue;
  const sceneId =
    npc.sceneCode === "maple-street" ? 1 : buildingSceneIds.get(npc.sceneCode);
  if (sceneId === undefined) continue;
  const response = npcResponses.get(sceneId) ?? [];
  response.push({
    id: nextNpcId++,
    npcCode: npc.npcCode,
    name: npc.name,
    npcType: npc.npcType,
    roleCode: npc.roleCode,
    sceneId,
    buildingId:
      npc.buildingCode === null ? null : buildingSceneIds.get(npc.buildingCode),
    modelKey: npc.modelKey,
    modelAssetId: null,
    interactionRadius: npc.interactionRadius,
    position: { x: npc.posX, y: npc.posY, z: npc.posZ },
    rotation: { x: npc.rotX, y: npc.rotY, z: npc.rotZ },
  });
  npcResponses.set(sceneId, response);
}
assert.equal(npcResponses.get(1)?.length, 12);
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
  const consoleErrors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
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
      userId: 1,
      email: "preview@example.invalid",
      displayName: "Preview",
      roles: [],
      permissions: [],
      profile: {
        id: 1,
        userId: 1,
        characterName: "Preview",
        avatar,
        englishLevel: "A1",
        totalXp: 0,
        preferredLanguage: "en",
      },
      settings: {
        masterVolume: 0.8,
        musicVolume: 0.5,
        soundVolume: 0.7,
        voiceVolume: 0.8,
        mouseSensitivity: 1,
        subtitlesEnabled: true,
        interfaceLanguage: "en",
      },
      checkpoint,
    },
    "/api/avatars": [avatar],
    "/api/world/enter": {
      ...checkpoint,
      playerId: 1,
      worldId: 1,
      sceneId: 1,
      wsPath: "/ws/world",
      wsTicket: "preview",
      characterName: "Preview",
      avatarCode: avatar.code,
      avatarModelUrl: avatar.modelUrl,
      simulationTps: 30,
      snapshotHz: 10,
    },
    "/api/worlds/maple-city/buildings": buildingResponses,
  };
  await page.route("**/api/**", (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const sceneNpcMatch = pathname.match(
      /^\/api\/worlds\/1\/scenes\/(\d+)\/npcs$/,
    );
    const data = sceneNpcMatch
      ? npcResponses.get(Number(sceneNpcMatch[1])) ?? []
      : fixtures[pathname];
    return data
      ? route.fulfill({ json: { success: true, data } })
      : route.abort();
  });
  await page.routeWebSocket("**/ws/world**", () => {});
  await page.goto("http://127.0.0.1:4188/");
  await page.getByRole("button", { name: "Enter World" }).click();
  try {
    await page
      .getByRole("button", { name: "Settings", exact: true })
      .waitFor({ timeout: 30000 });
  } catch (error) {
    await page.screenshot({ path: "dist/browser-failure.png" });
    console.error("Browser body:", await page.locator("body").innerText());
    console.error("Page errors:", errors);
    console.error("Console errors:", consoleErrors);
    throw error;
  }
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
  await page.getByRole("button", { name: "Morning" }).click();
  await page.getByText("Noon").waitFor();
  await page.screenshot({ path: "dist/cafe.png" });
  await page.getByRole("button", { name: "Settings", exact: true }).waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
