import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("../../src/fe/node_modules/@playwright/test");
const outDir = resolve("assets/blender");
const brandConfig = JSON.parse(
  readFileSync(resolve("src/fe/public/assets/brands/bhx/brand.config.json"), "utf8"),
);

const html = `<!doctype html>
<html>
<body style="margin:0;background:#000">
<canvas id="albedo" width="2048" height="1024"></canvas>
<canvas id="emissive" width="2048" height="1024"></canvas>
<script>
const CFG = ${JSON.stringify(brandConfig)};
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function render(canvas, isEmi) {
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = isEmi ? "#000000" : "#008848";
  ctx.fillRect(0, 0, 2048, 1024);

  // =========================================================================
  // REGION 1 (0..2048, 0..240): SUB-FASCIA WEBSITE & SUPERMARKET BANNER
  // =========================================================================
  {
    const h = 240;
    ctx.fillStyle = isEmi ? "#005c30" : "#006b38";
    ctx.fillRect(0, 0, 2048, h);
    ctx.fillStyle = "#ffd400";
    ctx.fillRect(0, 0, 2048, 14);
    ctx.fillRect(0, h - 14, 2048, 14);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffd400";
    ctx.font = "900 66px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("bachhoaxanh.com   ·   FRESH FOOD & SUPERMARKET", 1024, 92);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 40px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("FRESH VEGETABLES  ·  FRESH FRUITS  ·  FRESH MEAT  ·  SEAFOOD  ·  DAIRY PRODUCTS", 1024, 174);
  }

  // =========================================================================
  // REGION 2 (0..1024, 240..460): ENTRANCE TRANSOM
  // =========================================================================
  {
    const x = 0, y = 240, w = 1024, h = 220;
    ctx.fillStyle = isEmi ? "#006434" : "#008848";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#ffd400";
    ctx.fillRect(x, y + h - 12, w, 12);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffd400";
    ctx.font = "900 46px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ENTRANCE   ·   EXIT   ·   CHECKOUT", x + w / 2, y + 78);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 32px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("SHOPPING BASKETS  ·  OPEN DAILY 06:30–21:30", x + w / 2, y + 152);
  }

  // =========================================================================
  // REGION 3 (1024..2048, 240..460): DEPARTMENT CATEGORIES BANNER
  // =========================================================================
  {
    const x = 1024, y = 240, w = 1024, h = 220;
    ctx.fillStyle = isEmi ? "#005c30" : "#006b38";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#ffd400";
    ctx.fillRect(x, y, w, 12);
    ctx.fillRect(x, y + h - 12, w, 12);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffd400";
    ctx.font = "900 44px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("FROZEN FOOD  ·  BEVERAGES", x + w / 2, y + 78);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 34px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("HOUSEHOLD PRODUCTS  ·  SPECIAL OFFERS", x + w / 2, y + 150);
  }

  // =========================================================================
  // REGION 4 (0..680, 460..1024): FRESH VEGETABLES PRICE BOARD
  // =========================================================================
  {
    const x = 0, y = 460, w = 680, h = 564;
    ctx.fillStyle = isEmi ? "#f5faec" : "#fbfff6";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#008848";
    ctx.fillRect(x, y, w, 98);
    ctx.fillStyle = "#ffd400";
    ctx.fillRect(x, y + 98, w, 14);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffd400";
    ctx.font = "900 40px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("FRESH VEGETABLES", x + w / 2, y + 50);

    CFG.simulatedPrices.vegetables.forEach((item, i) => {
      const ry = y + 162 + i * 68;
      ctx.textAlign = "left";
      ctx.fillStyle = "#005a2d";
      ctx.font = "800 31px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("• " + item.en, x + 38, ry);
      ctx.textAlign = "right";
      ctx.fillStyle = "#d9381e";
      ctx.font = "900 31px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(item.price, x + w - 38, ry);
    });

    rr(ctx, x + 36, y + 488, w - 72, 56, 12);
    ctx.fillStyle = "#ffd400";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#005a2d";
    ctx.font = "900 26px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("SPECIAL OFFERS · FRESH DAILY", x + w / 2, y + 516);
  }

  // =========================================================================
  // REGION 5 (680..1360, 460..1024): FRESH FRUITS PRICE BOARD
  // =========================================================================
  {
    const x = 680, y = 460, w = 680, h = 564;
    ctx.fillStyle = isEmi ? "#fffbe8" : "#fffdf2";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#008848";
    ctx.fillRect(x, y, w, 98);
    ctx.fillStyle = "#ffd400";
    ctx.fillRect(x, y + 98, w, 14);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffd400";
    ctx.font = "900 40px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("FRESH FRUITS", x + w / 2, y + 50);

    CFG.simulatedPrices.fruits.forEach((item, i) => {
      const ry = y + 162 + i * 68;
      ctx.textAlign = "left";
      ctx.fillStyle = "#005a2d";
      ctx.font = "800 31px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("• " + item.en, x + 38, ry);
      ctx.textAlign = "right";
      ctx.fillStyle = "#d9381e";
      ctx.font = "900 31px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(item.price, x + w - 38, ry);
    });

    rr(ctx, x + 36, y + 488, w - 72, 56, 12);
    ctx.fillStyle = "#008848";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd400";
    ctx.font = "900 26px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("SWEET & RIPE · bachhoaxanh.com", x + w / 2, y + 516);
  }

  // =========================================================================
  // REGION 6 (1360..2048, 460..1024): PROMOTIONAL SUPERMARKET POSTER
  // =========================================================================
  {
    const x = 1360, y = 460, w = 688, h = 564;
    ctx.fillStyle = isEmi ? "#006434" : "#008848";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#ffd400";
    ctx.fillRect(x, y, w, 108);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#005a2d";
    ctx.font = "900 46px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("SPECIAL OFFERS", x + w / 2, y + 54);

    const pills = [
      "FRESH MEAT & SEAFOOD",
      "DAIRY & FROZEN FOOD",
      "BEVERAGES & HOUSEHOLD",
    ];
    pills.forEach((p, i) => {
      const py = y + 150 + i * 102;
      rr(ctx, x + 46, py, w - 92, 76, 16);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.fillStyle = "#006b38";
      ctx.font = "900 30px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(p, x + w / 2, py + 38);
    });

    ctx.fillStyle = "#ffd400";
    ctx.font = "900 34px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("BÁCH HÓA XANH · bachhoaxanh.com", x + w / 2, y + 506);
  }
}

render(document.getElementById("albedo"), false);
render(document.getElementById("emissive"), true);
</script>
</body>
</html>`;

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
await page.setContent(html);
const [alb, emi] = await page.evaluate(() => [
  document.getElementById("albedo").toDataURL("image/png"),
  document.getElementById("emissive").toDataURL("image/png"),
]);
await browser.close();

writeFileSync(resolve(outDir, "bhx_atlas.png"), Buffer.from(alb.split(",")[1], "base64"));
writeFileSync(resolve(outDir, "bhx_emissive.png"), Buffer.from(emi.split(",")[1], "base64"));
console.log("Generated bhx_atlas.png and bhx_emissive.png");
