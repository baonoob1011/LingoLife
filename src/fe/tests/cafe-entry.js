import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4281, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
let release;
const pending = new Promise((resolve) => {
  release = resolve;
});
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 540 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let held = false,
    rooms = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/rooms/cafe.glb")) rooms++;
  });
  await page.route("**/cafe-real/hdri/**", async (route) => {
    held = true;
    await pending;
    await route.continue();
  });
  await page.goto("http://127.0.0.1:4281/", { waitUntil: "domcontentloaded" });
  const prompt = (text) =>
    page
      .locator("output")
      .filter({ hasText: text })
      .waitFor({ timeout: 60000 });
  await prompt("Walk");
  await page.keyboard.down("w");
  await prompt(/Enter (Starbucks Coffee|Juniper Coffee)/);
  await page.keyboard.up("w");
  const before = Date.now();

  await page.keyboard.press("e");
  await page
    .locator("output")
    .filter({ hasText: "Exit Building" })
    .waitFor({ timeout: 10000 });
  const elapsed = Date.now() - before;
  console.log({ elapsed, held, rooms });

  await page.screenshot({ path: "dist/cafe-entry.png" });

  await page.keyboard.down("w");
  await prompt("Talk to Barista");
  await page.keyboard.up("w");
  assert.ok(held);
  release();
  await page.waitForTimeout(3500);
  await page.screenshot({ path: "dist/cafe-detail.png" });
  assert.equal(rooms, 0);
  assert.deepEqual(errors, []);
} finally {
  release();
  await browser.close();
  await server.httpServer.close();
}
