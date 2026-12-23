import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const phase = process.env.PHASE || "after";
const outDir = path.resolve(
  process.env.OUT_DIR || `dist/cgv-verify/${phase}`,
);
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4262, strictPort: true },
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

  // Move in front of cinema (x = 34.28, z = -5.85, facing +Z)
  await move(34.28, 2.2, 4.2, 0, 0.08);
  await wait(1800);
  const dayMetrics = await measureMetrics();
  console.log(`[${phase}] DAY METRICS:`, JSON.stringify(dayMetrics));

  // 1. Front facade (daytime)
  await shot("01-front-day");

  // 2. Authentic CGV logo close-up
  await move(34.28, 4.3, -1.2, 0, 0.05);
  await shot("02-logo-closeup");

  // 3. Left perspective
  await move(27.8, 2.2, 2.6, -0.52, 0.08);
  await shot("03-left-perspective");

  // 4. Right perspective
  await move(40.8, 2.2, 2.6, 0.52, 0.08);
  await shot("04-right-perspective");

  // 5. Upper-floor architecture
  await move(34.28, 4.6, 4.6, 0, 0.14);
  await shot("05-upper-floor");

  // 6. Cinema entrance close-up
  await move(34.28, 1.62, -1.8, 0, 0.02);
  await shot("06-entrance");

  // 7. Movie poster displays
  await move(31.2, 1.65, -2.5, -0.1, 0.0);
  await shot("07-posters-left");
  await move(37.4, 1.65, -2.5, 0.1, 0.0);
  await shot("07-posters-right");

  // 8. CGV next to neighboring pharmacy (x=43.16)
  await move(38.8, 2.3, 6.2, 0, 0.07);
  await shot("08-next-to-pharmacy");

  // 9. Nighttime appearance (cycle header time button until it displays "Night")
  const timeBtn = page.locator("header button").first();
  for (let i = 0; i < 6; i++) {
    const label = (await timeBtn.innerText()).trim();
    if (label === "Night") break;
    await timeBtn.click();
    await wait(350);
  }
  await wait(500);
  await move(34.28, 2.2, 4.2, 0, 0.08);
  await shot("09-front-night");
  await move(34.28, 1.62, -1.8, 0, 0.02);
  await shot("10-entrance-night");

  // Switch back to Morning
  for (let i = 0; i < 6; i++) {
    const label = (await timeBtn.innerText()).trim();
    if (label === "Morning") break;
    await timeBtn.click();
    await wait(300);
  }
  await wait(400);

  // Verify entrance prompt & enter/exit flow (only in after phase or always)
  await move(34.28, 1.62, -5.18, 0, 0);
  await wait(500);
  const promptText = await page.locator("output").innerText();
  console.log(`[${phase}] ENTRANCE PROMPT:`, JSON.stringify(promptText));

  if (phase === "after") {
    assert.match(promptText, /CGV Cinemas/i, "Expected CGV Cinemas entrance prompt");
    await page.keyboard.press("e");
    await wait(1800);
    await shot("11-interior-lobby-unchanged");
    // Exit back to street
    await move(0, 1.62, 7.6, Math.PI, 0);
    await wait(500);
    const exitPrompt = await page.locator("output").innerText();
    console.log(`[${phase}] EXIT PROMPT:`, JSON.stringify(exitPrompt));
    await page.keyboard.press("e");
    await wait(1200);
  }

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ phase, dayMetrics, promptText }, null, 2),
  );

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log(`[${phase}] VERIFICATION COMPLETE`);
} finally {
  await browser.close();
  await server.close();
}
