import { chromium } from "@playwright/test";
import { createServer, preview } from "vite";
import { cpus, totalmem, platform, release } from "node:os";
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { finishSceneAudit, installSceneAudit } from "./scene-audit.mjs";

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
const buildingResponses = buildingCatalog.buildings.map((building, index) => ({
  ...building,
  worldId: 1,
  worldCode: buildingCatalog.worldCode,
  entrances: [
    {
      ...building.entrance,
      primary: true,
      targetSceneId: index + 2,
      targetSceneCode: building.code,
      targetSpawnPointCode: null,
    },
  ],
}));
const outdoorNpcResponses = npcCatalog.npcs
  .filter((npc) => npc.sceneCode === "maple-street")
  .slice(0, 12)
  .map((npc, index) => ({
    id: index + 1,
    npcCode: npc.npcCode,
    name: npc.name,
    npcType: npc.npcType,
    roleCode: npc.roleCode,
    sceneId: 1,
    buildingId: null,
    modelKey: npc.modelKey,
    modelAssetId: null,
    interactionRadius: npc.interactionRadius,
    position: { x: npc.posX, y: npc.posY, z: npc.posZ },
    rotation: { x: npc.rotX, y: npc.rotY, z: npc.rotZ },
  }));

// Local benchmark with a mocked identity and world connection.
const production = process.env.PROFILE_PRODUCTION === "1";
const server = production
  ? await preview({
      preview: { host: "127.0.0.1", port: 4193, strictPort: true },
    })
  : await createServer({
      server: { host: "127.0.0.1", port: 4193, strictPort: true },
    });
if (!production) await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  headless: process.env.PROFILE_HEADLESS !== "0",
  args: ["--enable-unsafe-swiftshader"],
});
const results = [];
try {
  const qualities = (process.env.QUALITIES ?? "1").split(",").map(Number);
  for (const quality of qualities) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    await page.addInitScript(
      ({ quality, fixedScale, instrument }) => {
        localStorage.setItem(
          "lifelingo_device_graphics_v1",
          JSON.stringify({ quality }),
        );
        if (fixedScale) localStorage.setItem("lifelingo_fixed_scale", "1");
        else localStorage.removeItem("lifelingo_fixed_scale");
        window.benchmarkShaderLinks = 0;
        window.benchmarkGlEvents = {
          compileShader: [],
          linkProgram: [],
          texImage2D: [],
          texSubImage2D: [],
        };
        if (!instrument) return;
        for (const context of [
          window.WebGLRenderingContext,
          window.WebGL2RenderingContext,
        ]) {
          if (!context) continue;
          for (const method of Object.keys(window.benchmarkGlEvents)) {
            if (!Object.hasOwn(context.prototype, method)) continue;
            const original = context.prototype[method];
            context.prototype[method] = function (...args) {
              const start = performance.now();
              try {
                return original.apply(this, args);
              } finally {
                window.benchmarkGlEvents[method].push({
                  startMs: start,
                  durationMs: performance.now() - start,
                });
                if (method === "linkProgram") window.benchmarkShaderLinks++;
              }
            };
          }
        }
      },
      {
        quality,
        fixedScale: process.env.PROFILE_FIXED_SCALE !== "0",
        instrument: process.env.PROFILE_INSTRUMENT !== "0",
      },
    );
    const avatar = { id: 1, code: "EXPLORER_CLASSIC", name: "Explorer" };
    const checkpoint = {
      id: 1,
      playerId: 1,
      sceneId: 1,
      sceneCode: "maple-street",
      positionX: Number(process.env.PROFILE_START_X ?? -4.356),
      positionY: 0,
      positionZ: Number(process.env.PROFILE_START_Z ?? -3.65),
      rotationY: Number(process.env.PROFILE_START_YAW ?? 0),
      updatedAt: new Date().toISOString(),
      version: 1,
    };
    const savedCharacter = {
      id: 1,
      displayName: "Benchmark",
      modelKey: "MALE",
      skinColor: "#8b5e3c",
      eyeColor: "#28231f",
      equipment: [],
    };
    const fixtures = {
      "/api/auth/refresh": {
        accessToken: "local-benchmark",
        tokenType: "Bearer",
        expiresIn: 3600,
      },
      "/api/auth/me": {
        userId: 1,
        email: "benchmark@example.invalid",
        displayName: "Benchmark",
        roles: ["PLAYER"],
        permissions: [],
        profile: {
          id: 1,
          userId: 1,
          characterName: "Benchmark",
          avatar,
          englishLevel: "A1",
          totalXp: 0,
          preferredLanguage: "en",
          characterConfigured: false,
        },
        settings: {
          masterVolume: 0.5,
          musicVolume: 0.5,
          soundVolume: 0.5,
          voiceVolume: 0.5,
          mouseSensitivity: 1,
          subtitlesEnabled: true,
          interfaceLanguage: "en",
        },
        checkpoint,
      },
      "/api/avatars": [
        {
          ...avatar,
          description: null,
          modelUrl: "/assets/3d/resident.glb",
          thumbnailUrl: null,
        },
      ],
      "/api/player/character": savedCharacter,
      "/api/player/character/cosmetics": [],
      "/api/worlds/1/scenes/1/npcs": outdoorNpcResponses,
      "/api/worlds/1/scenes/code/maple-street/npcs": outdoorNpcResponses,
      "/api/world/enter": {
        ...checkpoint,
        playerId: 1,
        worldId: 1,
        wsPath: "/ws/world",
        wsTicket: "local-benchmark",
        characterName: "Benchmark",
        avatarCode: avatar.code,
        avatarModelUrl: "/assets/3d/resident.glb",
        simulationTps: 20,
        snapshotHz: 10,
      },
      "/api/worlds/maple-city/buildings": buildingResponses,
    };
    const errors = [];
    const requestFailures = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("requestfailed", (request) => {
      requestFailures.push(
        `${request.method()} ${request.url()}: ${request.failure()?.errorText ?? "failed"}`,
      );
    });
    await page.route("**/api/**", (route) => {
      const request = route.request();
      const pathname = new URL(request.url()).pathname;
      const data = fixtures[pathname];
      return data
        ? route.fulfill({ json: { success: true, data } })
        : route.abort();
    });
    await page.routeWebSocket("**/ws/world**", () => {});
    const profileUrl = `http://127.0.0.1:4193/?profile=1${process.env.PROFILE_URL_PARAMS ? `&${process.env.PROFILE_URL_PARAMS}` : ""}`;
    await page.goto(profileUrl);
    if (process.env.PROFILE_BAKE_BRIDGE_DIR && !production) {
      try {
        await page.evaluate(
          () => import("/scripts/bake-static-bridge.browser.js"),
        );
      } catch (error) {
        if (!String(error).includes("Execution context was destroyed"))
          throw error;
      }
      await page.goto(profileUrl);
    }
    const cpuSession = process.env.PROFILE_CPU_OUTPUT
      ? await page.context().newCDPSession(page)
      : null;
    if (cpuSession) {
      await cpuSession.send("Profiler.enable");
      await cpuSession.send("Profiler.setSamplingInterval", { interval: 1000 });
      if (process.env.PROFILE_CPU_WARM !== "1") {
        await cpuSession.send("Profiler.start");
      }
    }
    const settingsButton = page.getByRole("button", {
      name: "Settings",
      exact: true,
    });
    if ((await settingsButton.count()) === 0) {
      const enterButton = page.getByRole("button", {
        name: /^(?:Enter World|Lưu & Vào Map)$/i,
      });
      try {
        await enterButton.waitFor({ timeout: 60000 });
        await enterButton.click();
      } catch (error) {
        const visibleText = await page
          .locator("body")
          .innerText()
          .catch(() => "<page text unavailable>");
        if (process.env.PROFILE_SHOT) {
          await page
            .screenshot({ path: process.env.PROFILE_SHOT })
            .catch(() => {});
        }
        throw new Error(
          `World entry action was unavailable. Visible page text: ${visibleText.slice(0, 1200)}. Browser errors: ${errors.join(" | ") || "none"}. Failed requests: ${requestFailures.join(" | ") || "none"}`,
          { cause: error },
        );
      }
    }
    try {
      await settingsButton.waitFor({ timeout: 90000 });
      await page.waitForFunction(() => !!window.benchmarkWorld, undefined, {
        timeout: 90000,
      });
    } catch (error) {
      const visibleText = await page
        .locator("body")
        .innerText()
        .catch(() => "<page text unavailable>");
      if (process.env.PROFILE_SHOT) {
        await page
          .screenshot({ path: process.env.PROFILE_SHOT })
          .catch(() => {});
      }
      throw new Error(
        `World HUD did not become ready. Visible page text: ${visibleText.slice(0, 1200)}. Browser errors: ${errors.join(" | ") || "none"}. Failed requests: ${requestFailures.join(" | ") || "none"}`,
        { cause: error },
      );
    }
    const worldReadyMs = await page.evaluate(() => performance.now());
    await page.evaluate(
      ({ useGpuTimer, instrument }) => {
        const gl = window.benchmarkWorld.renderer;
        const render = gl.render.bind(gl);
        const raw = gl.getContext();
        const timer = useGpuTimer
          ? raw.getExtension("EXT_disjoint_timer_query_webgl2")
          : null;
        const pending = [];
        window.benchmarkRenderPasses = [];
        window.benchmarkGpu = {
          supported: Boolean(timer),
          samples: [],
          pending: 0,
          disjoint: 0,
        };
        if (!instrument && !useGpuTimer) return;
        if (timer) {
          const poll = () => {
            for (let i = pending.length - 1; i >= 0; i--) {
              const item = pending[i];
              if (
                !raw.getQueryParameter(item.query, raw.QUERY_RESULT_AVAILABLE)
              )
                continue;
              if (raw.getParameter(timer.GPU_DISJOINT_EXT)) {
                window.benchmarkGpu.disjoint++;
              } else {
                window.benchmarkGpu.samples.push({
                  kind: item.kind,
                  startMs: item.startMs,
                  gpuMs:
                    raw.getQueryParameter(item.query, raw.QUERY_RESULT) / 1e6,
                });
              }
              raw.deleteQuery(item.query);
              pending.splice(i, 1);
            }
            window.benchmarkGpu.pending = pending.length;
            requestAnimationFrame(poll);
          };
          requestAnimationFrame(poll);
        }
        gl.render = (scene, camera) => {
          const startMs = performance.now();
          const kind = camera.isOrthographicCamera ? "map" : "main";
          const query = timer ? raw.createQuery() : null;
          if (query) raw.beginQuery(timer.TIME_ELAPSED_EXT, query);
          const result = render(scene, camera);
          if (query) {
            raw.endQuery(timer.TIME_ELAPSED_EXT);
            pending.push({ query, kind, startMs });
          }
          window.benchmarkRenderPasses.push({
            kind,
            startMs,
            durationMs: performance.now() - startMs,
            calls: gl.info.render.calls,
            triangles: gl.info.render.triangles,
            shadowEnabled: gl.shadowMap.enabled,
          });
          return result;
        };
      },
      {
        useGpuTimer: process.env.PROFILE_GPU_TIMER === "1",
        instrument: process.env.PROFILE_INSTRUMENT !== "0",
      },
    );
    if (process.env.PROFILE_WAIT_MAP !== "0") {
      await page.waitForFunction(
        () => Boolean(window.benchmarkWorld.getCapturedMap()),
        undefined,
        { timeout: 90000 },
      );
    }
    const mapReadyMs = await page.evaluate(() => performance.now());
    if (process.env.PROFILE_BAKE_BRIDGE_DIR) {
      if (production) {
        throw new Error("Bridge baking requires the Vite development server");
      }
      await page.waitForFunction(
        () =>
          Boolean(
            window.benchmarkWorld.scene.getObjectByName("VenetianMarbleBridge"),
          ),
        undefined,
        { timeout: 30000 },
      );
      const manifest = await page.evaluate(async () => {
        const { bakeStaticBridge } =
          await import("/scripts/bake-static-bridge.browser.js");
        return bakeStaticBridge(window.benchmarkWorld.scene);
      });
      const directory = process.env.PROFILE_BAKE_BRIDGE_DIR;
      await mkdir(directory, { recursive: true });
      for (const chunk of manifest.chunks) {
        const bytes = await page.evaluate(async (url) => {
          const buffer = await (await fetch(url)).arrayBuffer();
          URL.revokeObjectURL(url);
          return Array.from(new Uint8Array(buffer));
        }, chunk.url);
        await writeFile(join(directory, chunk.file), Buffer.from(bytes));
        delete chunk.url;
      }
      await writeFile(
        join(directory, "manifest.json"),
        JSON.stringify(manifest, null, 2),
      );
      if (process.env.PROFILE_BAKE_SHOT_PREFIX) {
        await page.screenshot({
          path: `${process.env.PROFILE_BAKE_SHOT_PREFIX}-before.png`,
        });
        await page.evaluate(
          async ({ baseUrl, files }) => {
            const { previewBakedBridge } =
              await import("/scripts/bake-static-bridge.browser.js");
            window.restoreBridgePilot = await previewBakedBridge(
              window.benchmarkWorld.scene,
              baseUrl,
              files,
            );
          },
          {
            baseUrl: `/${directory.replaceAll("\\", "/")}`,
            files: manifest.chunks.map((chunk) => chunk.file),
          },
        );
        await page.waitForTimeout(500);
        await page.screenshot({
          path: `${process.env.PROFILE_BAKE_SHOT_PREFIX}-after.png`,
        });
        await page.evaluate(() => {
          window.restoreBridgePilot();
          delete window.restoreBridgePilot;
        });
      }
    }
    if (process.env.PROFILE_EXPORT_MAP) {
      if (process.env.PROFILE_EXPORT_FRESH_MAP === "1") {
        const previousUrl = await page.evaluate(
          () => window.benchmarkWorld.getCapturedMap()?.dataUrl,
        );
        await page.evaluate(() => window.benchmarkWorld.requestMapRecapture());
        await page.waitForFunction(
          (url) => window.benchmarkWorld.getCapturedMap()?.dataUrl !== url,
          previousUrl,
          { timeout: 90000 },
        );
      }
      const captured = await page.evaluate(async () => {
        const map = window.benchmarkWorld.getCapturedMap();
        const bytes = new Uint8Array(
          await (await fetch(map.dataUrl)).arrayBuffer(),
        );
        return { bytes: Array.from(bytes), size: map.size, bounds: map.bounds };
      });
      await writeFile(
        process.env.PROFILE_EXPORT_MAP,
        Buffer.from(captured.bytes),
      );
      if (process.env.PROFILE_EXPORT_META) {
        await writeFile(
          process.env.PROFILE_EXPORT_META,
          JSON.stringify(
            { size: captured.size, bounds: captured.bounds },
            null,
            2,
          ),
        );
      }
    }
    const hiddenGroups = (process.env.PROFILE_HIDE_GROUPS ?? "")
      .split(",")
      .filter(Boolean);
    if (hiddenGroups.length) {
      await page.waitForFunction(
        (names) =>
          names.every((name) =>
            window.benchmarkWorld.scene.getObjectByName(name),
          ),
        hiddenGroups,
        { timeout: 30000 },
      );
      await page.evaluate((names) => {
        for (const name of names) {
          const group = window.benchmarkWorld.scene.getObjectByName(name);
          if (!group) throw new Error(`Profile group not found: ${name}`);
          group.visible = false;
        }
      }, hiddenGroups);
    }
    const sampleStartTargetMs = Number(
      process.env.PROFILE_SAMPLE_START_MS ?? 0,
    );
    if (sampleStartTargetMs > 0) {
      await page.waitForFunction(
        (target) => performance.now() >= target,
        sampleStartTargetMs,
        { timeout: Math.max(90000, sampleStartTargetMs + 30000) },
      );
    } else {
      await page.waitForTimeout(Number(process.env.PROFILE_WARMUP_MS ?? 3000));
    }
    if (cpuSession && process.env.PROFILE_CPU_WARM === "1") {
      await cpuSession.send("Profiler.start");
    }
    const sampleStartMs = await page.evaluate(() => performance.now());
    const environment = await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      const gl = canvas.getContext("webgl2");
      const debug = gl?.getExtension("WEBGL_debug_renderer_info");
      return {
        viewport: [innerWidth, innerHeight],
        deviceDpr: devicePixelRatio,
        drawingBuffer: [canvas.width, canvas.height],
        renderer: debug
          ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
          : "unavailable",
        gpuTimerExtension: Boolean(
          gl?.getExtension("EXT_disjoint_timer_query_webgl2"),
        ),
      };
    });
    if (process.env.PROFILE_AUDIT_GROUPS === "1") {
      await page.evaluate(installSceneAudit);
    }
    if (process.env.PROFILE_KOI_SINGLE_PASS === "1") {
      await page.waitForFunction(
        () =>
          Boolean(
            window.benchmarkWorld.scene.getObjectByName("EuropeanSwanLake"),
          ),
        undefined,
        { timeout: 30000 },
      );
      await page.evaluate(() => {
        const lake =
          window.benchmarkWorld.scene.getObjectByName("EuropeanSwanLake");
        lake.traverse((object) => {
          if (!object.isMesh) return;
          for (const material of Array.isArray(object.material)
            ? object.material
            : [object.material]) {
            if (material?.transparent && material.side === 2)
              material.forceSinglePass = true;
          }
        });
      });
    }
    await page.evaluate(() => {
      const sample = {
        frames: [],
        frameEvents: [],
        counters: [],
        positions: [],
        longTasks: [],
        running: true,
      };
      window.benchmarkSamples = sample;
      if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
        const observer = new PerformanceObserver((entries) => {
          for (const entry of entries.getEntries())
            sample.longTasks.push({
              startMs: entry.startTime,
              durationMs: entry.duration,
            });
        });
        observer.observe({ type: "longtask", buffered: false });
        sample.observer = observer;
      }
      let previous = performance.now();
      const tick = () => {
        if (!sample.running) return;
        const time = performance.now();
        sample.frames.push(time - previous);
        sample.frameEvents.push({
          timeMs: time,
          durationMs: time - previous,
        });
        previous = time;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    if (process.env.PROFILE_RECAPTURE === "1") {
      await page.evaluate(() => window.benchmarkWorld.requestMapRecapture());
    }
    const scenario = process.env.PROFILE_SCENARIO ?? "walk";
    const phaseEvents = [];
    const routeWaypoints =
      scenario === "route"
        ? process.env.PROFILE_WAYPOINTS
          ? JSON.parse(process.env.PROFILE_WAYPOINTS)
          : [
              {
                keys: ["w"],
                x: Number(process.env.PROFILE_END_X),
                z: Number(process.env.PROFILE_END_Z),
                radius: 1,
              },
            ]
        : [];
    for (
      let segment = 0;
      segment <
      (scenario === "route"
        ? routeWaypoints.length
        : scenario === "phase"
          ? 4
          : 6);
      segment++
    ) {
      const keys =
        scenario === "idle" || scenario === "phase"
          ? []
          : scenario === "route"
            ? routeWaypoints[segment].keys
            : scenario === "turn"
              ? ["ArrowLeft"]
              : scenario === "zigzag"
                ? ["w", segment % 2 === 0 ? "ArrowLeft" : "ArrowRight"]
                : [segment % 2 === 0 ? "w" : "s"];
      await page.evaluate(() => {
        const {
          stats,
          localPlayerRuntime: p,
          streamingMetrics: s,
        } = window.benchmarkWorld;
        window.benchmarkSamples.counters.push({
          ...stats,
          pendingAssets: s.pendingAssets,
        });
        window.benchmarkSamples.positions.push([p.avatarX, p.avatarZ]);
      });
      for (const key of keys) await page.keyboard.down(key);
      if (scenario === "phase") {
        const clockButton = page.getByRole("button", {
          name: /^(Morning|Noon|Sunset|Night)$/,
        });
        const before = await clockButton.innerText();
        const startMs = await page.evaluate(() => performance.now());
        await clockButton.click();
        const endMs = await page.evaluate(() => performance.now());
        phaseEvents.push({
          before,
          after: await clockButton.innerText(),
          startMs,
          endMs,
        });
        await page.waitForTimeout(3200);
      } else if (scenario === "route") {
        const waypoint = routeWaypoints[segment];
        const endX = Number(waypoint.x);
        const endZ = Number(waypoint.z);
        const radius = Number(waypoint.radius ?? 0.35);
        if (!Number.isFinite(endX) || !Number.isFinite(endZ)) {
          throw new Error(
            "Each route waypoint requires finite x and z coordinates",
          );
        }
        try {
          await page.waitForFunction(
            ({ endX, endZ, radius }) => {
              const p = window.benchmarkWorld.localPlayerRuntime;
              return Math.hypot(p.avatarX - endX, p.avatarZ - endZ) < radius;
            },
            { endX, endZ, radius },
            { timeout: 60000, polling: "raf" },
          );
        } catch (error) {
          const position = await page.evaluate(() => {
            const p = window.benchmarkWorld.localPlayerRuntime;
            return [p.avatarX, p.avatarZ];
          });
          throw new Error(
            `Route did not reach (${endX}, ${endZ}); stopped at ${position}`,
            { cause: error },
          );
        }
      } else {
        await page.waitForTimeout(
          scenario === "turn" || scenario === "idle" ? 3200 : 5000,
        );
      }
      for (const key of keys) await page.keyboard.up(key);
    }
    const postRouteWaitMs = Number(process.env.PROFILE_POST_ROUTE_MS ?? 0);
    if (scenario === "route" && postRouteWaitMs > 0) {
      await page.waitForTimeout(postRouteWaitMs);
    }
    const sample = await page.evaluate(() => {
      const s = window.benchmarkSamples;
      s.running = false;
      s.observer?.disconnect();
      const p = window.benchmarkWorld.localPlayerRuntime;
      s.positions.push([p.avatarX, p.avatarZ]);
      const sceneGroups = {};
      for (const name of [
        "EuropeanRoyalPark",
        "EuropeanSwanLake",
        "RoyalParkGrandGate",
        "RoyalParkMonument",
        "StMapleGrandCathedral",
        "ChurchPrecinctFence",
      ]) {
        const root = window.benchmarkWorld.scene.getObjectByName(name);
        if (!root) continue;
        const counts = { meshes: 0, instancedMeshes: 0, triangles: 0 };
        root.traverse((object) => {
          if (!object.isMesh || !object.visible) return;
          counts.meshes++;
          if (object.isInstancedMesh) counts.instancedMeshes++;
          const triangles = object.geometry.index
            ? object.geometry.index.count / 3
            : (object.geometry.attributes.position?.count ?? 0) / 3;
          counts.triangles +=
            triangles * (object.isInstancedMesh ? object.count : 1);
        });
        sceneGroups[name] = counts;
      }
      return {
        frames: s.frames,
        frameEvents: s.frameEvents,
        counters: s.counters,
        positions: s.positions,
        longTasks: s.longTasks,
        heapBytes: performance.memory?.usedJSHeapSize,
        shaderLinks: window.benchmarkShaderLinks,
        glEvents: window.benchmarkGlEvents,
        sceneGroups,
        mapMeasures: performance
          .getEntriesByType("measure")
          .filter((entry) => entry.name.startsWith("map:"))
          .map((entry) => ({
            name: entry.name,
            startMs: entry.startTime,
            durationMs: entry.duration,
          })),
        renderPasses: window.benchmarkRenderPasses,
        gpu: window.benchmarkGpu,
        drawingBufferEnd: [
          document.querySelector("canvas")?.width,
          document.querySelector("canvas")?.height,
        ],
        assets: performance
          .getEntriesByType("resource")
          .filter((entry) =>
            /\.(glb|hdr|ktx2|png|jpe?g)(\?|$)/i.test(entry.name),
          )
          .map((entry) => ({
            name: entry.name,
            ms: entry.duration,
            transferBytes: entry.transferSize,
          })),
      };
    });
    const extendedSamples = [];
    const extendedMs = Number(process.env.PROFILE_EXTENDED_MS ?? 0);
    if (extendedMs > 0) {
      const extendedStart = Date.now();
      const intervalMs = Number(
        process.env.PROFILE_EXTENDED_INTERVAL_MS ?? 60000,
      );
      while (Date.now() - extendedStart < extendedMs) {
        if (process.env.PROFILE_EXTENDED_MOVE === "1") {
          await page.keyboard.down("w");
          await page.waitForTimeout(2000);
          await page.keyboard.up("w");
          await page.keyboard.down("s");
          await page.waitForTimeout(2000);
          await page.keyboard.up("s");
        }
        extendedSamples.push(
          await page.evaluate(() => {
            const p = window.benchmarkWorld.localPlayerRuntime;
            const gl = window.benchmarkWorld.renderer;
            return {
              timeMs: performance.now(),
              heapBytes: performance.memory?.usedJSHeapSize ?? null,
              geometries: gl.info.memory.geometries,
              textures: gl.info.memory.textures,
              position: [p.avatarX, p.avatarZ],
            };
          }),
        );
        const remaining = extendedMs - (Date.now() - extendedStart);
        if (remaining > 0) {
          await page.waitForTimeout(Math.min(intervalMs, remaining));
        }
      }
    }
    const sceneAudit =
      process.env.PROFILE_AUDIT_GROUPS === "1"
        ? await page.evaluate(finishSceneAudit)
        : null;
    if (cpuSession) {
      const { profile } = await cpuSession.send("Profiler.stop");
      await writeFile(
        process.env.PROFILE_CPU_OUTPUT.replace(
          /\.json$/i,
          `-${results.length + 1}.json`,
        ),
        JSON.stringify(profile),
      );
      await cpuSession.detach();
    }
    const frames = sample.frames.sort((a, b) => a - b);
    const mean = frames.reduce((sum, value) => sum + value, 0) / frames.length;
    results.push({
      quality,
      hiddenGroups,
      worldReadyMs,
      mapReadyMs,
      sampleStartMs,
      environment,
      drawingBufferEnd: sample.drawingBufferEnd,
      browser: browser.version(),
      samples: frames.length,
      frameEvents: sample.frameEvents,
      meanFrameMs: mean,
      fps: 1000 / mean,
      p50: frames[Math.floor((frames.length - 1) * 0.5)],
      p95: frames[Math.floor((frames.length - 1) * 0.95)],
      p99: frames[Math.floor((frames.length - 1) * 0.99)],
      max: frames.at(-1),
      spikesOver50: frames.filter((value) => value > 50).length,
      spikesOver100: frames.filter((value) => value > 100).length,
      longTasks: sample.longTasks,
      heapBytes: sample.heapBytes,
      shaderLinks: sample.shaderLinks,
      glEvents: sample.glEvents,
      mapMeasures: sample.mapMeasures,
      renderPasses: sample.renderPasses,
      gpu: sample.gpu,
      sceneGroups: sample.sceneGroups,
      sceneAudit,
      extendedSamples,
      assets: sample.assets,
      counters: sample.counters,
      positions: sample.positions,
      phaseEvents,
      errors,
    });
    if (process.env.PROFILE_SHOT) {
      await page.screenshot({ path: process.env.PROFILE_SHOT });
    }
    await page.close();
  }
  const output = {
    mode: `${production ? "Vite production preview" : "Vite development"}, ${process.env.PROFILE_HEADLESS === "0" ? "headed" : "headless"} Chrome, ${process.env.PROFILE_INSTRUMENT === "0" ? "minimal" : "instrumented"} profiler, mocked auth and websocket, map wait ${process.env.PROFILE_WAIT_MAP !== "0"}, sample target ${process.env.PROFILE_SAMPLE_START_MS ?? "map+warmup"}ms, ${process.env.PROFILE_SCENARIO ?? "walk"}`,
    os: `${platform()} ${release()}`,
    cpu: cpus()[0]?.model,
    ramBytes: totalmem(),
    fixtureCounts: {
      buildings: buildingResponses.length,
      outdoorNpcs: outdoorNpcResponses.length,
    },
    results,
  };
  const path = process.env.PROFILE_OUTPUT ?? "world-profile.json";
  await writeFile(path, JSON.stringify(output, null, 2));
  console.log(JSON.stringify(output));
} finally {
  await browser.close();
  if (production) {
    await new Promise((resolve) => server.httpServer.close(resolve));
  } else {
    await server.close();
  }
}
