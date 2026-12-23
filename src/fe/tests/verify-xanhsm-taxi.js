import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const phase = process.env.PHASE || "after";
const outDir = path.resolve(
  process.env.OUT_DIR || `dist/xanhsm-verify/${phase}`,
);
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { port: 4266, strictPort: true },
  plugins: [
    {
      name: "taxi-verify-hooks",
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

async function lookAtTaxi(dx, dy, dz) {
  await page.evaluate(
    async ([ox, oy, oz]) => {
      const { taxi } = await import("/src/engine/traffic.ts");
      const c = window.__testCamera;
      const cos = Math.cos(taxi.yaw);
      const sin = Math.sin(taxi.yaw);
      // Transform local offset (ox forward, oz right/curb) into world coordinates
      const wx = taxi.x + ox * cos + oz * sin;
      const wz = taxi.z - ox * sin + oz * cos;
      c.position.set(wx, oy, wz);
      c.lookAt(taxi.x, Math.min(oy, 0.9), taxi.z);
    },
    [dx, dy, dz],
  );
  await wait(450);
}

async function lookAtTaxiPoint(camLocal, targetLocal) {
  await page.evaluate(
    async ([cam, tgt]) => {
      const { taxi } = await import("/src/engine/traffic.ts");
      const c = window.__testCamera;
      const cos = Math.cos(taxi.yaw);
      const sin = Math.sin(taxi.yaw);
      const toW = ([ox, oy, oz]) => [
        taxi.x + ox * cos + oz * sin,
        oy,
        taxi.z - ox * sin + oz * cos,
      ];
      const cp = toW(cam);
      const tp = toW(tgt);
      c.position.set(cp[0], cp[1], cp[2]);
      c.lookAt(tp[0], tp[1], tp[2]);
    },
    [camLocal, targetLocal],
  );
  await wait(450);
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

  // Place taxi at clean open Maple Street spot and park other fleet vehicles away so no bus blocks inspection shots
  await page.evaluate(async () => {
    const { fleet, taxi } = await import("/src/engine/traffic.ts");
    for (let i = 1; i < fleet.length; i++) {
      fleet[i].x = 200;
      fleet[i].z = 200;
      fleet[i].speed = 0;
    }
    taxi.x = -2.0;
    taxi.z = 1.65;
    taxi.yaw = 0;
    taxi.speed = 0;
    taxi.turn = 0;
  });
  await wait(400);

  // Measure performance while looking at taxi front 3/4
  await lookAtTaxi(3.6, 1.55, 2.8);
  const metrics = await measureMetrics();
  console.log(`[${phase}] METRICS:`, JSON.stringify(metrics));

  // 1. Front three-quarter view
  await shot("01-front-three-quarter");

  // 2. Front view
  await lookAtTaxi(4.2, 1.15, 0.0);
  await shot("02-front");

  // 3. Rear view
  await lookAtTaxi(-4.2, 1.15, 0.0);
  await shot("03-rear");

  // 4. Rear three-quarter view
  await lookAtTaxi(-3.6, 1.5, 2.8);
  await shot("04-rear-three-quarter");

  // 5. Right side profile (curb side)
  await lookAtTaxi(0.0, 1.15, 4.3);
  await shot("05-right-side");

  // 6. Left side profile (driver side)
  await lookAtTaxi(0.0, 1.15, -4.3);
  await shot("06-left-side");

  // 7. Top view
  await lookAtTaxiPoint([0.0, 5.2, 0.2], [0.0, 0.8, 0.0]);
  await shot("07-top");

  // 8. Front wheel & arch close-up
  await lookAtTaxiPoint([1.36, 0.42, 2.15], [1.36, 0.36, 0.8]);
  await shot("08-front-wheel-closeup");

  // 9. Rear wheel & arch close-up
  await lookAtTaxiPoint([-1.36, 0.42, 2.15], [-1.36, 0.36, 0.8]);
  await shot("09-rear-wheel-closeup");

  // 10. Window, pillar & roof alignment close-up
  await lookAtTaxiPoint([0.3, 1.55, 2.6], [-0.1, 1.28, 0.0]);
  await shot("10-windows-roof-alignment");

  // 11. Front wheel turning clearance check
  await page.evaluate(async () => {
    const { taxi } = await import("/src/engine/traffic.ts");
    taxi.turn = 0.45;
  });
  await lookAtTaxiPoint([2.35, 0.55, 1.95], [1.36, 0.36, 0.8]);
  await shot("11-wheel-turning-clearance");

  // 12. Door open / passenger entry view
  await page.evaluate(async () => {
    const { taxi } = await import("/src/engine/traffic.ts");
    const { cab } = await import("/src/engine/ride.ts");
    taxi.turn = 0;
    cab.door = 1.0;
  });
  await lookAtTaxiPoint([-0.8, 1.35, 2.75], [-0.45, 0.9, 0.2]);
  await shot("12-door-open-entry");

  writeFileSync(
    path.join(outDir, "metrics.json"),
    JSON.stringify({ phase, metrics }, null, 2),
  );

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log(`[${phase}] TAXI VERIFICATION COMPLETE`);
} finally {
  await browser.close();
  await server.close();
}
