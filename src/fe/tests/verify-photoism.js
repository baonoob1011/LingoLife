import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";

const phase = process.env.PHASE || "after";
const outDir = path.resolve(
  process.env.OUT_DIR || `dist/photoism-verify/${phase}`,
);
mkdirSync(outDir, { recursive: true });

// Flower Shop / Photoism lot coordinates from city/index.json:
// x = 33.04, z = -38.1764, side = -1 (front faces +Z toward the street)
const BX = 33.04;
const BZ = -38.1764;

const server = await createServer({
  server: { port: 4271, strictPort: true, hmr: false, watch: null },
  plugins: [
    {
      name: "photoism-verify-hooks",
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

async function setCamera(x, y, z, tx, ty, tz) {
  await page.evaluate(
    ([cx, cy, cz, lx, ly, lz]) => {
      const cam = window.__testCamera;
      if (!cam) return;
      cam.position.set(cx, cy, cz);
      cam.lookAt(lx, ly, lz);
      cam.updateMatrixWorld();
    },
    [x, y, z, tx, ty, tz],
  );
  await wait(350);
}

async function movePlayerNear(px, pz, yaw = Math.PI) {
  await page.evaluate(
    ([x, z, y]) => {
      const p = window.__lingoPlayer;
      if (p) {
        p.x = x;
        p.z = z;
        p.yaw = y;
      }
    },
    [px, pz, yaw],
  );
  await wait(400);
}

try {
  await page.goto("http://localhost:4271/", { waitUntil: "domcontentloaded" });
  await wait(1200);
  // Start playing if landing screen is visible
  const playBtn = page.getByRole("button", { name: /play|start|enter/i }).first();
  if (await playBtn.isVisible().catch(() => false)) {
    await playBtn.click();
  }
  await page.waitForFunction(() => Boolean(window.__testCamera), {
    timeout: 40000,
  });
  await wait(1800);

  // Move player to street in front of Flower Shop / Photoism so chunk 1:-1 + window previews load
  await setCamera(BX, 3.6, BZ + 10.5, BX, 3.6, BZ);
  // Also teleport via keyboard/debug if needed — move camera closer first so CityScene loads 1:-1
  await page.evaluate(
    ([x, z]) => {
      // Dispatch a synthetic position if exposed, otherwise camera lookAt triggers frustum
      if (window.__testCamera) {
        window.__testCamera.position.set(x, 1.7, z + 6.0);
        window.__testCamera.lookAt(x, 1.7, z);
      }
    },
    [BX, BZ],
  );
  await wait(2500);

  // Measure FPS & WebGL renderer stats while facing Photoism facade
  await setCamera(BX, 3.8, BZ + 10.2, BX, 3.8, BZ);
  await wait(800);

  const metrics = await page.evaluate(async () => {
    const frames = [];
    let last = performance.now();
    await new Promise((resolve) => {
      let n = 0;
      function tick(now) {
        frames.push(now - last);
        last = now;
        n++;
        if (n >= 24) resolve();
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
    const gl = window.__testGl;
    const info = gl ? gl.info : null;
    return {
      fps: +(1000 / avg).toFixed(2),
      frameTimeMs: +avg.toFixed(2),
      drawCalls: info?.render?.calls ?? 0,
      triangles: info?.render?.triangles ?? 0,
      textures: info?.memory?.textures ?? 0,
      geometries: info?.memory?.geometries ?? 0,
    };
  });
  console.log(`[${phase}] METRICS:`, JSON.stringify(metrics));
  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ phase, metrics, errors }, null, 2),
  );

  // 1. Front facade (daytime)
  await setCamera(BX, 3.8, BZ + 10.2, BX, 3.8, BZ);
  await page.screenshot({ path: path.join(outDir, "01-front-day.png") });
  console.log(`[${phase}] captured 01-front-day.png`);

  // 2. Left perspective (daytime)
  await setCamera(BX - 6.8, 3.6, BZ + 8.5, BX + 0.5, 3.5, BZ - 0.5);
  await page.screenshot({ path: path.join(outDir, "02-left-perspective.png") });
  console.log(`[${phase}] captured 02-left-perspective.png`);

  // 3. Right perspective (daytime, showing neighbor Pet Shop alignment)
  await setCamera(BX + 7.2, 3.6, BZ + 8.5, BX - 0.2, 3.5, BZ - 0.5);
  await page.screenshot({ path: path.join(outDir, "03-right-perspective.png") });
  console.log(`[${phase}] captured 03-right-perspective.png`);

  // 4. Official logo close-up
  await setCamera(BX, 3.85, BZ + 4.4, BX, 3.85, BZ);
  await page.screenshot({ path: path.join(outDir, "04-logo-closeup.png") });
  console.log(`[${phase}] captured 04-logo-closeup.png`);

  // 5. Main entrance close-up
  await setCamera(BX, 1.8, BZ + 4.6, BX, 1.7, BZ - 0.4);
  await page.screenshot({ path: path.join(outDir, "05-entrance.png") });
  console.log(`[${phase}] captured 05-entrance.png`);

  // 6. Photo strip displays & left window preview close-up
  await setCamera(BX - 2.0, 1.7, BZ + 3.6, BX - 2.0, 1.5, BZ - 1.5);
  await page.screenshot({ path: path.join(outDir, "06-window-left.png") });
  console.log(`[${phase}] captured 06-window-left.png`);

  // 7. Right window preview (props / mirror / pricing board)
  await setCamera(BX + 2.0, 1.7, BZ + 3.6, BX + 2.0, 1.5, BZ - 1.5);
  await page.screenshot({ path: path.join(outDir, "07-window-right.png") });
  console.log(`[${phase}] captured 07-window-right.png`);

  // Check [E] Enter Photoism prompt right at the entrance door
  await setCamera(BX, 1.62, BZ + 1.1, BX, 1.62, BZ - 1.0);
  await wait(450);
  const promptText = await page.locator("body").innerText();
  console.log(`[${phase}] has Photoism prompt:`, /Photoism/i.test(promptText));
  await page.screenshot({ path: path.join(outDir, "10-entrance-prompt.png") });

  // Switch to Nighttime via time-of-day badge button if available
  const timeBtn = page
    .locator("button")
    .filter({ hasText: /Morning|Day|Noon|Afternoon|Sunset|Dusk|Evening|Night/i })
    .first();
  if (await timeBtn.isVisible().catch(() => false)) {
    for (let i = 0; i < 6; i++) {
      const txt = (await timeBtn.textContent({ timeout: 3000 }).catch(() => "")) || "";
      if (/Night/i.test(txt)) break;
      await timeBtn.click({ timeout: 3000 }).catch(() => {});
      await wait(350);
    }
  }
  await wait(800);

  // 8. Nighttime front facade
  await setCamera(BX, 3.8, BZ + 10.2, BX, 3.8, BZ);
  await page.screenshot({ path: path.join(outDir, "08-front-night.png") });
  console.log(`[${phase}] captured 08-front-night.png`);

  // 9. Nighttime entrance & window glow
  await setCamera(BX - 2.6, 2.2, BZ + 6.4, BX + 0.4, 2.0, BZ - 0.8);
  await page.screenshot({ path: path.join(outDir, "09-angle-night.png") });
  console.log(`[${phase}] captured 09-angle-night.png`);

  if (errors.length > 0) {
    console.error("PAGE ERRORS:", errors);
    process.exitCode = 1;
  }
  console.log(`[${phase}] PHOTOISM VERIFICATION COMPLETE`);
} finally {
  await browser.close();
  await server.close();
}
