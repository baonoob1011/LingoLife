import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";

const host = "http://127.0.0.1:4221";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4221, strictPort: true },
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

  // Walk straight ahead to Starbucks Coffee entrance
  await page.keyboard.down("KeyW");
  await page.getByText(/Enter Starbucks Coffee/).first().waitFor();
  await page.keyboard.up("KeyW");
  await page.waitForTimeout(400);
  await page.screenshot({ path: "dist/verify-sbux-exterior.png" });

  // Enter Starbucks Coffee interior with E
  await page.keyboard.press("KeyE");
  await page.getByText(/Exit Building|Starbucks Coffee/).first().waitFor();
  await page.waitForTimeout(2400);
  await page.screenshot({ path: "dist/verify-sbux-interior.png" });

  // Walk forward toward the Starbucks counter & menu board
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1600);
  await page.keyboard.up("KeyW");
  await page.waitForTimeout(600);
  await page.screenshot({ path: "dist/verify-sbux-counter.png" });

  // Verify header shows Starbucks Coffee and zero Juniper text in DOM
  const bodyText = await page.locator("body").innerText();
  assert.ok(bodyText.includes("Starbucks Coffee"), "Expected Starbucks Coffee in UI");
  assert.ok(!/juniper/i.test(bodyText), "Unexpected Juniper text in UI: " + bodyText);
  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log("STARBUCKS PLAYWRIGHT VERIFICATION PASSED");
} finally {
  await browser.close();
  server.httpServer.close();
}
