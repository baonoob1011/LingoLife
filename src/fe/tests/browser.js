import { chromium, expect } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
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
const roomCatalog = JSON.parse(
  readFileSync(
    new URL("../public/assets/3d/rooms/index.json", import.meta.url),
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
    await page.addInitScript((trackGpuResources) => {
      window.interiorDrawStats = { calls: 0, triangles: 0 };
      window.interiorLongTasks = [];
      if (trackGpuResources) {
        window.interiorGpuResources = {
          texturesCreated: 0,
          texturesDeleted: 0,
          liveTextures: new Set(),
        };
      }
      if ("PerformanceObserver" in window) {
        try {
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              window.interiorLongTasks.push({
                startTime: entry.startTime,
                duration: entry.duration,
                name: entry.name,
              });
            }
          }).observe({ type: "longtask", buffered: true });
        } catch {
          // Long Task API is not available in every Chromium build.
        }
      }
      for (const context of [WebGLRenderingContext, WebGL2RenderingContext]) {
        if (trackGpuResources) {
          const originalCreateTexture = context.prototype.createTexture;
          const originalDeleteTexture = context.prototype.deleteTexture;
          context.prototype.createTexture = function (...args) {
            const texture = originalCreateTexture.apply(this, args);
            if (texture) {
              window.interiorGpuResources.texturesCreated += 1;
              window.interiorGpuResources.liveTextures.add(texture);
            }
            return texture;
          };
          context.prototype.deleteTexture = function (texture) {
            if (texture && window.interiorGpuResources.liveTextures.delete(texture)) {
              window.interiorGpuResources.texturesDeleted += 1;
            }
            return originalDeleteTexture.call(this, texture);
          };
        }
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
    }, process.env.INTERIOR_MEMORY_LOOP === "1");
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
  const profileParams = new URLSearchParams();
  if (process.env.INTERIOR_BENCHMARK === "1") {
    profileParams.set("profile", "1");
  }
  const profileQuery = profileParams.toString()
    ? `?${profileParams.toString()}`
    : "";
  await page.goto(`http://127.0.0.1:4188/${profileQuery}`);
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
    if (process.env.INTERIOR_BROWSER_MARKET_WALK === "1") {
      await page.keyboard.down("w");
      await page.keyboard.down("d");
      await page.evaluate(
        () =>
          new Promise((resolve) => {
            let frames = 0;
            const nextFrame = () => {
              if (++frames >= 90) resolve();
              else requestAnimationFrame(nextFrame);
            };
            requestAnimationFrame(nextFrame);
          }),
      );
      await page.keyboard.up("w");
      await page.keyboard.up("d");
      await page.screenshot({ path: "dist/market-walk.png" });
    } else {
      await interactUntil(/Enter GS25/);
      await interactUntil("Exit Building");
      await interactUntil(/Enter GS25/);
    }
  } else {
    await page.screenshot({ path: "dist/street.png" });
    await page.keyboard.down("w");
    await prompt(/Enter (Starbucks Coffee|Juniper Coffee)/);
    await page.keyboard.up("w");
    if (process.env.INTERIOR_MEMORY_LOOP === "1") {
      await expect
        .poll(() => page.evaluate(() => Boolean(window.benchmarkWorld)), {
          timeout: 10000,
        })
        .toBe(true);
      await page.evaluate(() => {
        window.__interiorPerfWorld = window.benchmarkWorld;
      });
    }
    if (
      process.env.INTERIOR_BENCHMARK === "1" &&
      process.env.INTERIOR_BENCHMARK_CACHE === "warm"
    ) {
      await expect
        .poll(
          () =>
            page.evaluate(
              () =>
                performance
                  .getEntriesByType("resource")
                  .filter((entry) => entry.name.includes("/assets/cafe-real/"))
                  .length >= 29,
            ),
          { timeout: 30000, intervals: [250, 500, 1000] },
        )
        .toBe(true);
    }
    const entryStart = await page.evaluate(() => performance.now());
    const tracing =
      process.env.INTERIOR_BENCHMARK === "1" &&
      process.env.INTERIOR_TRACE === "1";
    const tracePath = resolve(
      process.env.INTERIOR_TRACE_PATH ?? "dist/perf-v5-starbucks-entry-trace.json",
    );
    if (tracing) {
      mkdirSync(dirname(tracePath), { recursive: true });
      await browser.startTracing(page, {
        path: tracePath,
        screenshots: false,
        categories: [
          "devtools.timeline",
          "disabled-by-default-devtools.timeline",
          "blink.user_timing",
          "v8",
          "gpu",
        ],
      });
    }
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
      const sampleFrames = async (phase, durationMs) =>
        page.evaluate(
          ({ phaseName, duration }) =>
            new Promise((resolve) => {
              const frames = [];
              const start = performance.now();
              const initial = { ...window.interiorDrawStats };
              let previous;
              function sample(now) {
                if (previous !== undefined) frames.push(now - previous);
                previous = now;
                if (now - start < duration)
                  return requestAnimationFrame(sample);
                const sorted = [...frames].sort((a, b) => a - b);
                const percentile = (value) =>
                  sorted[
                    Math.min(
                      sorted.length - 1,
                      Math.floor(sorted.length * value),
                    )
                  ] ?? null;
                const marks = performance
                  .getEntriesByType("mark")
                  .filter(
                    (entry) =>
                      entry.name.startsWith("lifelingo:cafe-") ||
                      entry.name ===
                        `lifelingo:benchmark-phase-${phaseName}-start`,
                  )
                  .map(({ name, startTime }) => ({ name, startTime }));
                const measures = performance
                  .getEntriesByType("measure")
                  .filter((entry) => entry.name.startsWith("lifelingo:cafe-"))
                  .map(({ name, startTime, duration: elapsed }) => ({
                    name,
                    startTime,
                    duration: elapsed,
                  }));
                const cafeEntryStart =
                  performance.getEntriesByName(
                    "lifelingo:cafe-entry-request",
                  )[0]?.startTime ?? start;
                const cafeResources = performance
                  .getEntriesByType("resource")
                  .filter(
                    (entry) =>
                      (entry.name.includes("/assets/cafe-real/") ||
                        /CafeInterior-[^/]+\.js/.test(entry.name)) &&
                      entry.startTime >= cafeEntryStart &&
                      entry.startTime <= now,
                  )
                  .map(({ name, transferSize, encodedBodySize }) => ({
                    name: new URL(name).pathname.split("/").slice(-2).join("/"),
                    transferSize,
                    encodedBodySize,
                  }));
                const world = window.benchmarkWorld;
                resolve({
                  phase: phaseName,
                  frames: frames.length,
                  fps: (frames.length * 1000) / (now - start),
                  p50Ms: percentile(0.5),
                  p95Ms: percentile(0.95),
                  p99Ms: percentile(0.99),
                  maxFrameMs: sorted.at(-1) ?? null,
                  callsPerFrame:
                    (window.interiorDrawStats.calls - initial.calls) /
                    Math.max(1, frames.length),
                  trianglesPerFrame:
                    (window.interiorDrawStats.triangles - initial.triangles) /
                    Math.max(1, frames.length),
                  jsHeapMb: performance.memory
                    ? performance.memory.usedJSHeapSize / 1048576
                    : null,
                  longTasks: (() => {
                    const tasks = window.interiorLongTasks.filter(
                      (task) =>
                        task.startTime >= start && task.startTime <= now,
                    );
                    return {
                      count: tasks.length,
                      totalMs: tasks.reduce(
                        (total, task) => total + task.duration,
                        0,
                      ),
                      maxMs: Math.max(0, ...tasks.map((task) => task.duration)),
                      tasks,
                    };
                  })(),
                  marks,
                  measures,
                  cafeAssetNetwork: {
                    requests: cafeResources.length,
                    transferBytes: cafeResources.reduce(
                      (total, resource) => total + resource.transferSize,
                      0,
                    ),
                    encodedBytes: cafeResources.reduce(
                      (total, resource) => total + resource.encodedBodySize,
                      0,
                    ),
                    files: cafeResources,
                  },
                  worldApiAvailable: Boolean(world),
                  streaming: world
                    ? {
                        ...world.streamingMetrics,
                        loadedGeometries: world.renderer.info.memory.geometries,
                        loadedTextures: world.renderer.info.memory.textures,
                        programs: world.renderer.info.programs?.length ?? null,
                        drawCalls: world.renderer.info.render.calls,
                        triangles: world.renderer.info.render.triangles,
                      }
                    : null,
                });
              }
              performance.mark(`lifelingo:benchmark-phase-${phaseName}-start`);
              requestAnimationFrame(sample);
            }),
          { phaseName: phase, duration: durationMs },
        );

      const postEntry = await sampleFrames("post-entry-stationary", 4000);
      await page.keyboard.down("w");
      const walking = await sampleFrames("post-entry-walking", 15000);
      await page.keyboard.up("w");
      const metrics = { postEntry, walking };
      if (process.env.INTERIOR_MEMORY_LOOP === "1") {
        const memorySamples = [];
        const captureMemory = async (label) => {
          await page.evaluate(
            () =>
              new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
              ),
          );
          memorySamples.push(
            await page.evaluate((sampleLabel) => {
              const world = window.__interiorPerfWorld;
              return {
                label: sampleLabel,
                sampledAtMs: performance.now(),
                heapMb: performance.memory
                  ? performance.memory.usedJSHeapSize / 1048576
                  : null,
                geometries: world.renderer.info.memory.geometries,
                textures: world.renderer.info.memory.textures,
                programs: world.renderer.info.programs?.length ?? null,
                gpuTextures: window.interiorGpuResources
                  ? {
                      created: window.interiorGpuResources.texturesCreated,
                      deleted: window.interiorGpuResources.texturesDeleted,
                      live: window.interiorGpuResources.liveTextures.size,
                    }
                  : null,
                streaming: world.streamingMetrics
                  ? {
                      activeChunks: world.streamingMetrics.activeChunks,
                      cachedChunks: world.streamingMetrics.cachedChunks,
                      pendingAssets: world.streamingMetrics.pendingAssets,
                      loadingAssets: world.streamingMetrics.loadingAssets,
                      cacheHits: world.streamingMetrics.cacheHits,
                      cacheMisses: world.streamingMetrics.cacheMisses,
                    }
                  : null,
                cafeAssetRequests: performance
                  .getEntriesByType("resource")
                  .filter((entry) => entry.name.includes("/assets/cafe-real/"))
                  .length,
              };
            }, label),
          );
        };
        const setHarnessPose = async (x, z, yaw = 0) => {
          await page.evaluate(
            ({ poseX, poseZ, poseYaw }) => {
              const world = window.__interiorPerfWorld;
              const runtime = world.localPlayerRuntime;
              runtime.thirdPerson = false;
              runtime.avatarX = poseX;
              runtime.avatarY = 0;
              runtime.avatarZ = poseZ;
              runtime.lookYaw = poseYaw;
              runtime.bodyYaw = poseYaw;
              runtime.moving = false;
              runtime.sprinting = false;
              runtime.moveDirX = 0;
              runtime.moveDirZ = 0;
              runtime.actualMoveX = 0;
              runtime.actualMoveZ = 0;
              runtime.pendingInputs = [];
              world.camera.position.set(poseX, 1.62, poseZ);
              world.camera.rotation.set(0, poseYaw, 0);
            },
            { poseX: x, poseZ: z, poseYaw: yaw },
          );
        };
        const enterLabels = {
          cafe: /Enter (Starbucks Coffee|Juniper Coffee)/,
          cinema: "Enter CGV Cinemas",
          market: "Enter GS25",
        };
        const placeOutside = async (code) => {
          const building = buildingCatalog.buildings.find(
            (candidate) => candidate.code === code,
          );
          assert.ok(building, `Missing building fixture for ${code}`);
          const side = building.facingSide ?? 1;
          await setHarnessPose(
            building.entrance.posX,
            building.entrance.posZ - side * 0.5,
            building.entrance.facingYaw,
          );
          await prompt(enterLabels[code]);
        };
        const waitForTransition = () =>
          page
            .locator(".transition.active")
            .waitFor({ state: "hidden", timeout: 60000 });
        const pressUntilPrompt = async (expected) => {
          const target = page.locator("output").filter({ hasText: expected });
          for (let attempt = 0; attempt < 6; attempt += 1) {
            await page.keyboard.press("e");
            try {
              await target.waitFor({ timeout: 1000 });
              return;
            } catch {
              // Portal input has a short action cooldown; retry only while the
              // expected prompt has not appeared in the rendered UI.
            }
          }
          throw new Error(`Portal did not reach prompt: ${expected}`);
        };
        const enterBuilding = async (code, label = code) => {
          await placeOutside(code);
          await pressUntilPrompt("Exit Building");
          await waitForTransition();
          await captureMemory(`${label}-inside`);
        };
        const exitBuilding = async (code, label = code) => {
          if (code === "cinema") {
            await setHarnessPose(0, 8);
          } else {
            const exit = roomCatalog[code]?.exit;
            assert.ok(exit, `Missing room exit fixture for ${code}`);
            await setHarnessPose(exit[0], exit[1]);
          }
          await prompt("Exit Building");
          await pressUntilPrompt(enterLabels[code]);
          await waitForTransition();
          await captureMemory(`${label}-outside`);
        };

        await page.screenshot({ path: "dist/cafe-memory-loop-starbucks.png" });
        await captureMemory("starbucks-after-walk");
        await exitBuilding("cafe", "initial-cafe");
        const memoryRounds = Math.max(
          1,
          Number.parseInt(process.env.INTERIOR_MEMORY_ROUNDS ?? "2", 10) || 2,
        );
        const route = (process.env.INTERIOR_MEMORY_ROUTE ?? "cafe,cinema,market")
          .split(",")
          .map((code) => code.trim())
          .filter(Boolean);
        assert.ok(route.length > 0, "Memory loop requires at least one scene");
        for (const code of route) {
          assert.ok(enterLabels[code], `Unknown memory-loop scene: ${code}`);
        }
        for (let round = 1; round <= memoryRounds; round += 1) {
          for (const code of route) {
            const label = `round-${round}-${code}`;
            await enterBuilding(code, label);
            await exitBuilding(code, label);
          }
        }
        console.log(
          "INTERIOR_MEMORY_LOOP",
          JSON.stringify({ rounds: memoryRounds, route, samples: memorySamples }),
        );
      }
      if (tracing) await browser.stopTracing();
      console.log(
        "INTERIOR_BENCHMARK",
        JSON.stringify({
          mode:
            process.env.INTERIOR_BENCHMARK_LEGACY === "1" ? "legacy" : "layout",
          entryMs,
          tracePath: tracing ? tracePath : null,
          ...metrics,
        }),
      );
    }
    if (process.env.INTERIOR_BENCHMARK !== "1") {
      await page.getByRole("button", { name: "Morning" }).click();
      await page.getByText("Noon").waitFor();
      await page.screenshot({ path: "dist/cafe.png" });
      await page.keyboard.press("e");
      await prompt(/Enter (Starbucks Coffee|Juniper Coffee)/);
    } else {
      await page.screenshot({ path: "dist/cafe-walking-benchmark.png" });
    }
  }
  await page.getByRole("button", { name: "Settings", exact: true }).waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
