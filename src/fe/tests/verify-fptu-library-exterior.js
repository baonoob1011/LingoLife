import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";

const host = "http://127.0.0.1:4224";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4224, strictPort: true },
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
  await page.waitForTimeout(1800);

  // Spawn is at X=-4.356, Z=-3.65 facing -Z (North, toward Starbucks).
  // Step back slightly off the bench line, strafe West to X ≈ -13.34, then turn South (+Z).
  await holdKey("KeyS", 550);
  await holdKey("KeyA", 2800);
  await holdKey("ArrowLeft", 2150);
  await page.waitForTimeout(400);

  // 1. Full Front Facade (Daytime, dead-center from across Maple Street)
  await page.screenshot({ path: "dist/verify-fptu-front-day.png" });

  // 2. Full Front Facade (Nighttime — Morning -> Noon -> Sunset -> Night = 3 clicks)
  const timeBtn = page.locator("header button").first();
  await timeBtn.click();
  await timeBtn.click();
  await timeBtn.click();
  await page.waitForTimeout(450);
  await page.screenshot({ path: "dist/verify-fptu-front-night.png" });

  // Switch back to Morning
  await timeBtn.click();
  await page.waitForTimeout(300);

  // 3. Walk across Maple Street right up to the FPT University Library entrance & outdoor student area
  await holdKey("KeyW", 1900);
  await page.waitForTimeout(350);
  await page.screenshot({ path: "dist/verify-fptu-angle.png" });

  // 4. Verify World Map shows "FPT University Library"
  await page.keyboard.press("KeyM");
  await page.waitForTimeout(450);
  await page
    .getByText("FPT University Library")
    .first()
    .waitFor({ timeout: 5000 });
  await page.screenshot({ path: "dist/verify-fptu-worldmap.png" });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);

  // 5. Measure basic frame timing (rAF delta)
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
    `FPTU LIBRARY EXTERIOR VERIFICATION PASSED (avgFrameMs=${avgFrameMs})`,
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
