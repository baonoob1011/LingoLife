import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const outDir = path.resolve(process.env.OUT_DIR || "dist/hilton-verify");
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4296, strictPort: true },
  plugins: [
    {
      name: "hilton-verify-hooks",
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

// Hilton Hotel center: x = 54.88, z = -38.1764, facing +Z (side = -1)
// Boulevard spans z in [-35.73, -28.93]; Avenue 1:-1 spans x in [68.0, 71.4]; Avenue 0:-1 spans x in [20.4, 27.2]
const HX = 54.88;
const HZ = -38.1764;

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
  console.log(`[hilton] captured ${name}.png`);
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
  await page.getByText(/W A S D/).first().waitFor();
  await wait(2400);

  // 1. Complete 8-story Hilton Hotel exterior (from wide intersection on right-front, pitched up)
  await move(69.2, 1.62, -22.0, 0.72, 0.42);
  await wait(1600);
  const dayMetrics = await measureMetrics();
  console.log("[hilton] DAY METRICS:", JSON.stringify(dayMetrics));
  await shot("01-complete-exterior-day");

  // 2. Front facade street level (boulevard looking straight at Hilton, pitched slightly up)
  await move(HX, 1.62, -29.2, 0, 0.22);
  await shot("02-front-facade");

  // 3. Left perspective (showing Gift Shop boundary & Hilton tower)
  await move(42.5, 1.62, -29.2, -0.82, 0.36);
  await shot("03-left-perspective");

  // 4. Right perspective (showing Union Bank boundary & Hilton tower)
  await move(67.2, 1.62, -29.2, 0.82, 0.36);
  await shot("04-right-perspective");

  // 5. Rooftop Hilton illuminated logo close-up (pitched up from across boulevard)
  await move(HX, 1.62, -29.2, 0, 0.96);
  await shot("05-rooftop-hilton-logo");

  // 6. Main entrance + canopy + clear sidewalk corridor
  await move(HX - 1.6, 1.62, -31.8, -0.22, 0.08);
  await shot("06-main-entrance-dropoff");

  // 6b. Sidewalk corridor from MB Bank looking west past Hilton Hotel
  await move(61.0, 1.62, -36.8, Math.PI / 2, 0.04);
  await shot("06b-sidewalk-corridor");

  // 7. Lobby window preview close-up
  await move(HX + 1.4, 1.62, -35.6, 0.36, 0.0);
  await shot("07-lobby-window-preview");

  // 8. Entrance interaction prompt check ([E] Enter Hilton Hotel)
  await move(HX, 1.62, HZ + 0.85, 0, 0);
  await wait(600);
  const promptText = await page.locator("output").innerText();
  console.log("[hilton] ENTRANCE PROMPT:", JSON.stringify(promptText));
  await shot("08-entrance-prompt");

  // 9. Switch to Nighttime via header time-of-day button
  const timeBtn = page.locator("header button").first();
  for (let i = 0; i < 6; i++) {
    if ((await timeBtn.innerText()).trim() === "Night") break;
    await timeBtn.click();
    await wait(350);
  }
  await wait(500);
  await move(69.2, 1.62, -22.0, 0.72, 0.42);
  await wait(600);
  const nightMetrics = await measureMetrics();
  console.log("[hilton] NIGHT METRICS:", JSON.stringify(nightMetrics));
  await shot("09-nighttime-tower");

  await move(HX - 1.4, 1.62, -31.8, -0.18, 0.08);
  await shot("10-nighttime-entrance");

  // 11. Distance skyline view from Avenue 0:-1
  await move(23.8, 1.62, -31.8, -1.36, 0.25);
  await shot("11-distance-skyline");

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ dayMetrics, nightMetrics, promptText, errors }, null, 2),
  );
  assert.equal(errors.length, 0, "Page errors: " + errors.join("; "));
  assert.match(promptText, /Enter Hilton Hotel/i, "Expected [E] Enter Hilton Hotel prompt");
  console.log("[hilton] VERIFICATION COMPLETE");
} finally {
  await browser.close();
  await server.close();
}
