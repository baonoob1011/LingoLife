import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const phase = process.env.PHASE || "after";
const outDir = path.resolve(
  process.env.OUT_DIR || `dist/longchau-verify/${phase}`,
);
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4274, strictPort: true },
  plugins: [
    {
      name: "longchau-verify-hooks",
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
  await page.getByText(/W A S D/).first().waitFor();
  await wait(2500);

  // Pharmacy is at x = 43.16, z = -5.85, facing +Z toward Maple Street
  await move(43.16, 2.2, 4.2, 0, 0.08);
  await wait(1800);
  const dayMetrics = await measureMetrics();
  console.log(`[${phase}] DAY METRICS:`, JSON.stringify(dayMetrics));

  // 1. Front facade (daytime)
  await shot("01-front-day");

  // 2. Authentic logo close-up (clear sidewalk elevation aimed directly at illuminated logo)
  await move(42.2, 3.74, -2.9, 0, 0.0);
  await shot("02-logo-closeup");

  // 3. Main storefront signage
  await move(43.16, 3.5, 0.4, 0, 0.05);
  await shot("03-main-signage");

  // 4. Left perspective
  await move(37.0, 2.2, 2.5, -0.5, 0.08);
  await shot("04-left-perspective");

  // 5. Right perspective
  await move(49.3, 2.2, 2.5, 0.5, 0.08);
  await shot("05-right-perspective");

  // 6. Upper-floor architecture
  await move(43.16, 4.8, 4.5, 0, 0.14);
  await shot("06-upper-floor");

  // 7. Pharmacy entrance
  await move(43.16, 1.62, -1.7, 0, 0.02);
  await shot("07-entrance");

  // 8. Window displays
  await move(40.5, 1.55, -2.8, -0.1, 0.0);
  await shot("08-window-displays-left");
  await move(45.8, 1.55, -2.8, 0.1, 0.0);
  await shot("08-window-displays-right");

  // 9. Long Chau next to CGV (CGV is at x = 34.28, Pharmacy is at x = 43.16)
  await move(38.7, 2.5, 4.0, 0, 0.09);
  await shot("09-next-to-cgv");

  // 10. Nighttime appearance (Morning -> Noon -> Sunset -> Night = 3 clicks)
  const timeBtn = page.locator("header button").first();
  await timeBtn.click();
  await timeBtn.click();
  await timeBtn.click();
  await wait(500);
  await move(43.16, 2.2, 4.2, 0, 0.08);
  await shot("10-front-night");
  await move(43.16, 1.62, -1.7, 0, 0.02);
  await shot("11-entrance-night");

  // Switch back to Morning
  await timeBtn.click();
  await wait(400);

  // Verify entrance prompt & enter/exit flow
  await move(43.16, 1.62, -5.15, 0, 0);
  await wait(500);
  const promptText = await page.locator("output").innerText();
  console.log(`[${phase}] ENTRANCE PROMPT:`, JSON.stringify(promptText));

  if (phase === "after") {
    assert.match(
      promptText,
      /Enter Long Chau Pharmacy/i,
      "Expected '[E] Enter Long Chau Pharmacy' prompt, got: " + promptText,
    );
    await page.keyboard.press("e");
    await wait(1800);
    await shot("12-interior-unchanged");
    // Exit back to street (pharmacy room exit is near [0, -0.95])
    await move(0, 1.62, -0.95, Math.PI, 0);
    await wait(500);
    const exitPrompt = await page.locator("output").innerText();
    console.log(`[${phase}] EXIT PROMPT:`, JSON.stringify(exitPrompt));
    assert.match(exitPrompt, /Exit Building/i, "Expected Exit Building prompt");
    await page.keyboard.press("e");
    await wait(1200);
  }

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ phase, dayMetrics, promptText }, null, 2),
  );

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log(`[${phase}] LONG CHAU VERIFICATION COMPLETE`);
} finally {
  await browser.close();
  await server.close();
}
