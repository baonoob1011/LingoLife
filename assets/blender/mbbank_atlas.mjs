import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("../../src/fe/node_modules/@playwright/test");
const outDir = resolve("assets/blender");

const html = `<!doctype html>
<html>
<body style="margin:0;background:#000">
<canvas id="albedo" width="2048" height="1024"></canvas>
<canvas id="emissive" width="2048" height="1024"></canvas>
<script>
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function render(canvas, isEmi) {
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = isEmi ? "#000000" : "#0b1e78";
  ctx.fillRect(0, 0, 2048, 1024);

  // =========================================================================
  // REGION 1 (0..2048, 0..340): MAIN FASCIA RIGHT TEXT ("MB BANK · BANKING SERVICES")
  // Note: Left side of fascia hosts the separate 3D official unmodified mb-logo.png quad!
  // =========================================================================
  {
    const h = 340;
    const bg = ctx.createLinearGradient(0, 0, 2048, 0);
    bg.addColorStop(0, isEmi ? "#0c1c70" : "#102390");
    bg.addColorStop(1, isEmi ? "#102699" : "#141ed2");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 2048, h);

    // Subtle red MB accent bar along bottom
    ctx.fillStyle = isEmi ? "#d61832" : "#e51937";
    ctx.fillRect(0, h - 18, 2048, 18);

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#99b8ff";
    ctx.shadowBlur = isEmi ? 22 : 4;
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 132px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("MB BANK", 1260, 128);

    ctx.shadowBlur = isEmi ? 10 : 0;
    ctx.fillStyle = "#dbeafe";
    ctx.font = "700 42px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("BANKING SERVICES  ·  PERSONAL & BUSINESS", 1260, 240);
    ctx.restore();
  }

  // =========================================================================
  // REGION 2 (0..1024, 340..540): ENTRANCE TRANSOM ("WELCOME · CUSTOMER SERVICE")
  // =========================================================================
  {
    const x = 0, y = 340, w = 1024, h = 200;
    ctx.fillStyle = isEmi ? "#0d1f7a" : "#122699";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#e51937";
    ctx.fillRect(x, y + h - 10, w, 10);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 54px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("WELCOME  ·  MB BANK", x + w / 2, y + 74);
    ctx.fillStyle = "#bfdbfe";
    ctx.font = "700 32px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("CUSTOMER SERVICE  ·  CURRENCY EXCHANGE", x + w / 2, y + 140);
  }

  // =========================================================================
  // REGION 3 (1024..2048, 340..540): ATM 24/7 ILLUMINATED HEADER
  // =========================================================================
  {
    const x = 1024, y = 340, w = 1024, h = 200;
    ctx.fillStyle = isEmi ? "#102499" : "#141ed2";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = "#e51937";
    ctx.fillRect(x, y + h - 12, w, 12);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 84px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ATM  24/7", x + w / 2, y + 84);
    ctx.fillStyle = "#dbeafe";
    ctx.font = "700 30px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("CASH WITHDRAWAL  ·  DEPOSIT  ·  TRANSFER", x + w / 2, y + 154);
  }

  // =========================================================================
  // REGION 4 (0..680, 540..1024): BANKING SERVICES POSTER
  // =========================================================================
  {
    const x = 0, y = 540, w = 680, h = 484;
    ctx.fillStyle = isEmi ? "#d6e4ff" : "#f8faff";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#141ed2";
    ctx.fillRect(x, y, w, 92);
    ctx.fillStyle = "#e51937";
    ctx.fillRect(x, y + 92, w, 10);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 36px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("BANKING SERVICES", x + w / 2, y + 48);

    ctx.textAlign = "left";
    ctx.fillStyle = "#0f1e6b";
    ctx.font = "800 34px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("•  Personal Banking", x + 52, y + 162);
    ctx.fillText("•  Business Banking", x + 52, y + 224);
    ctx.fillText("•  Currency Exchange", x + 52, y + 286);
    ctx.fillText("•  Customer Service", x + 52, y + 348);

    rr(ctx, x + 44, y + 392, w - 88, 64, 14);
    ctx.fillStyle = "#141ed2";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("OPENING HOURS: MON–FRI 08:00–17:00", x + w / 2, y + 425);
  }

  // =========================================================================
  // REGION 5 (680..1360, 540..1024): ATM DISPLAY SCREEN UI
  // =========================================================================
  {
    const x = 680, y = 540, w = 680, h = 484;
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, isEmi ? "#1435c0" : "#141ed2");
    g.addColorStop(1, isEmi ? "#0a1d78" : "#0b1963");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 42px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("WELCOME TO MB ATM", x + w / 2, y + 72);
    ctx.fillStyle = "#93c5fd";
    ctx.font = "600 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Please insert your card", x + w / 2, y + 124);

    const btns = ["CASH WITHDRAWAL", "BALANCE INQUIRY", "FUND TRANSFER", "ENGLISH / TIẾNG VIỆT"];
    btns.forEach((b, i) => {
      const bx = x + 44 + (i % 2) * 304;
      const by = y + 188 + Math.floor(i / 2) * 124;
      rr(ctx, bx, by, 288, 86, 14);
      ctx.fillStyle = i === 3 ? "#e51937" : "#ffffff";
      ctx.fill();
      ctx.fillStyle = i === 3 ? "#ffffff" : "#102390";
      ctx.font = "800 22px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(b, bx + 144, by + 44);
    });
  }

  // =========================================================================
  // REGION 6 (1360..2048, 540..1024): CURRENCY EXCHANGE & HOURS WINDOW DECAL
  // =========================================================================
  {
    const x = 1360, y = 540, w = 688, h = 484;
    ctx.fillStyle = isEmi ? "#d6e4ff" : "#ffffff";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#141ed2";
    ctx.fillRect(x, y, w, 92);
    ctx.fillStyle = "#e51937";
    ctx.fillRect(x, y + 92, w, 10);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 34px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("CURRENCY EXCHANGE", x + w / 2, y + 48);

    const rates = [
      ["USD", "25,200", "25,450"],
      ["EUR", "27,100", "27,850"],
      ["GBP", "31,800", "32,600"],
      ["JPY", "162", "170"],
    ];
    ctx.font = "700 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillStyle = "#64748b";
    ctx.textAlign = "left"; ctx.fillText("CCY", x + 56, y + 146);
    ctx.textAlign = "center"; ctx.fillText("BUY", x + 340, y + 146);
    ctx.textAlign = "right"; ctx.fillText("SELL", x + w - 56, y + 146);

    rates.forEach(([c, buy, sell], i) => {
      const ry = y + 206 + i * 54;
      ctx.fillStyle = "#0f1e6b";
      ctx.textAlign = "left"; ctx.fillText(c, x + 56, ry);
      ctx.fillStyle = "#15803d";
      ctx.textAlign = "center"; ctx.fillText(buy, x + 340, ry);
      ctx.fillStyle = "#141ed2";
      ctx.textAlign = "right"; ctx.fillText(sell, x + w - 56, ry);
    });

    ctx.fillStyle = "#0f1e6b";
    ctx.textAlign = "center";
    ctx.font = "700 24px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ATM 24/7  ·  DIGITAL BANKING", x + w / 2, y + 444);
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

writeFileSync(resolve(outDir, "mbbank_atlas.png"), Buffer.from(alb.split(",")[1], "base64"));
writeFileSync(resolve(outDir, "mbbank_emissive.png"), Buffer.from(emi.split(",")[1], "base64"));
console.log("Generated mbbank_atlas.png and mbbank_emissive.png");
