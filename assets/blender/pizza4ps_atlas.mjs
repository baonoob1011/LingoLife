import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("../../src/fe/node_modules/@playwright/test");
const logoDir = resolve("src/fe/public/assets/brands/pizza4ps/logo");
const outDir = resolve("assets/blender");

const headerSvg = readFileSync(resolve(logoDir, "logo_header.svg"), "utf8");
const markSvg = readFileSync(resolve(logoDir, "logo.svg"), "utf8");

function recolorSvg(svg, fill) {
  return svg
    .replace(/fill="[^"]*"/g, `fill="${fill}"`)
    .replace(/<svg /, `<svg fill="${fill}" `);
}

const html = `<!doctype html>
<html>
<body style="margin:0;background:transparent">
<div id="h_orig" style="width:1600px;height:226px;display:flex;align-items:center;justify-content:center">${recolorSvg(headerSvg, "#242E52")}</div>
<div id="h_white" style="width:1600px;height:226px;display:flex;align-items:center;justify-content:center">${recolorSvg(headerSvg, "#FAF6EE")}</div>
<div id="m_orig" style="width:800px;height:612px;display:flex;align-items:center;justify-content:center">${recolorSvg(markSvg, "#242E52")}</div>
<div id="m_white" style="width:800px;height:612px;display:flex;align-items:center;justify-content:center">${recolorSvg(markSvg, "#FAF6EE")}</div>
<style>svg { width:100%; height:100%; display:block; }</style>
</body>
</html>`;

// Also generate crisp Japanese-minimalist restaurant signage text atlas (NO drawn logos!)
const atlasHtml = `<!doctype html>
<html>
<body style="margin:0;background:#000">
<canvas id="albedo" width="2048" height="1024"></canvas>
<canvas id="emissive" width="2048" height="1024"></canvas>
<script>
function render(canvas, isEmi) {
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = isEmi ? "#000000" : "#1b1917";
  ctx.fillRect(0, 0, 2048, 1024);

  // REGION 1 (0..1024, 0..512): ENTRANCE WELCOME & RESERVATIONS BOARD
  {
    const x = 0, y = 0, w = 1024, h = 512;
    ctx.fillStyle = isEmi ? "#14110e" : "#1c1917";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = isEmi ? "#c99b56" : "#d4a866";
    ctx.lineWidth = 8;
    ctx.strokeRect(x + 22, y + 22, w - 44, h - 44);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = isEmi ? "#f5deb3" : "#f7efe1";
    ctx.font = "600 44px Georgia, 'Times New Roman', serif";
    ctx.fillText("WELCOME TO PIZZA 4P'S", x + w / 2, y + 92);

    ctx.fillStyle = "#d4a866";
    ctx.fillRect(x + 240, y + 132, w - 480, 3);

    ctx.fillStyle = "#e8dfd2";
    ctx.font = "700 36px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("DINE IN   ·   TAKEAWAY   ·   RESERVATIONS", x + w / 2, y + 194);

    ctx.fillStyle = "#d4a866";
    ctx.font = "italic 34px Georgia, serif";
    ctx.fillText("Please Wait to Be Seated", x + w / 2, y + 264);

    ctx.fillStyle = isEmi ? "#d6c5a9" : "#cfc4b4";
    ctx.font = "600 30px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("OPENING HOURS  ·  DAILY 10:30 – 22:30", x + w / 2, y + 344);
    ctx.fillStyle = "#a39887";
    ctx.font = "600 26px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("DELIVERING WOW, SHARING HAPPINESS", x + w / 2, y + 414);
  }

  // REGION 2 (1024..2048, 0..512): OUTDOOR ARTISANAL MENU BOARD
  {
    const x = 1024, y = 0, w = 1024, h = 512;
    ctx.fillStyle = isEmi ? "#14110e" : "#1c1917";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#d4a866";
    ctx.lineWidth = 6;
    ctx.strokeRect(x + 20, y + 20, w - 40, h - 40);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f7efe1";
    ctx.font = "600 42px Georgia, serif";
    ctx.fillText("WOOD-FIRED PIZZA & HOUSE-MADE CHEESE", x + w / 2, y + 76);

    ctx.fillStyle = "#d4a866";
    ctx.fillRect(x + 120, y + 114, w - 240, 2);

    const items = [
      ["Burrata Parma Ham Margherita", "268k"],
      ["4 Cheeses with Honey", "248k"],
      ["Salmon Miso Cream", "258k"],
      ["Crab Tomato Cream Spaghetti", "238k"],
      ["House-made Burrata Caprese", "188k"],
    ];
    ctx.font = "600 32px 'Segoe UI', Arial, sans-serif";
    items.forEach(([name, price], i) => {
      const ry = y + 168 + i * 62;
      ctx.textAlign = "left";
      ctx.fillStyle = "#f3ece1";
      ctx.fillText(name, x + 78, ry);
      ctx.textAlign = "right";
      ctx.fillStyle = "#e0b776";
      ctx.fillText(price, x + w - 78, ry);
    });
  }

  // REGION 3 (0..1024, 512..1024): RESERVATIONS & OPENING HOURS PLAQUE
  {
    const x = 0, y = 512, w = 1024, h = 512;
    ctx.fillStyle = isEmi ? "#e8decb" : "#f6f1e7";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#242e52";
    ctx.lineWidth = 10;
    ctx.strokeRect(x + 24, y + 24, w - 48, h - 48);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#242e52";
    ctx.font = "700 48px Georgia, serif";
    ctx.fillText("RESERVATIONS", x + w / 2, y + 108);

    ctx.fillStyle = "#8c6239";
    ctx.fillRect(x + 260, y + 150, w - 520, 4);

    ctx.fillStyle = "#2b2623";
    ctx.font = "700 36px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("PLEASE WAIT TO BE SEATED", x + w / 2, y + 224);

    ctx.fillStyle = "#4b433c";
    ctx.font = "600 32px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("DINE IN   ·   TAKEAWAY", x + w / 2, y + 292);

    ctx.fillStyle = "#242e52";
    ctx.font = "700 34px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("OPENING HOURS", x + w / 2, y + 368);
    ctx.fillStyle = "#3b3530";
    ctx.font = "600 32px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Monday – Sunday  ·  10:30 – 22:30", x + w / 2, y + 422);
  }

  // REGION 4 (1024..2048, 512..1024): ENTRANCE TRANSOM BANNER
  {
    const x = 1024, y = 512, w = 1024, h = 512;
    ctx.fillStyle = isEmi ? "#14110e" : "#1c1917";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#d4a866";
    ctx.fillRect(x, y + h - 18, w, 18);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f7efe1";
    ctx.font = "600 66px Georgia, serif";
    ctx.fillText("WELCOME TO PIZZA 4P'S", x + w / 2, y + 190);
    ctx.fillStyle = "#d4a866";
    ctx.font = "600 40px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("DINE IN  ·  TAKEAWAY  ·  RESERVATIONS", x + w / 2, y + 320);
  }
}
render(document.getElementById("albedo"), false);
render(document.getElementById("emissive"), true);
</script>
</body>
</html>`;

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1700, height: 1100 } });
  await page.setContent(html);
  await page.locator("#h_orig").screenshot({ path: resolve(logoDir, "logo-header.png"), omitBackground: true });
  await page.locator("#h_white").screenshot({ path: resolve(logoDir, "logo-header-white.png"), omitBackground: true });
  await page.locator("#m_orig").screenshot({ path: resolve(logoDir, "logo-mark.png"), omitBackground: true });
  await page.locator("#m_white").screenshot({ path: resolve(logoDir, "logo-mark-white.png"), omitBackground: true });

  await page.setContent(atlasHtml);
  const [alb, emi] = await page.evaluate(() => [
    document.getElementById("albedo").toDataURL("image/png"),
    document.getElementById("emissive").toDataURL("image/png"),
  ]);
  writeFileSync(resolve(outDir, "pizza4ps_atlas.png"), Buffer.from(alb.split(",")[1], "base64"));
  writeFileSync(resolve(outDir, "pizza4ps_emissive.png"), Buffer.from(emi.split(",")[1], "base64"));
  console.log("Rasterized official Pizza 4P's SVG logos and signage atlas!");
} finally {
  await browser.close();
}
