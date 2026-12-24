import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const phase = process.env.PHASE || "after";
const outDir = path.resolve(process.env.OUT_DIR || `cinema-review/v2/${phase}`);
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { watch: null, hmr: false },
  plugins: [
    {
      name: "cgv-verify-hooks",
      enforce: "pre",
      transform(code, id) {
        if (id.endsWith("/engine/Portals.tsx")) {
          return code.replace(
            "const camera = useThree((s) => s.camera);",
            "const camera = useThree((s) => s.camera); const __gl = useThree((s) => s.gl); window.__testCamera = camera; window.__testGl = __gl;",
          );
        }
        return undefined;
      },
    },
  ],
});

await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(60000);

const errors = [];
const metrics = {};
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

const wait = (ms) => page.waitForTimeout(ms);

async function move(x, y, z, yaw = 0, pitch = 0) {
  await page.evaluate(
    ([px, py, pz, ry, rx]) => {
      const c = window.__testCamera;
      c.rotation.order = "YXZ";
      c.position.set(px, py, pz);
      c.rotation.set(rx, ry, 0);
    },
    [x, y, z, yaw, pitch],
  );
  await wait(700);
}

async function shot(name) {
  await wait(350);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  console.log(`[${phase}] captured ${name}.png`);
}

async function measureMetrics() {
  return page.evaluate(async () => {
    const gl = window.__testGl;
    let frames = 0;
    const t0 = performance.now();
    await new Promise((resolve) => {
      function tick() {
        frames++;
        if (performance.now() - t0 >= 1200) resolve();
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    const elapsed = performance.now() - t0;
    return {
      fps: +(frames / (elapsed / 1000)).toFixed(2),
      frameTimeMs: +(elapsed / frames).toFixed(2),
      drawCalls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      textures: gl.info.memory.textures,
      geometries: gl.info.memory.geometries,
    };
  });
}

try {
  await page.goto(server.resolvedUrls.local[0]);
  await page
    .getByText(/W A S D/)
    .first()
    .waitFor();
  await page.waitForFunction(
    () => window.__testCamera && window.__testGl.info.render.calls > 0,
  );
  await wait(6500);

  await move(34.28, 1.62, -5.18);
  await wait(2200);
  await move(34.28, 1.62, -5.18);
  await shot("portal");
  console.log(await page.locator("output").allTextContents());
  await page
    .locator("output")
    .filter({ hasText: /Enter Cinema|Enter CGV/i })
    .waitFor({ timeout: 15000 });
  await page.keyboard.press("e");
  await wait(3500);
  metrics.lobby = await measureMetrics();
  await shot("lobby");
  for (const [x, z, r, name] of [
    [-5, 4, 0, "tickets"],
    [5, 4, 0, "concession"],
    [5, 3, Math.PI, "lounge"],
    [0, -2, 0, "hall"],
    [0, -7.6, 0, "entrance"],
  ]) {
    await move(x, 1.62, z, r);
    await shot(name);
  }
  await page.keyboard.press("e");
  await wait(3000);
  await shot("auditorium");
  metrics.room = await measureMetrics();
  await move(-1.25, 2.25, 0.87);
  await page.keyboard.press("e");
  await wait(1700);
  await page
    .locator("output")
    .filter({ hasText: /Stand up/i })
    .waitFor({ timeout: 8000 });
  await shot("seat");
  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify(metrics, null, 2),
  );
  console.log(errors);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
