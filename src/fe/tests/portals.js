import { chromium } from "@playwright/test";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { footprints, sites } = JSON.parse(
  readFileSync("public/assets/3d/city/index.json"),
);
const rooms = JSON.parse(readFileSync("public/assets/3d/rooms/index.json"));
const server = await createServer({
  server: { host: "127.0.0.1", port: 4268, strictPort: true },
  plugins: [
    {
      name: "portal-camera",
      enforce: "pre",
      transform(s, id) {
        if (id.endsWith("/src/engine/Portals.tsx"))
          return s.replace(
            "const camera = useThree",
            "const camera = window.testCamera = useThree",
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
  const page = await browser.newPage({ viewport: { width: 560, height: 320 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:4268");
  const wait = (text) =>
    page
      .locator("output")
      .filter({ hasText: text })
      .waitFor({ timeout: 30000 });
  await wait("Walk");
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.testCamera.position.y > 1.8);
  await page.waitForFunction(() => window.testCamera.position.y === 1.62);
  const move = async (x, z) =>
    page.evaluate(
      ([x, z]) => window.testCamera.position.set(x, 1.62, z).toArray(),
      [x, z],
    );
  const press = async () => {
    await page.waitForTimeout(450);
    await page.keyboard.press("e");
  };
  for (const f of footprints) {
    const room = rooms[f.id],
      name = sites.find((s) => s.id === f.id)?.name ?? room.name;
    await move(f.x, f.z - f.side);
    await wait("Enter " + name);
    if (f.id === "bakery") {
      await page.route("**/rooms/bakery.glb", (r) => r.abort(), { times: 1 });
      await press();
      await wait("Unable to enter");
    }
    await press();
    await wait("Exit Building");
    assert.equal(await page.locator(".hail").count(), 0);
    await move(...room.talk);
    await wait("Talk to " + room.role);
    await press();
    await page.getByRole("dialog").waitFor();
    await page.keyboard.press("Escape");
    await move(...room.spawn);
    await wait("Exit Building");
    await press();
    await wait("Enter " + name);
    const [x, , z] = await page.evaluate(() =>
      window.testCamera.position.toArray(),
    );
    assert.ok(Math.hypot(f.x - x, f.z - f.side - z) < 0.001);
    console.log(f.id);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
