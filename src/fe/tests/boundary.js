import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const { connections, bounds } = JSON.parse(
  readFileSync("public/assets/3d/environment/county.json"),
);
const server = await createServer({
  server: { host: "127.0.0.1", port: 4258, strictPort: true },
  plugins: [
    {
      name: "edge-inspection",
      enforce: "pre",
      transform(s, id) {
        if (id.endsWith("/src/engine/Walk.tsx"))
          return s.replace(
            "const { visit, loading, talking }",
            `window.view=camera;window.inspectWindow=(x,z,yaw)=>{camera.position.set(x,1.62,z);camera.rotation.set(0,yaw,0);onMove(x,z)}
const { visit, loading, talking }`,
          );
      },
    },
  ],
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const dir = "../../docs/world/boundary/";
mkdirSync(dir, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 760, height: 416 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("http://127.0.0.1:4258");
  await page.waitForFunction(() => window.inspectWindow !== undefined);
  await page.addStyleTag({
    content: "header,aside,output,.talkHint,.mini{visibility:hidden}",
  });
  async function shot(name, x, z, dx, dz) {
    await page.evaluate(
      (args) => window.inspectWindow(...args),
      [x, z, Math.atan2(-dx, -dz)],
    );
    await page.waitForTimeout(650);
    await page.screenshot({ path: dir + name + ".jpg", quality: 90 });
    console.log(name);
  }
  const [l, n, r, s] = bounds;
  for (const {
    origin: [x, z],
    direction: [dx, dz],
    id,
  } of connections) {
    const px = Math.min(r - 1.6, Math.max(l + 1.6, x - 6 * dx)),
      pz = z - 6 * dz;
    await shot(id + "-street", px, pz, dx, dz);
    await page.evaluate(
      (args) => window.inspectWindow(...args),
      [x + dx * 12, z + dz * 12, 0],
    );
    await page.waitForFunction(([l, n, r, s]) => {
      const { x, z } = window.view.position;
      return l < x && x < r && n < z && z < s;
    }, bounds);
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const x = a < 0 ? l + 2.65 : r - 2.65,
        z = b < 0 ? n + 2.65 : s - 2.65;
      await shot("corner" + a + "_" + b, x, z, a, b);
    }
  for (const [x, z, a, b] of [
    [l + 1, -16, -1, 0],
    [r - 1, -16, 1, 0],
    [19, n + 1, 0, -1],
    [28.6, s - 1, 0, 1],
  ]) {
    await shot("edge" + a + "_" + b, x, z, a, b);
  }
  for (let i = 1; i <= 3; i++) {
    await page.locator("header button").evaluate((b) => b.click());
    await shot("time" + i, 23.8, n + 7, 0, -1);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
