import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const catalog = JSON.parse(readFileSync("public/assets/3d/city/index.json"));
const server = await createServer({
  server: { host: "127.0.0.1", port: 4263, strictPort: true },
  plugins: [
    {
      name: "street-camera",
      enforce: "pre",
      transform(source, id) {
        if (!id.endsWith("/src/main.tsx")) return;
        return source
          .replace(
            "function App() {",
            "function App() { const [cx,cz,yaw] = location.search.slice(1).split(',').map(Number);",
          )
          .replace("rotation: [0, 0, 0]", "rotation: [0, yaw, 0]")
          .replace(
            "position: [spawn[0], 1.62, spawn[2]]",
            "position: [cx, 1.62, cz]",
          )
          .replace(
            'useState(spawn[0] + "," + spawn[2])',
            'useState(cx + "," + cz)',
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
try {
  const page = await browser.newPage({ viewport: { width: 840, height: 470 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  for (const c of catalog.cells)
    for (const t of [-1, 1]) {
      const near = process.argv.includes("--sidewalk");
      const x = c.x + (near ? 17 : 14) * t,
        z = c.z + (near ? catalog.grid.pickup : -catalog.grid.crossing) * t,
        yaw = (t < 0 ? 0 : Math.PI) - (near ? 1.04 : 0.68);
      await page.goto("http://127.0.0.1:4263/?" + [x, z, yaw].join(","));
      await page
        .getByText(/W A S D/)
        .first()
        .waitFor({ timeout: 60000 });
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(700);
      const path =
        "../../docs/world/alignment/" +
        (near ? "sidewalk-" : "block-") +
        c.x +
        "-" +
        c.z +
        "-" +
        t +
        ".png";
      await page.screenshot({ path });
      console.log(path);
    }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
