import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const outDir = path.resolve(process.env.OUT_DIR || "dist/tgdd-verify");
mkdirSync(outDir, { recursive: true });
const isBaseline = process.env.BASELINE === "1";

const server = await createServer({
  server: { port: 4298, strictPort: true },
  plugins: [
    {
      name: "tgdd-verify-hooks",
      enforce: "pre",
      transform(code, id) {
        if (isBaseline && id.endsWith("/engine/ShopWindow.tsx")) {
          return execFileSync(
            "git",
            ["show", "HEAD:src/fe/src/engine/ShopWindow.tsx"],
            { encoding: "utf8" },
          );
        }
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

// The Gioi Di Dong (pet-shop lot) center: x = 40.32, z = -38.1764, facing +Z (South, side = -1)
// Boulevard spans z in [-35.73, -28.93]
const TX = 40.32;
const TZ = -38.1764;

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
  console.log(`[tgdd] captured ${name}.png`);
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
  const preview = "**/assets/3d/previews/pet-shop.glb";
  if (isBaseline) {
    const body = execFileSync("git", [
      "show",
      "HEAD:src/fe/public/assets/3d/previews/pet-shop.glb",
    ]);
    await page.route(preview, (route) =>
      route.fulfill({ body, contentType: "model/gltf-binary" }),
    );
  }
  const loaded = page.waitForResponse(preview);
  await page.goto(server.resolvedUrls.local[0]);
  await page
    .getByText(/W A S D/)
    .first()
    .waitFor();
  await wait(2400);

  // 1. Complete The Gioi Di Dong facade (from across boulevard looking north)
  await move(TX, 1.85, -28.0, 0, 0.16);
  // Walk updates the streamed cell only on a movement input.
  await page.keyboard.down("w");
  await wait(180);
  await page.keyboard.up("w");
  assert.ok((await loaded).ok());
  await move(TX, 1.85, -28.0, 0, 0.16);
  await wait(1400);
  const dayMetrics = await measureMetrics();
  console.log("[tgdd] DAY METRICS:", JSON.stringify(dayMetrics));
  await shot("01-complete-facade-day");

  if (!isBaseline) {
    // 2. Front perspective (street level)
    await move(TX, 1.65, -31.8, 0, 0.12);
    await shot("02-front-perspective");

    // 3. Left perspective (showing Photoism neighbor & TGDD facade)
    await move(TX - 7.6, 1.8, -31.4, -0.76, 0.14);
    await shot("03-left-perspective");

    // 4. Right perspective (showing Gift Shop neighbor & TGDD facade)
    await move(TX + 7.6, 1.8, -31.4, 0.76, 0.14);
    await shot("04-right-perspective");

    // 5. Official logo close-up
    await move(TX, 3.65, -34.0, 0, 0.04);
    await shot("05-official-logo-closeup");

    // 6. Smartphone window display close-up (left window)
    await move(TX - 2.15, 1.52, -35.8, -0.08, -0.06);
    await shot("06-smartphone-window-display");

    // 7. Laptop & tablet window display close-up (right window)
    await move(TX + 2.15, 1.52, -35.8, 0.08, -0.06);
    await shot("07-laptop-window-display");

    // 8. Main entrance close-up
    await move(TX, 1.62, -33.6, 0, 0.06);
    await shot("08-main-entrance");

    // 9. Entrance interaction prompt ([E] Enter The Gioi Di Dong)
    await move(TX, 1.62, TZ + 0.85, 0, 0);
    await wait(600);
    const promptText = await page.locator("output").innerText();
    console.log("[tgdd] ENTRANCE PROMPT:", JSON.stringify(promptText));
    await shot("09-entrance-prompt");

    // 10. Switch to Nighttime via header time-of-day button
    const timeBtn = page.locator("header button").first();
    for (let i = 0; i < 6; i++) {
      if ((await timeBtn.innerText()).trim() === "Night") break;
      await timeBtn.click();
      await wait(350);
    }
    await wait(600);

    await move(TX, 1.85, -28.0, 0, 0.16);
    await wait(600);
    const nightMetrics = await measureMetrics();
    console.log("[tgdd] NIGHT METRICS:", JSON.stringify(nightMetrics));
    await shot("10-nighttime-facade");

    await move(TX, 1.62, -33.2, 0, 0.08);
    await shot("11-nighttime-entrance");

    writeFileSync(
      path.join(outDir, "metrics.json"),
      JSON.stringify({ dayMetrics, nightMetrics, promptText, errors }, null, 2),
    );
    assert.equal(errors.length, 0, "Page errors: " + errors.join("; "));
    assert.match(
      promptText,
      /Enter The Gioi Di Dong/i,
      "Expected [E] Enter The Gioi Di Dong prompt",
    );
    console.log("[tgdd] VERIFICATION COMPLETE");
  } else {
    await move(TX - 2.15, 1.52, -35.8, -0.08, -0.06);
    await shot("06-smartphone-window-display");
    await move(TX + 2.15, 1.52, -35.8, 0.08, -0.06);
    await shot("07-laptop-window-display");
    await move(TX, 1.62, -33.6, 0, 0.06);
    await shot("08-main-entrance");
    writeFileSync(
      path.join(outDir, "baseline-metrics.json"),
      JSON.stringify({ dayMetrics, errors }, null, 2),
    );
    console.log("[tgdd] BASELINE CAPTURE COMPLETE");
  }
} finally {
  await browser.close();
  await server.close();
}
