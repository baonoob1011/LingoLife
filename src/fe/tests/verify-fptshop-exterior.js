import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const outDir = path.resolve(process.env.OUT_DIR || "dist/fptshop-verify");
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4297, strictPort: true },
  plugins: [
    {
      name: "fptshop-verify-hooks",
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
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

const wait = (ms) => page.waitForTimeout(ms);

// FPT Shop (building id: "gift-shop") center: x = 47.60, z = -38.1764, facing +Z (side = -1)
// Neighbors: The Gioi Di Dong at x = 40.32 (left / West), Hilton Hotel at x = 54.88 (right / East)
const FX = 47.6;
const FZ = -38.1764;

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
  await wait(300);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  console.log(`[fptshop] captured ${name}.png`);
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
  await wait(2400);

  // 1. Front facade (daytime)
  await move(FX, 1.62, -29.8, 0, 0.2);
  await wait(1400);
  const dayMetrics = await measureMetrics();
  console.log("[fptshop] DAY METRICS:", JSON.stringify(dayMetrics));
  await shot("01-front-facade-day");

  // 2. FPT Shop between The Gioi Di Dong (left) and Hilton Hotel (right)
  await move(FX, 1.8, -29.2, 0, 0.16);
  await shot("02-between-tgdd-and-hilton");

  // 3. Left perspective (blade sign + TGDD boundary)
  await move(38.2, 1.62, -31.2, -0.78, 0.18);
  await shot("03-left-perspective");

  // 4. Right perspective (Hilton boundary + right showcase)
  await move(56.8, 1.62, -31.2, 0.78, 0.18);
  await shot("04-right-perspective");

  // 5. FPT Shop official logo close-up
  await move(FX, 3.8, -33.6, 0, 0.18);
  await shot("05-logo-closeup");

  // 6. Left window — Smartphone display close-up
  await move(FX - 2.15, 1.52, -36.55, 0.04, -0.14);
  await shot("06-smartphone-window");

  // 7. Right window — Laptop, tablet, smartwatch & headphones display close-up
  await move(FX + 2.15, 1.52, -36.55, -0.04, -0.14);
  await shot("07-laptop-window");

  // 8. Entrance perspective + verify [E] Enter FPT Shop prompt
  await move(FX, 1.62, FZ + 0.85, 0, 0.02);
  await wait(600);
  const promptText = await page.locator("output").innerText();
  console.log("[fptshop] ENTRANCE PROMPT:", JSON.stringify(promptText));
  assert.match(promptText, /Enter FPT Shop/i);
  await shot("08-entrance-perspective");
  await page.keyboard.press("e");
  await wait(1600);
  await move(0, 1.62, -0.95);
  const exitPrompt = await page.locator("output").innerText();
  assert.match(exitPrompt, /Exit Building/i);
  await page.keyboard.press("e");
  await wait(1000);

  // 9. Switch to Nighttime
  const timeBtn = page.locator("header button").first();
  for (let i = 0; i < 6; i++) {
    if ((await timeBtn.innerText()).trim() === "Night") break;
    await timeBtn.click();
    await wait(350);
  }
  await wait(500);
  await move(FX, 1.62, -29.8, 0, 0.2);
  await wait(600);
  const nightMetrics = await measureMetrics();
  console.log("[fptshop] NIGHT METRICS:", JSON.stringify(nightMetrics));
  await shot("09-front-facade-night");

  // 10. Nighttime between neighbors
  await move(FX, 1.8, -29.2, 0, 0.16);
  await shot("10-night-between-neighbors");

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ dayMetrics, nightMetrics, promptText, errors }, null, 2),
  );
  assert.equal(
    errors.length,
    0,
    "Unexpected page errors: " + errors.join("; "),
  );
  console.log("[fptshop] ALL VERIFICATION CHECKS PASSED");
} finally {
  await browser.close();
  await server.close();
}
