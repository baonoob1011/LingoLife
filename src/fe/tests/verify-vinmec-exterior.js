import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const outDir = path.resolve(process.env.OUT_DIR || "dist/vinmec-verify");
mkdirSync(outDir, { recursive: true });
const isBaseline = process.env.BASELINE === "1";

const server = await createServer({
  server: { port: 4299, strictPort: true },
  plugins: [
    {
      name: "vinmec-verify-hooks",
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

// Vinmec (dental-clinic lot) center: x = 40.32, z = 5.8464, facing -Z (North, side = +1)
// Boulevard spans z in [-3.4, +3.4]
const VX = 40.32;
const VZ = 5.8464;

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
  console.log(`[vinmec] captured ${name}.png`);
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
          usedJSHeapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(
            2,
          ),
          totalJSHeapMB: +(
            performance.memory.totalJSHeapSize / 1048576
          ).toFixed(2),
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
  await page
    .getByText(/W A S D/)
    .first()
    .waitFor();
  await wait(2400);

  // 1. Complete Vinmec front facade (across boulevard looking south)
  await move(VX, 1.85, -4.2, Math.PI, 0.16);
  await wait(1400);
  const dayMetrics = await measureMetrics();
  console.log("[vinmec] DAY METRICS:", JSON.stringify(dayMetrics));
  await shot("01-complete-facade-day");

  if (!isBaseline) {
    // 2. Left perspective (east side looking southwest, showing projecting sign & 30Shine neighbor)
    await move(VX + 7.4, 1.8, -1.0, Math.PI - 0.74, 0.14);
    await shot("02-left-perspective");

    // 3. Right perspective (west side looking southeast, showing Medical Clinic neighbor)
    await move(VX - 7.4, 1.8, -1.0, Math.PI + 0.74, 0.14);
    await shot("03-right-perspective");

    // 4. Official Vinmec logo close-up
    await move(VX, 3.65, 1.4, Math.PI, 0.04);
    await shot("04-official-logo-closeup");

    // 5. Upper floor healthcare architecture close-up
    await move(VX, 4.4, -2.6, Math.PI, 0.24);
    await shot("05-upper-floor-architecture");

    // 6. Left window — Patient Waiting Area preview (east side = local -X = world +X)
    await move(VX + 2.1, 1.55, 3.2, Math.PI - 0.06, -0.05);
    await shot("06-left-window-waiting-area");

    // 7. Right window — Reception Counter & Registration preview (west side = local +X = world -X)
    await move(VX - 2.1, 1.55, 3.2, Math.PI + 0.06, -0.05);
    await shot("07-right-window-reception");

    // 8. Main entrance close-up (showing canopy, doors & lobby Vinmec wall logo inside)
    await move(VX, 1.62, 1.2, Math.PI, 0.04);
    await shot("08-main-entrance");

    // 9. Entrance interaction prompt ([E] Enter Vinmec)
    await move(VX, 1.62, VZ - 0.85, Math.PI, 0);
    await wait(600);
    const promptText = await page.locator("output").innerText();
    console.log("[vinmec] ENTRANCE PROMPT:", JSON.stringify(promptText));
    await shot("09-entrance-prompt");
    await page.keyboard.press("e");
    await wait(1600);
    await move(0, 1.62, -0.95);
    const exitPrompt = await page.locator("output").innerText();
    assert.match(
      exitPrompt,
      /Exit Building/i,
      "Expected [E] Exit Building prompt",
    );
    await page.keyboard.press("e");
    await wait(1000);

    // 10. Switch to Nighttime via header time-of-day button
    const timeBtn = page.locator("header button").first();
    for (let i = 0; i < 6; i++) {
      if ((await timeBtn.innerText()).trim() === "Night") break;
      await timeBtn.click();
      await wait(350);
    }
    await wait(600);

    await move(VX, 1.85, -4.2, Math.PI, 0.16);
    await wait(600);
    const nightMetrics = await measureMetrics();
    console.log("[vinmec] NIGHT METRICS:", JSON.stringify(nightMetrics));
    await shot("10-nighttime-facade");

    await move(VX, 1.62, 1.2, Math.PI, 0.06);
    await shot("11-nighttime-entrance");

    writeFileSync(
      path.join(outDir, "metrics.json"),
      JSON.stringify({ dayMetrics, nightMetrics, promptText, errors }, null, 2),
    );
    assert.equal(errors.length, 0, "Page errors: " + errors.join("; "));
    assert.match(
      promptText,
      /Enter Vinmec/i,
      "Expected [E] Enter Vinmec prompt",
    );
    console.log("[vinmec] VERIFICATION COMPLETE");
  } else {
    writeFileSync(
      path.join(outDir, "baseline-metrics.json"),
      JSON.stringify({ dayMetrics, errors }, null, 2),
    );
    console.log("[vinmec] BASELINE CAPTURE COMPLETE");
  }
} finally {
  await browser.close();
  await server.close();
}
