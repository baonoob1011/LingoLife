import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("../../src/fe/node_modules/@playwright/test");
const logoDir = resolve("src/fe/public/assets/brands/grab/logo");

const grabSvg = readFileSync(resolve(logoDir, "grab-logo.svg"), "utf8");
const whiteSvg = grabSvg.replace(/#[0-9a-fA-F]{3,6}/g, "#FFFFFF");

const html = `<!doctype html>
<html>
<body style="margin:0;background:transparent">
<div id="w" style="width:960px;height:341px;display:flex;align-items:center;justify-content:center">${whiteSvg}</div>
<style>svg{width:100%;height:100%;display:block}</style>
</body>
</html>`;

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 400 } });
  await page.setContent(html);
  await page.locator("#w").screenshot({ path: resolve(logoDir, "grab-logo-white.png"), omitBackground: true });
  console.log("Generated grab-logo-white.png from official grab-logo.svg");
} finally {
  await browser.close();
}
