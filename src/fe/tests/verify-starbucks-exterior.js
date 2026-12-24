import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";

const host = "http://127.0.0.1:4222";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4222, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(90000);

const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

try {
  await page.goto(host);
  await page.getByText(/W A S D/).first().waitFor();
  await page.waitForTimeout(1800);

  // Back up slightly to frame the entire 2-story Starbucks Coffee exterior facade (Daytime)
  await page.keyboard.down("KeyS");
  await page.waitForTimeout(1300);
  await page.keyboard.up("KeyS");
  await page.waitForTimeout(400);
  await page.screenshot({ path: "dist/verify-ext-front-day.png" });

  // Switch time of day to Night (Morning -> Noon -> Sunset -> Night = 3 clicks)
  const timeBtn = page.locator("header button").first();
  await timeBtn.click();
  await timeBtn.click();
  await timeBtn.click();
  await page.waitForTimeout(450);
  await page.screenshot({ path: "dist/verify-ext-front-night.png" });

  // Switch back to Morning & pan right/left for angled street perspective
  await timeBtn.click();
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(900);
  await page.keyboard.up("KeyD");
  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(260);
  await page.keyboard.up("ArrowLeft");
  await page.waitForTimeout(300);
  await page.screenshot({ path: "dist/verify-ext-angle.png" });

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log("STARBUCKS EXTERIOR PLAYWRIGHT VERIFICATION PASSED");
} finally {
  await browser.close();
  server.httpServer.close();
}
