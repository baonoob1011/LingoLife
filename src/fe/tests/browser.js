import { chromium, expect } from "@playwright/test";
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
const marketSmoke = process.env.INTERIOR_BROWSER_MARKET === "1";
const buildingSceneIds = new Map(
  buildingCatalog.buildings.map((building, index) => [
    building.code,
    100 + index,
  ]),
);
const interiorCatalog = JSON.parse(
  readFileSync(
    new URL(
      "../../be/src/main/resources/db/interior-layouts.json",
      import.meta.url,
    ),
  ),
);
function interiorFixture(sceneId) {
  const code = [...buildingSceneIds].find(([, id]) => id === sceneId)?.[0];
  const spec = interiorCatalog.scenes.find((scene) => scene.code === code);
  const legacy = process.env.INTERIOR_BENCHMARK_LEGACY === "1";
  const zones =
    !spec || legacy
      ? []
      : spec.zones.map((zone, index) => ({
          id: index + 1,
          code: zone.code,
          name: zone.name,
          minX: zone.bounds[0],
          minY: zone.bounds[1],
          minZ: zone.bounds[2],
          maxX: zone.bounds[3],
          maxY: zone.bounds[4],
          maxZ: zone.bounds[5],
        }));
  const definitions =
    !spec || legacy
      ? []
      : interiorCatalog.definitions.map((d, index) => ({
          id: index + 1,
          code: d.code,
          name: d.name,
          defaultProperties: {
            renderer: d.renderer,
            collider:
              d.halfX == null ? undefined : { halfX: d.halfX, halfZ: d.halfZ },
          },
        }));
  const instances =
    !spec || legacy
      ? []
      : spec.instances.map((item, index) => ({
          id: index + 1,
          code: item.code,
          name: item.code,
          status: "ACTIVE",
          coordinateSpace: item.parent ? "LOCAL" : "SCENE",
          definitionId: definitions.find((d) => d.code === item.definition).id,
          zoneId: zones.find((z) => z.code === item.zone)?.id ?? null,
          parentId: item.parent
            ? spec.instances.findIndex((i) => i.code === item.parent) + 1
            : null,
          posX: item.position[0],
          posY: item.position[1],
          posZ: item.position[2],
          rotX: item.rotation[0],
          rotY: item.rotation[1],
          rotZ: item.rotation[2],
          scaleX: item.scale[0],
          scaleY: item.scale[1],
          scaleZ: item.scale[2],
          version: 0,
          propertyOverrides: item.category
            ? { catalogCategory: item.category }
            : item.properties,
        }));
  return {
    scene: { id: sceneId, code, worldId: 1, buildingId: sceneId, floorId: 1 },
    floors: [],
    zones,
    definitions,
    instances,
    portals: [],
  };
}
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
  if (process.env.INTERIOR_BENCHMARK === "1") {
    await page.addInitScript(() => {
      window.interiorDrawStats = { calls: 0, triangles: 0 };
      for (const context of [WebGLRenderingContext, WebGL2RenderingContext]) {
        for (const [method, countIndex, instanceIndex] of [
          ["drawArrays", 2, -1],
          ["drawElements", 1, -1],
          ["drawArraysInstanced", 2, 3],
          ["drawElementsInstanced", 1, 4],
        ]) {
          if (!Object.hasOwn(context.prototype, method)) continue;
          const original = context.prototype[method];
          context.prototype[method] = function (...args) {
            window.interiorDrawStats.calls++;
            if (args[0] === this.TRIANGLES)
              window.interiorDrawStats.triangles +=
                (args[countIndex] / 3) *
                (instanceIndex < 0 ? 1 : args[instanceIndex]);
            return original.apply(this, args);
          };
        }
      }
    });
  }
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
      ...(marketSmoke
        ? {
            sceneId: buildingSceneIds.get("market"),
            sceneCode: "market",
            positionX: 0,
            positionY: 0,
            positionZ: -1.25,
          }
        : {}),
      playerId: 1,
      worldId: 1,
      sceneId: marketSmoke ? buildingSceneIds.get("market") : 1,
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
    const sceneCodeNpcMatch = pathname.match(
      /^\/api\/worlds\/1\/scenes\/code\/([^/]+)\/npcs$/,
    );
    const interiorMatch = pathname.match(/^\/api\/scenes\/(\d+)\/interior$/);
    const data = interiorMatch
      ? interiorFixture(Number(interiorMatch[1]))
      : sceneNpcMatch
        ? (npcResponses.get(Number(sceneNpcMatch[1])) ?? [])
        : sceneCodeNpcMatch
          ? (npcResponses.get(
              sceneCodeNpcMatch[1] === "maple-street"
                ? 1
                : buildingSceneIds.get(sceneCodeNpcMatch[1]),
            ) ?? [])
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
  const prompt = async (text) => {
    try {
      await page
        .locator("output")
        .filter({ hasText: text })
        .waitFor({ timeout: marketSmoke ? 20000 : 45000 });
    } catch (error) {
      await page.screenshot({ path: "dist/prompt-failure.png" });
      console.error("Prompt body:", await page.locator("body").innerText());
      console.error("Page errors:", errors, consoleErrors);
      throw error;
    }
  };
  if (marketSmoke) {
    const interactUntil = async (text) => {
      const target = page.locator("output").filter({ hasText: text });
      await expect
        .poll(
          async () => {
            if (await target.isVisible()) return true;
            await page.keyboard.press("e");
            return false;
          },
          { timeout: 20000, intervals: [100, 250, 500] },
        )
        .toBe(true);
    };
    await prompt("Exit Building");
    await page.waitForLoadState("networkidle");
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await page.screenshot({ path: "dist/market-layout.png" });
    await interactUntil(/Enter GS25/);
    await interactUntil("Exit Building");
    await interactUntil(/Enter GS25/);
  } else {
    await page.screenshot({ path: "dist/street.png" });
    await page.keyboard.down("w");
    await prompt(/Enter (Starbucks Coffee|Juniper Coffee)/);
    await page.keyboard.up("w");
    const entryStart = await page.evaluate(() => performance.now());
    await page.keyboard.press("e");
    await prompt("Exit Building");
    await page
      .locator(".transition.active")
      .waitFor({ state: "hidden", timeout: 60000 });
    const entryMs = await page.evaluate(
      (start) => performance.now() - start,
      entryStart,
    );
    if (process.env.INTERIOR_BENCHMARK === "1") {
      const metrics = await page.evaluate(
        () =>
          new Promise((resolve) => {
            const frames = [];
            const start = performance.now();
            const initial = { ...window.interiorDrawStats };
            let previous;
            function sample(now) {
              if (previous !== undefined) frames.push(now - previous);
              previous = now;
              if (now - start < 4000) return requestAnimationFrame(sample);
              const sorted = [...frames].sort((a, b) => a - b);
              const elapsed = now - start;
              resolve({
                frames: frames.length,
                fps: (frames.length * 1000) / elapsed,
                p95Ms: sorted[Math.floor(sorted.length * 0.95)],
                callsPerFrame:
                  (window.interiorDrawStats.calls - initial.calls) /
                  frames.length,
                trianglesPerFrame:
                  (window.interiorDrawStats.triangles - initial.triangles) /
                  frames.length,
                jsHeapMb: performance.memory
                  ? performance.memory.usedJSHeapSize / 1048576
                  : null,
              });
            }
            requestAnimationFrame(sample);
          }),
      );
      console.log(
        "INTERIOR_BENCHMARK",
        JSON.stringify({
          mode:
            process.env.INTERIOR_BENCHMARK_LEGACY === "1" ? "legacy" : "layout",
          entryMs,
          ...metrics,
        }),
      );
    }
    await page.getByRole("button", { name: "Morning" }).click();
    await page.getByText("Noon").waitFor();
    await page.screenshot({ path: "dist/cafe.png" });
  }
  await page.getByRole("button", { name: "Settings", exact: true }).waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
