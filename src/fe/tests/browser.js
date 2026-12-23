import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4188, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 540 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto("http://127.0.0.1:4188/", { waitUntil: "networkidle" });
  await page.getByText(/Walk/).waitFor({ timeout: 60000 });
  await page.screenshot({ path: "dist/street.png" });
  await page.keyboard.down("w");
  const prompt = async (text) =>
    page
      .locator("output")
      .filter({ hasText: text })
      .waitFor({ timeout: 45000 });
  await prompt("Enter Juniper Coffee");
  await page.keyboard.up("w");
  await page.keyboard.press("e");
  await prompt("Exit Building");
  await page.waitForTimeout(800);
  assert.equal(await page.locator(".hail").count(), 0);
  await page.keyboard.down("w");
  await prompt("Talk to Barista");
  await page.keyboard.up("w");
  await page.keyboard.press("e");
  for (const s of ["Could I have a latte, please?", "To go"]) {
    await page.getByLabel("Reply").fill(s);
    await page.getByText("Send", { exact: true }).click();
  }
  await page
    .getByText(/Your drink will be ready at the pickup counter/)
    .waitFor();
  await page.keyboard.press("Escape");
  await page.keyboard.down("s");
  await prompt("Exit Building");
  await page.keyboard.up("s");
  await page.getByRole("button", { name: "Morning" }).click();
  await page.getByText("Noon").waitFor();
  await page.screenshot({ path: "dist/cafe.png" });
  await page.keyboard.press("e");
  await prompt("Enter Juniper Coffee");
  await page.waitForTimeout(600);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
