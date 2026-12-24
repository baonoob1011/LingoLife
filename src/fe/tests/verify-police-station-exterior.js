import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const outDir = path.resolve(process.env.OUT_DIR || "dist/police-verify");
mkdirSync(outDir, { recursive: true });
const isBaseline = process.env.BASELINE === "1";

const server = await createServer({
  server: { port: 4297, strictPort: true },
  plugins: [
    {
      name: "police-verify-hooks",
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

// Police Station center: x = 52.04, z = -26.4836, facing -Z (North, side = +1)
// Boulevard spans z in [-35.73, -28.93]
const PX = 52.04;
const PZ = -26.4836;

async function move(x, y, z, yaw = Math.PI, pitch = 0) {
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
  console.log(`[police] captured ${name}.png`);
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
    const mem = performance.memory
      ? {
          usedJSHeapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(2),
          totalJSHeapMB: +(performance.memory.totalJSHeapSize / 1048576).toFixed(2),
        }
      : null;
    return {
      fps: +(frames / (elapsed / 1000)).toFixed(2),
      frameTimeMs: +(elapsed / frames).toFixed(2),
      drawCalls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      textures: gl.info.memory.textures,
      geometries: gl.info.memory.geometries,
      memory: mem,
    };
  });
}

try {
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByText(/W A S D/).first().waitFor();
  await wait(2400);

  // 1. Complete police station facade (across boulevard looking south)
  await move(PX, 1.85, -36.8, Math.PI, 0.16);
  await wait(1400);
  const dayMetrics = await measureMetrics();
  console.log("[police] DAY METRICS:", JSON.stringify(dayMetrics));
  await shot("01-complete-facade-day");

  if (!isBaseline) {
    // 2. Front perspective (street level)
    await move(PX, 1.65, -33.2, Math.PI, 0.12);
    await shot("02-front-perspective");

    // 3. Left perspective (east side looking southwest)
    await move(PX + 8.6, 1.8, -33.8, Math.PI - 0.78, 0.12);
    await shot("03-left-perspective");

    // 4. Right perspective (west side looking southeast)
    await move(PX - 8.6, 1.8, -33.8, Math.PI + 0.78, 0.12);
    await shot("04-right-perspective");

    // 5. Main entrance close-up
    await move(PX, 1.62, -30.6, Math.PI, 0.04);
    await shot("05-main-entrance");

    // 6. National emblem & signage close-up
    await move(PX, 3.65, -30.5, Math.PI, 0.05);
    await shot("06-emblem-signage-closeup");

    // 7. Vietnamese national flag close-up
    await move(PX + 2.6, 4.2, -31.8, Math.PI - 0.12, 0.24);
    await shot("07-vietnam-flag");

    // 8. Window display preview close-up
    await move(PX - 2.2, 1.62, -28.6, Math.PI + 0.18, -0.02);
    await shot("08-window-display");

    // 9. Entrance interaction prompt ([E] Enter Police Station)
    await move(PX, 1.62, PZ - 0.85, Math.PI, 0);
    await wait(600);
    const promptText = await page.locator("output").innerText();
    console.log("[police] ENTRANCE PROMPT:", JSON.stringify(promptText));
    await shot("09-entrance-prompt");

    // 10. Switch to Nighttime via header time-of-day button
    const timeBtn = page.locator("header button").first();
    for (let i = 0; i < 6; i++) {
      if ((await timeBtn.innerText()).trim() === "Night") break;
      await timeBtn.click();
      await wait(350);
    }
    await wait(600);

    await move(PX, 1.85, -36.8, Math.PI, 0.16);
    await wait(600);
    const nightMetrics = await measureMetrics();
    console.log("[police] NIGHT METRICS:", JSON.stringify(nightMetrics));
    await shot("10-nighttime-facade");

    await move(PX, 1.62, -30.8, Math.PI, 0.06);
    await shot("11-nighttime-entrance");

    writeFileSync(
      path.join(outDir, "metrics.json"),
      JSON.stringify({ dayMetrics, nightMetrics, promptText, errors }, null, 2),
    );
    assert.equal(errors.length, 0, "Page errors: " + errors.join("; "));
    assert.match(
      promptText,
      /Enter Police Station/i,
      "Expected [E] Enter Police Station prompt",
    );
    console.log("[police] VERIFICATION COMPLETE");
  } else {
    writeFileSync(
      path.join(outDir, "baseline-metrics.json"),
      JSON.stringify({ dayMetrics, errors }, null, 2),
    );
    console.log("[police] BASELINE CAPTURE COMPLETE");
  }
} finally {
  await browser.close();
  await server.close();
}
