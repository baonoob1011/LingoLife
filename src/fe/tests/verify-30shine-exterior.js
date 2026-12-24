import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const phase = process.env.PHASE || "after";
const outDir = path.resolve(
  process.env.OUT_DIR ||
    `C:/Users/ACER/.gemini/antigravity/brain/cc05d846-7c12-461a-bd76-f70715d23429/scratch/30shine-verify/${phase}`,
);
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4298, strictPort: true },
  plugins: [
    {
      name: "30shine-verify-hooks",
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
  console.log(`[30shine:${phase}] captured ${name}.png`);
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
  await wait(3200);

  // barber-shop is at x = 47.6, z = 5.8464, side = 1, facing -Z toward Maple Street
  // 1. Front facade (Daytime) + Metrics
  await move(47.6, 2.3, -4.1, Math.PI, 0.08);
  await wait(1600);
  const dayMetrics = await measureMetrics();
  console.log(`[30shine:${phase}] DAY METRICS:`, JSON.stringify(dayMetrics));
  await shot("01-front-day");

  // 2. Official logo close-up
  await move(47.6, 3.7, 2.2, Math.PI, 0.02);
  await shot("02-logo-closeup");

  // 3. Left perspective
  await move(41.8, 2.2, -2.2, Math.PI - 0.52, 0.08);
  await shot("03-left-perspective");

  // 4. Right perspective
  await move(53.4, 2.2, -2.2, Math.PI + 0.52, 0.08);
  await shot("04-right-perspective");

  // 5. Main entrance close-up
  await move(47.6, 1.62, 1.6, Math.PI, 0.02);
  await shot("05-entrance");

  // 6. Salon window display close-ups (left & right bays)
  await move(49.5, 1.55, 2.9, Math.PI + 0.12, -0.02);
  await shot("06-window-display-left");
  await move(45.7, 1.55, 2.9, Math.PI - 0.12, -0.02);
  await shot("06-window-display-right");

  // 7. Nighttime appearance (Morning -> Noon -> Sunset -> Night = 3 clicks)
  const timeBtn = page.locator("header button").first();
  await timeBtn.click();
  await timeBtn.click();
  await timeBtn.click();
  await wait(450);
  await move(47.6, 2.3, -4.1, Math.PI, 0.08);
  await shot("07-front-night");
  await move(47.6, 1.62, 1.6, Math.PI, 0.02);
  await shot("08-entrance-night");

  // Switch back to Morning
  await timeBtn.click();
  await wait(400);

  // Verify entrance prompt & enter/exit flow
  await move(47.6, 1.62, 5.15, Math.PI, 0);
  await wait(500);
  const promptText = await page.locator("output").innerText();
  console.log(`[30shine:${phase}] ENTRANCE PROMPT:`, JSON.stringify(promptText));

  if (phase === "after") {
    assert.match(
      promptText,
      /Enter 30Shine/i,
      "Expected '[E] Enter 30Shine' prompt, got: " + promptText,
    );
    await page.keyboard.press("e");
    await wait(1600);
    await shot("09-interior-unchanged");
    // Exit back to street
    await move(0, 1.62, -0.95, Math.PI, 0);
    await wait(500);
    const exitPrompt = await page.locator("output").innerText();
    console.log(`[30shine:${phase}] EXIT PROMPT:`, JSON.stringify(exitPrompt));
    assert.match(exitPrompt, /Exit Building/i, "Expected Exit Building prompt");
    await page.keyboard.press("e");
    await wait(1000);
  }

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ phase, dayMetrics, promptText }, null, 2),
  );

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log(`[30shine:${phase}] VERIFICATION COMPLETE`);
} finally {
  await browser.close();
  await server.close();
}
