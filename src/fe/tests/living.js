import { chromium } from "@playwright/test";
import { preview } from "vite";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const host = "http://127.0.0.1:4228";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4228, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.setDefaultTimeout(120000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
const wait = async (re) => {
  await page.getByText(re).first().waitFor();
  console.log(String(re));
};
async function shot(name) {
  await page.screenshot({ path: "dist/" + name + ".png" });
}
try {
  await page.goto(host);
  await wait(/W A S D/);
  await page.locator(".talkHint").waitFor();
  await page.keyboard.press("e");
  await page.getByText("Where does Route 2 go?").click();
  await wait(/It runs from/);
  await shot("conversation");
  await page.keyboard.press("Escape");
  await page.keyboard.press("F3");
  await page.waitForTimeout(300);
  await shot("paths");
  await page.keyboard.press("F3");
  await page.keyboard.press("m");
  await page.getByRole("button", { name: "Stats" }).click();
  await shot("atlas");
  await page.getByLabel("Find a place").fill("nearest bakery");
  await page.locator(".results button").first().click();
  await page.waitForTimeout(2000);
  const metrics = await page.evaluate(async () => {
    const canvas = document.querySelector("canvas"),
      gl = canvas.getContext("webgl2"),
      driver = gl.getExtension("WEBGL_debug_renderer_info");
    const first = performance.now();
    let frames = 0;
    while (performance.now() - first < 5000) {
      await new Promise(requestAnimationFrame);
      frames++;
    }
    const elapsed = performance.now() - first;
    return {
      width: canvas.width,
      height: canvas.height,
      frames,
      elapsed,
      fps: (frames * 1000) / elapsed,
      ms: elapsed / frames,
      renderer: driver
        ? gl.getParameter(driver.UNMASKED_RENDERER_WEBGL)
        : "unknown",
      stats: document.querySelector(".perf").textContent,
      heap: performance.memory?.usedJSHeapSize,
      assets: performance
        .getEntriesByType("resource")
        .filter((r) => r.name.endsWith(".glb"))
        .map((r) => ({ file: r.name.split("/").pop(), ms: r.duration })),
    };
  });
  console.log(metrics.fps, metrics.stats);
  writeFileSync("dist/living.json", JSON.stringify(metrics, null, 2));
  await shot("maple");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
