import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import path from "node:path";

const outDir = process.env.VERIFY_OUT_DIR || "dist";
mkdirSync(outDir, { recursive: true });
const shot = (name) => path.join(outDir, name);

const host = "http://127.0.0.1:4228";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4228, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(90000);

const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

async function holdKey(code, ms) {
  await page.keyboard.down(code);
  await page.waitForTimeout(ms);
  await page.keyboard.up(code);
}

try {
  await page.goto(host);
  await page
    .getByText(/W A S D/)
    .first()
    .waitFor();
  await page.waitForTimeout(1600);

  // 1. Verify World Map lists "Tous les Jours"
  await page.keyboard.press("KeyM");
  await page.waitForTimeout(450);
  await page.getByText("Tous les Jours").first().waitFor({ timeout: 5000 });
  await page.screenshot({ path: shot("verify-tlj-worldmap.png") });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);

  // 2. Walk from Maple Street spawn -> West Ave -> North Avenue -> dead-center across from Tous les Jours (-13.32)
  await holdKey("KeyS", 750);
  await holdKey("KeyA", 4300);
  await holdKey("KeyW", 7600);
  await holdKey("KeyD", 4250);
  await page.waitForTimeout(450);

  // Front facade (Daytime)
  await page.screenshot({ path: shot("verify-tlj-front-day.png") });

  // Front facade (Nighttime: Morning -> Noon -> Sunset -> Night = 3 clicks)
  const timeBtn = page.locator("header button").first();
  await timeBtn.click();
  await timeBtn.click();
  await timeBtn.click();
  await page.waitForTimeout(450);
  await page.screenshot({ path: shot("verify-tlj-front-night.png") });

  // Back to Morning + walk closer for bread display, cake cabinet & entrance close-up
  await timeBtn.click();
  await holdKey("KeyW", 1250);
  await page.waitForTimeout(350);
  await page.screenshot({ path: shot("verify-tlj-closeup.png") });

  // Measure average frame timing
  const avgFrameMs = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const times = [];
        let last = performance.now();
        function step(now) {
          times.push(now - last);
          last = now;
          if (times.length >= 20) {
            const avg = times.reduce((a, b) => a + b, 0) / times.length;
            resolve(Math.round(avg * 10) / 10);
          } else {
            requestAnimationFrame(step);
          }
        }
        requestAnimationFrame(step);
      }),
  );

  assert.equal(errors.length, 0, "Unexpected errors: " + errors.join("; "));
  console.log(
    `TLJ BAKERY EXTERIOR VERIFICATION PASSED (avgFrameMs=${avgFrameMs})`,
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
