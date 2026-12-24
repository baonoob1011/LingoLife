import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const outDir = path.resolve(
  process.env.OUT_DIR ||
    "C:/Users/ACER/.gemini/antigravity/brain/cc05d846-7c12-461a-bd76-f70715d23429/scratch/vinbus-verify",
);
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4294, strictPort: true },
  plugins: [
    {
      name: "vinbus-verify-hooks",
      enforce: "pre",
      transform(code, id) {
        if (id.endsWith("/engine/Portals.tsx")) {
          return code.replace(
            "const camera = useThree((s) => s.camera);",
            "const camera = useThree((s) => s.camera); const __gl = useThree((s) => s.gl); window.__testCamera = camera; window.__testGl = __gl;",
          );
        }
        if (id.endsWith("/engine/Vehicles.tsx")) {
          return code.replace(
            "const car = fleet[index];",
            "const car = fleet[index]; if (index === 0) { window.__testFleet = fleet; }",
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

async function stageBusAndLook(lx, ly, lz, tx = 0, ty = 1.4, tz = 0, nextToTaxi = false) {
  await page.evaluate(
    ([px, py, pz, ttx, tty, ttz, withTaxi]) => {
      const fleet = window.__testFleet;
      const busIndex = fleet.findIndex((c) => c.kind === "bus");
      const bus = fleet[busIndex];
      bus.x = 0;
      bus.z = -1.6;
      bus.yaw = 0;
      bus.speed = 0;
      bus.brake = true;
      bus.dwell = 0;
      const taxi = fleet[0];
      if (withTaxi) {
        taxi.x = -0.6;
        taxi.z = 1.6;
        taxi.yaw = Math.PI;
        taxi.speed = 0;
      } else {
        taxi.x = 28;
      }
      for (let i = 1; i < fleet.length; i++) {
        if (i === 4) continue;
        if (Math.hypot(fleet[i].x - bus.x, fleet[i].z - bus.z) < 20) {
          fleet[i].x += 30;
        }
      }
      const c = window.__testCamera;
      c.position.set(bus.x + px, py, bus.z + pz);
      c.lookAt(bus.x + ttx, tty, bus.z + ttz);
    },
    [lx, ly, lz, tx, ty, tz, nextToTaxi],
  );
  await wait(450);
}

async function shot(name) {
  await wait(250);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  console.log(`[vinbus] captured ${name}.png`);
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

  // 1. Three-quarter perspective (Daytime) + Metrics
  await stageBusAndLook(4.9, 1.85, 4.1, 0.0, 1.35, 0.0);
  await wait(600);
  const dayMetrics = await measureMetrics();
  console.log("[vinbus] DAY METRICS:", JSON.stringify(dayMetrics));
  await shot("01-three-quarter-day");

  // 2. Front view (panoramic windshield, LED E02 PUBLIC PARK, VinFast V, mirrors, wipers)
  await stageBusAndLook(5.2, 1.62, 0.0, 2.0, 1.45, 0.0);
  await shot("02-front-view");

  // 3. Rear view (VinBus rear logo, VinFast V, LED brake lights, yellow plate)
  await stageBusAndLook(-5.2, 1.62, 0.0, -2.0, 1.45, 0.0);
  await shot("03-rear-view");

  // 4. Right side (curb side: doors, side LED, VinBus branding, wheels)
  await stageBusAndLook(0.0, 1.62, 5.4, 0.0, 1.4, 0.0);
  await shot("04-right-side");

  // 5. Left side (driver side: full VinBus livery, accessibility, panoramic windows & interior)
  await stageBusAndLook(0.0, 1.62, -5.4, 0.0, 1.4, 0.0);
  await shot("05-left-side");

  // 6. VinBus next to VinFast Xanh SM Electric Taxi on Maple Street!
  await stageBusAndLook(5.4, 2.1, 4.8, 0.0, 1.2, 0.2, true);
  await shot("06-vinbus-next-to-xanhsm");

  // 7. Nighttime appearance (Morning -> Noon -> Sunset -> Night = 3 clicks)
  const timeBtn = page.locator("header button").first();
  await timeBtn.click();
  await timeBtn.click();
  await timeBtn.click();
  await wait(450);
  await stageBusAndLook(4.9, 1.85, 4.1, 0.0, 1.35, 0.0, true);
  await shot("07-three-quarter-night");

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ dayMetrics }, null, 2),
  );

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log("[vinbus] VERIFICATION COMPLETE");
} finally {
  await browser.close();
  await server.close();
}
