import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const outDir = path.resolve(process.env.OUT_DIR || "dist/mixue-verify");
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4298, strictPort: true },
  plugins: [
    {
      name: "mixue-verify-hooks",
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

// MIXUE (ice-cream-shop) center: x = 13.32, z = -38.1764, facing +Z (side = -1)
const MX = 13.32;
const MZ = -38.1764;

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
  console.log(`[mixue] captured ${name}.png`);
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

  // 1. MIXUE front facade (daytime)
  await move(MX, 1.62, -29.2, 0, 0.14);
  await wait(1600);
  const dayMetrics = await measureMetrics();
  console.log("[mixue] DAY METRICS:", JSON.stringify(dayMetrics));
  await shot("01-front-facade-day");

  // 2. Left perspective (showing Pizza 4P's neighbor boundary)
  await move(MX - 6.8, 1.62, -30.5, -0.62, 0.10);
  await shot("02-left-perspective");

  // 3. Right perspective (corner avenue + side MIXUE sign)
  await move(MX + 7.5, 1.62, -31.2, 0.72, 0.10);
  await shot("03-right-perspective");

  // 4. Official MIXUE logo + Snow King close-up
  await move(MX, 1.62, -32.6, 0, 0.44);
  await shot("04-logo-closeup");

  // 5. Snow King mascot standee + entrance close-up
  await move(MX - 1.5, 1.62, -34.2, -0.10, -0.06);
  await shot("05-snowking-mascot");

  // 6. Ice cream & beverage window display close-up
  await move(MX + 2.2, 1.62, -35.8, 0.15, -0.06);
  await shot("06-window-display");

  // 7. Entrance interaction prompt check ([E] Enter MIXUE)
  await move(MX, 1.62, MZ + 0.85, 0, 0);
  await wait(600);
  const promptText = await page.locator("output").innerText();
  console.log("[mixue] ENTRANCE PROMPT:", JSON.stringify(promptText));
  await shot("07-entrance-prompt");

  // 8. Nighttime appearance
  const timeBtn = page.locator("header button").first();
  for (let i = 0; i < 6; i++) {
    if ((await timeBtn.innerText()).trim() === "Night") break;
    await timeBtn.click();
    await wait(350);
  }
  await wait(500);
  await move(MX, 1.62, -29.2, 0, 0.14);
  await wait(600);
  const nightMetrics = await measureMetrics();
  console.log("[mixue] NIGHT METRICS:", JSON.stringify(nightMetrics));
  await shot("08-front-facade-night");

  await move(MX - 1.5, 1.62, -34.0, -0.10, 0.04);
  await shot("09-entrance-night");

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ dayMetrics, nightMetrics, promptText, errors }, null, 2),
  );
  assert.equal(errors.length, 0, "Page errors: " + errors.join("; "));
  assert.match(promptText, /Enter MIXUE/i, "Expected [E] Enter MIXUE prompt");
  console.log("[mixue] VERIFICATION COMPLETE");
} finally {
  await browser.close();
  await server.close();
}
