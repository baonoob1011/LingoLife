import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const phase = process.env.PHASE || "after";
const outDir = path.resolve(process.env.OUT_DIR || `dist/pnj-verify/${phase}`);
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4299, strictPort: true, watch: null },
  plugins: [
    {
      name: "pnj-verify-hooks",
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
  await wait(650);
}

async function shot(name) {
  await wait(300);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  console.log(`[pnj:${phase}] captured ${name}.png`);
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
  await wait(3200);

  // medical-clinic (PNJ) is at x = 33.04, z = 5.8464, side = 1, facing -Z toward Maple Street
  const cx = 33.04;

  // 1. Complete PNJ storefront (Daytime) + Metrics
  await move(cx, 2.2, -3.5, Math.PI, 0.05);
  await wait(1600);
  const dayMetrics = await measureMetrics();
  console.log(`[pnj:${phase}] DAY METRICS:`, JSON.stringify(dayMetrics));
  await shot("01-front-day");

  // 2. Official PNJ logo close-up
  await move(cx, 4.1, 1.9, Math.PI, 0.02);
  await shot("02-logo-closeup");

  // 3. Left perspective (looking from +X toward building)
  await move(cx + 5.8, 2.1, -1.8, Math.PI + 0.54, 0.05);
  await shot("03-left-perspective");

  // 4. Right perspective (looking from -X toward building)
  await move(cx - 5.8, 2.1, -1.8, Math.PI - 0.54, 0.05);
  await shot("04-right-perspective");

  // 5. Left window — Gold Jewelry Collection close-up (world +X = viewer left)
  await move(cx + 2.25, 1.5, 3.05, Math.PI + 0.06, -0.05);
  await shot("05-window-gold");

  // 6. Right window — Diamond & Wedding Collection close-up (world -X = viewer right)
  await move(cx - 2.25, 1.5, 3.05, Math.PI - 0.06, -0.05);
  await shot("06-window-diamond-wedding");

  // 7. Main entrance & showroom background
  await move(cx, 1.62, 1.85, Math.PI, 0.02);
  await shot("07-main-entrance");

  // 8. Nighttime appearance (Morning -> Noon -> Sunset -> Night = 3 clicks)
  const timeBtn = page.locator("header button").first();
  await timeBtn.click();
  await timeBtn.click();
  await timeBtn.click();
  await wait(450);
  await move(cx, 2.2, -3.5, Math.PI, 0.05);
  await shot("08-front-night");
  await move(cx, 1.62, 1.85, Math.PI, 0.02);
  await shot("09-entrance-night");

  // Switch back to Morning
  await timeBtn.click();
  await wait(400);

  // Verify entrance prompt & enter/exit flow
  await move(cx, 1.62, 5.15, Math.PI, 0);
  await wait(500);
  const promptText = await page.locator("output").innerText();
  console.log(`[pnj:${phase}] ENTRANCE PROMPT:`, JSON.stringify(promptText));

  if (phase === "after") {
    assert.match(
      promptText,
      /Enter PNJ/i,
      "Expected '[E] Enter PNJ' prompt, got: " + promptText,
    );
    await page.keyboard.press("e");
    await wait(1600);
    await shot("10-interior-unchanged");
    // Exit back to street
    await move(0, 1.62, -0.95, Math.PI, 0);
    await wait(500);
    const exitPrompt = await page.locator("output").innerText();
    console.log(`[pnj:${phase}] EXIT PROMPT:`, JSON.stringify(exitPrompt));
    assert.match(exitPrompt, /Exit Building/i, "Expected Exit Building prompt");
    await page.keyboard.press("e");
    await wait(1000);
  }

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ phase, dayMetrics, promptText }, null, 2),
  );

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log(`[pnj:${phase}] VERIFICATION COMPLETE`);
} finally {
  await browser.close();
  await server.close();
}
