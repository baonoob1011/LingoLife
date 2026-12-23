import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const { footprints } = JSON.parse(
  readFileSync("public/assets/3d/city/index.json"),
);
const server = await createServer({
  server: { host: "127.0.0.1", port: 4259, strictPort: true },
  plugins: [
    {
      name: "window-inspection",
      enforce: "pre",
      transform(s, id) {
        if (id.endsWith("/src/engine/Walk.tsx"))
          return s.replace(
            "const { visit, loading, talking }",
            `window.inspectWindow=(x,z,yaw)=>{camera.position.set(x,1.62,z);camera.rotation.set(0,yaw,0);onMove(x,z)}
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
const dir = "../../docs/world/windows/";
mkdirSync(dir, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 760, height: 416 } });
  const errors = [],
    loaded = new Set();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (
      r.status() >= 400 ||
      (r.url().includes("/rooms/") && r.url().endsWith(".glb"))
    )
      errors.push(r.url());
    if (r.url().includes("/previews/") && r.url().endsWith(".glb"))
      loaded.add(r.url().split("/").pop());
  });
  await page.goto("http://127.0.0.1:4259");
  await page.waitForFunction(() => window.inspectWindow !== undefined);
  await page.addStyleTag({
    content: "header,aside,output,.talkHint,.mini{visibility:hidden}",
  });
  async function inspect(f, offset, tag) {
    const d = offset ? 2.3 : 3.22;
    await page.evaluate(
      (args) => window.inspectWindow(...args),
      [
        f.x + offset,
        f.z - f.side * d,
        (f.side === 1 ? Math.PI : 0) - f.side * Math.atan(offset / (d + 2)),
      ],
    );
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(480);
    assert.ok(loaded.has(f.id + ".glb"), f.id);
    await page.screenshot({ path: dir + f.id + tag + ".jpg", quality: 86 });
    console.log(f.id + tag);
  }
  for (const f of footprints) await inspect(f, 0, "");
  for (const f of footprints.filter((f) =>
    [
      "cafe",
      "market",
      "bakery",
      "diner",
      "clothing-store",
      "pharmacy",
    ].includes(f.id),
  ))
    await inspect(f, 2.55, "-side");
  for (let i = 0; i < 3; i++)
    await page.locator("header button").evaluate((b) => b.click());
  for (const f of footprints.filter((f) =>
    ["cafe", "market", "diner"].includes(f.id),
  ))
    await inspect(f, -1.95, "-night");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
