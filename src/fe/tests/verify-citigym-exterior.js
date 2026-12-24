import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const phase = process.env.PHASE || "after";
const outDir = path.resolve(
  process.env.OUT_DIR || `dist/citigym-verify/${phase}`,
);
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4268, strictPort: true },
  plugins: [
    {
      name: "citigym-verify-hooks",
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
  await wait(300);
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
  await wait(2400);

  // Move in front of GYM / CITIGYM (x = 52.04, z = -5.8464, facing +Z)
  await move(52.04, 2.0, 3.8, 0, 0.05);
  await wait(1600);
  const metrics = await measureMetrics();
  console.log(`[${phase}] DAY METRICS:`, JSON.stringify(metrics));

  // 1. Front facade (daytime)
  await shot("01-front-day");

  // 2. Official CITIGYM logo close-up
  await move(52.04, 4.1, -0.6, 0, 0.05);
  await shot("02-logo-closeup");

  // 3. Left perspective
  await move(45.8, 2.0, 2.2, -0.52, 0.04);
  await shot("03-left-perspective");

  // 4. Right perspective
  await move(58.3, 2.0, 2.2, 0.52, 0.04);
  await shot("04-right-perspective");

  // 5. Entrance & window equipment close-up
  await move(52.04, 1.62, -1.5, 0, 0.0);
  await shot("05-entrance-window");

  // 6. CITIGYM and neighboring buildings (FPT Long Chau on left, Bus Stop on right)
  await move(51.8, 2.4, 7.6, 0, 0.04);
  await shot("06-neighbors");

  // 7. Nighttime appearance
  const timeBtn = page.locator("header button").first();
  for (let i = 0; i < 6; i++) {
    if ((await timeBtn.innerText()).trim() === "Night") break;
    await timeBtn.click();
    await wait(350);
  }
  await wait(500);
  await move(52.04, 2.0, 3.8, 0, 0.05);
  await shot("07-front-night");
  await move(52.04, 1.62, -1.5, 0, 0.0);
  await shot("08-entrance-night");

  // Switch back to Morning
  for (let i = 0; i < 6; i++) {
    if ((await timeBtn.innerText()).trim() === "Morning") break;
    await timeBtn.click();
    await wait(300);
  }
  await wait(400);

  // Verify entrance prompt & enter/exit flow
  await move(52.04, 1.62, -5.18, 0, 0);
  await wait(500);
  const promptText = await page.locator("output").innerText();
  console.log(`[${phase}] ENTRANCE PROMPT:`, JSON.stringify(promptText));

  if (phase === "after") {
    assert.match(promptText, /CITIGYM/i, "Expected CITIGYM entrance prompt");
    await page.keyboard.press("e");
    await wait(1600);
    await shot("09-interior-unchanged");
    await move(0, 1.62, -0.6, Math.PI, 0);
    await wait(500);
    const exitPrompt = await page.locator("output").innerText();
    console.log(`[${phase}] EXIT PROMPT:`, JSON.stringify(exitPrompt));
    await page.keyboard.press("e");
    await wait(900);
  }

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ phase, metrics, promptText }, null, 2),
  );

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log(`[${phase}] CITIGYM VERIFICATION COMPLETE`);
} finally {
  await browser.close();
  await server.close();
}
