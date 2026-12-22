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
  await page
    .getByText("Coffee machine", { exact: true })
    .waitFor({ timeout: 90000 });
  await page.keyboard.up("w");
  await page.getByRole("button", { name: "Morning" }).click();
  await page.getByText("Noon").waitFor();
  await page.screenshot({ path: "dist/cafe.png" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
