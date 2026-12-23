import { chromium } from "@playwright/test";
import { preview } from "vite";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const host = "http://127.0.0.1:4219";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4219, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(90000);

const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push("console.error: " + msg.text());
});

try {
  await page.goto(host);
  await page.getByText(/W A S D/).first().waitFor();

  // Wait for 3D OrthographicCamera map capture to finish
  await page.waitForSelector(".minimap-texture", { timeout: 30000 });
  await page.waitForTimeout(2600);

  // Save raw 3D OrthographicCamera top-down capture image
  const dataUrl = await page
    .locator(".minimap-texture")
    .first()
    .getAttribute("src");
  assert.ok(dataUrl && dataUrl.startsWith("data:image/jpeg;base64,"));
  writeFileSync(
    "dist/verify-topdown.jpg",
    Buffer.from(dataUrl.split(",")[1], "base64"),
  );

  // Walk & turn slightly so we verify real-time MiniMap movement + heading arrow
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(700);
  await page.keyboard.up("KeyW");
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(350);
  await page.keyboard.up("ArrowRight");
  await page.waitForTimeout(250);
  await page.screenshot({ path: "dist/verify-minimap.png" });

  // Open Full World Map with M
  await page.keyboard.press("KeyM");
  await page.waitForSelector(".worldmap-modal");
  await page.waitForTimeout(350);
  await page.screenshot({ path: "dist/verify-worldmap.png" });

  // Search by English learning topic ("coffee"), select a location, zoom in, open Legend
  await page.getByLabel("Find a place").fill("coffee");
  await page.waitForTimeout(200);
  const count = await page.locator(".results button").count();
  assert.ok(count >= 1, "Expected coffee search results");

  // Zoom in twice & show legend
  await page.getByTitle("Zoom in").click();
  await page.getByTitle("Zoom in").click();
  await page.getByTitle("Map legend").click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: "dist/verify-worldmap-zoomed.png" });

  // Select first result to activate A* pedestrian navigation and return to gameplay
  await page.locator(".results button").first().click();
  await page.waitForSelector(".minimap-nav-pill");
  await page.waitForTimeout(300);
  await page.screenshot({ path: "dist/verify-minimap-nav.png" });

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log("PLAYWRIGHT MAP VERIFICATION PASSED");
} finally {
  await browser.close();
  server.httpServer.close();
}
