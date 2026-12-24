import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const phase = process.env.PHASE || "after";
const outDir = path.resolve(
  process.env.OUT_DIR || `dist/vf3-verify/${phase}`,
);
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4270, strictPort: true },
  plugins: [
    {
      name: "vf3-verify-hooks",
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

async function lookAtCar(carIdx, dx, dy, dz, targetY = 0.85) {
  await page.evaluate(
    async ([idx, ox, oy, oz, ty]) => {
      const { fleet } = await import("/src/engine/traffic.ts");
      const car = fleet[idx];
      car.x = -2.0;
      car.z = 1.65;
      car.yaw = 0;
      car.speed = 0;
      fleet[0].x = -7.0;
      fleet[0].z = 1.65;
      fleet[0].yaw = 0;
      fleet[0].speed = 0;
      const c = window.__testCamera;
      const wx = car.x + ox;
      const wz = car.z + oz;
      c.position.set(wx, oy, wz);
      c.lookAt(car.x, ty, car.z);
    },
    [carIdx, dx, dy, dz, targetY],
  );
  await wait(350);
}

async function shot(name) {
  await wait(200);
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

  // Place yellow passenger car (fleet[1]) on Maple Street, and Xanh SM taxi (fleet[0]) beside it
  await page.evaluate(async () => {
    const { fleet } = await import("/src/engine/traffic.ts");
    for (let i = 0; i < fleet.length; i++) {
      if (i !== 0 && i !== 1) {
        fleet[i].x = 200;
        fleet[i].z = 200;
        fleet[i].speed = 0;
      }
    }
    // VF 3 Yellow (fleet[1])
    fleet[1].x = -2.0;
    fleet[1].z = 1.65;
    fleet[1].yaw = 0;
    fleet[1].speed = 0;
    fleet[1].turn = 0;
    fleet[1].brake = false;

    // Xanh SM Taxi (fleet[0]) parked cleanly behind/adjacent for scale comparison
    fleet[0].x = -7.2;
    fleet[0].z = 1.65;
    fleet[0].yaw = 0;
    fleet[0].speed = 0;
  });
  await wait(500);

  // Measure performance at front 3/4 view
  await lookAtCar(1, 3.2, 1.45, 2.5);
  const metrics = await measureMetrics();
  console.log(`[${phase}] METRICS:`, JSON.stringify(metrics));

  // 1. Three-quarter perspective (daytime)
  await shot("01-three-quarter-day");

  // 2. Front view
  await lookAtCar(1, 3.6, 1.05, 0.0);
  await shot("02-front");

  // 3. Rear view
  await lookAtCar(1, -3.6, 1.05, 0.0);
  await shot("03-rear");

  // 4. Right side
  await lookAtCar(1, 0.0, 1.05, 3.6);
  await shot("04-right-side");

  // 5. Left side
  await lookAtCar(1, 0.0, 1.05, -3.6);
  await shot("05-left-side");

  // 6. Wheel close-up (front wheel with slight turn)
  await page.evaluate(async () => {
    const { fleet } = await import("/src/engine/traffic.ts");
    fleet[1].turn = 0.35;
  });
  await lookAtCar(1, 1.05, 0.45, 1.85, 0.36);
  await shot("06-wheel-closeup");

  // 7. Interior and driver position close-up
  await page.evaluate(async () => {
    const { fleet } = await import("/src/engine/traffic.ts");
    fleet[1].turn = 0;
  });
  await lookAtCar(1, 1.4, 1.32, -1.65, 1.02);
  await shot("07-interior-driver");

  // 8. VF 3 next to Xanh SM Taxi
  await page.evaluate(async () => {
    const c = window.__testCamera;
    c.position.set(-4.6, 1.9, 6.2);
    c.lookAt(-4.6, 0.9, 1.65);
  });
  await wait(400);
  await shot("08-vf3-next-to-xanhsm");

  // 9. Nighttime appearance (with brake lights + headlights + turn signal)
  const timeBtn = page.locator("header button").first();
  for (let i = 0; i < 6; i++) {
    if ((await timeBtn.innerText()).trim() === "Night") break;
    await timeBtn.click();
    await wait(350);
  }
  await page.evaluate(async () => {
    const { fleet } = await import("/src/engine/traffic.ts");
    fleet[1].brake = true;
  });
  await lookAtCar(1, 3.2, 1.45, 2.5);
  await shot("09-front-night");
  await lookAtCar(1, -3.2, 1.4, 2.3);
  await shot("10-rear-night");

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ phase, metrics }, null, 2),
  );

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log(`[${phase}] VF 3 VERIFICATION COMPLETE`);
} finally {
  await browser.close();
  await server.close();
}
