import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const phase = process.env.PHASE || "after";
const outDir = path.resolve(
  process.env.OUT_DIR || `dist/honda-verify/${phase}`,
);
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4302, strictPort: true },
  plugins: [
    {
      name: "honda-verify-hooks",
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
  console.log(`[honda:${phase}] captured ${name}.png`);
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
      heapMiB: performance.memory?.usedJSHeapSize / 1048576,
    };
  });
}

try {
  const exterior = "**/assets/3d/previews/auto-repair-exterior.glb";
  if (phase === "before") {
    const body = execFileSync("git", [
      "show",
      "HEAD:src/fe/public/assets/3d/previews/auto-repair-exterior.glb",
    ]);
    await page.route(exterior, (route) =>
      route.fulfill({ body, contentType: "model/gltf-binary" }),
    );
  }
  const loaded = page.waitForResponse(exterior);
  await page.goto(server.resolvedUrls.local[0]);
  await page
    .getByText(/W A S D/)
    .first()
    .waitFor();
  await wait(3200);

  // auto-repair (Honda HEAD) is at x = 54.88, z = 5.8464, side = 1, facing -Z toward Maple Street
  // 1. Complete facade (Daytime) + Metrics
  await move(54.88, 2.2, -3.9, Math.PI, 0.06);
  await page.keyboard.down("w");
  await wait(180);
  await page.keyboard.up("w");
  assert.ok((await loaded).ok());
  await move(54.88, 2.2, -3.9, Math.PI, 0.06);
  await wait(1400);
  const dayMetrics = await measureMetrics();
  console.log(`[honda:${phase}] DAY METRICS:`, JSON.stringify(dayMetrics));
  await shot("01-front-day");

  // 2. Official Honda Wing & HEAD logo close-up
  await move(54.88, 1.62, 2.0, Math.PI, 0.58);
  await shot("02-logo-closeup");

  // 3. Left perspective (looking from west toward Honda HEAD)
  await move(49.2, 2.0, -1.6, Math.PI - 0.52, 0.06);
  await shot("03-left-perspective");

  // 4. Right perspective (looking from east toward Honda HEAD)
  await move(60.5, 2.0, -1.6, Math.PI + 0.52, 0.06);
  await shot("04-right-perspective");

  // 5. Main entrance & outdoor display motorcycles
  await move(54.88, 1.55, 1.5, Math.PI, 0.0);
  await shot("05-entrance");

  // 6. Outdoor motorcycle close-up (left & right platforms)
  await move(56.6, 1.15, 3.1, Math.PI + 0.16, -0.08);
  await shot("06-motorcycle-left");
  await move(53.1, 1.15, 3.1, Math.PI - 0.16, -0.08);
  await shot("06-motorcycle-right");

  // 7. Nighttime appearance (Morning -> Noon -> Sunset -> Night = 3 clicks)
  const timeBtn = page.locator("header button").first();
  await timeBtn.click();
  await timeBtn.click();
  await timeBtn.click();
  await wait(450);
  await move(54.88, 2.2, -3.9, Math.PI, 0.06);
  await shot("07-front-night");
  await move(54.88, 1.55, 1.5, Math.PI, 0.0);
  await shot("08-entrance-night");

  // Switch back to Morning
  await timeBtn.click();
  await wait(400);

  // Verify entrance prompt & enter/exit flow
  await move(54.88, 1.62, 5.15, Math.PI, 0);
  await wait(500);
  const promptText = await page.locator("output").innerText();
  console.log(`[honda:${phase}] ENTRANCE PROMPT:`, JSON.stringify(promptText));

  if (phase === "after") {
    assert.match(
      promptText,
      /Enter Honda HEAD/i,
      "Expected '[E] Enter Honda HEAD' prompt, got: " + promptText,
    );
    await page.keyboard.press("e");
    await wait(1600);
    await shot("09-interior-unchanged");
    // Exit back to street
    await move(0, 1.62, -0.95, Math.PI, 0);
    await wait(500);
    const exitPrompt = await page.locator("output").innerText();
    console.log(`[honda:${phase}] EXIT PROMPT:`, JSON.stringify(exitPrompt));
    assert.match(exitPrompt, /Exit Building/i, "Expected Exit Building prompt");
    await page.keyboard.press("e");
    await wait(1000);
  }

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ phase, dayMetrics, promptText }, null, 2),
  );

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log(`[honda:${phase}] VERIFICATION COMPLETE`);
} finally {
  await browser.close();
  await server.close();
}
