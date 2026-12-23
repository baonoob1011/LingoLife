import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("../../src/fe/node_modules/@playwright/test");
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const outDir = resolve("assets/blender");

const html = `<!doctype html>
<html>
<body style="margin:0;background:#000">
<canvas id="albedo" width="2048" height="1024"></canvas>
<canvas id="emissive" width="2048" height="1024"></canvas>
<script>
function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function render(canvas, isEmissive) {
  const ctx = canvas.getContext("2d");
  const W = 2048, H = 1024;
  ctx.fillStyle = isEmissive ? "#000000" : "#0b192c";
  ctx.fillRect(0, 0, W, H);

  // =========================================================================
  // REGION 1: MAIN FASCIA SIGN (0..2048, 0..358) -> UV v: 0.65..1.0
  // =========================================================================
  {
    const x = 0, y = 0, w = 2048, h = 358;
    if (!isEmissive) {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#0b1626");
      bg.addColorStop(0.55, "#0f2038");
      bg.addColorStop(1, "#091322");
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
    }

    // Subtle dark panel seams
    if (!isEmissive) {
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 3;
      for (const sx of [512, 1024, 1536]) {
        ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, h - 18); ctx.stroke();
      }
    }

    // Glowing cyan-blue bracket bars (left & right)
    ctx.save();
    ctx.shadowColor = "#00c8ff";
    ctx.shadowBlur = isEmissive ? 28 : 16;
    ctx.fillStyle = isEmissive ? "#38dcff" : "#18c8ff";
    // Left bracket: top horizontal + left vertical drop
    ctx.fillRect(46, 48, 610, 34);
    ctx.fillRect(46, 48, 36, 178);
    // Right bracket: top horizontal + right vertical drop
    ctx.fillRect(w - 46 - 610, 48, 610, 34);
    ctx.fillRect(w - 46 - 36, 48, 36, 178);
    // Inner bright core
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#c8f6ff";
    ctx.fillRect(54, 56, 594, 16);
    ctx.fillRect(54, 56, 18, 162);
    ctx.fillRect(w - 54 - 594, 56, 594, 16);
    ctx.fillRect(w - 54 - 18, 56, 18, 162);
    ctx.restore();

    // Sub-brand labels
    ctx.save();
    ctx.font = "700 44px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#9beeff";
    ctx.shadowBlur = isEmissive ? 12 : 4;
    ctx.fillStyle = "#ffffff";
    ctx.fillText("Lifestyle Platform", 365, 168);
    ctx.fillText("Convenience Store", w - 365, 168);
    ctx.restore();

    // Main GS25 Logo (centered, huge & razor sharp)
    ctx.save();
    ctx.font = "900 228px 'Arial Black', 'Segoe UI', sans-serif";
    ctx.textBaseline = "middle";
    const gsW = ctx.measureText("GS").width;
    const n25W = ctx.measureText("25").width;
    const totalW = gsW + n25W + 10;
    const startX = (w - totalW) / 2;

    ctx.textAlign = "left";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = isEmissive ? 34 : 10;
    ctx.fillStyle = "#ffffff";
    ctx.fillText("GS", startX, 174);

    ctx.shadowColor = "#00c8ff";
    ctx.shadowBlur = isEmissive ? 36 : 14;
    ctx.fillStyle = isEmissive ? "#4ce2ff" : "#1acaff";
    ctx.fillText("25", startX + gsW + 10, 174);
    ctx.restore();

    // Signature GS25 Orange accent bar at bottom of fascia
    ctx.save();
    ctx.fillStyle = isEmissive ? "#ff7b1c" : "#ff6b00";
    ctx.fillRect(0, h - 22, w, 22);
    ctx.fillStyle = "#0072ce";
    ctx.fillRect(0, h - 30, w, 8);
    ctx.restore();
  }

  // =========================================================================
  // REGION 2: CIRCULAR HANGING GS25 SIGN (0..512, 358..870)
  // =========================================================================
  {
    const cx = 256, cy = 614, r = 218;
    if (!isEmissive) {
      ctx.fillStyle = "#081426";
      ctx.fillRect(0, 358, 512, 512);
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = isEmissive ? "#061529" : "#0b1d36";
    ctx.fill();
    ctx.lineWidth = 14;
    ctx.strokeStyle = "#1acaff";
    ctx.shadowColor = "#00c8ff";
    ctx.shadowBlur = isEmissive ? 22 : 8;
    ctx.stroke();

    ctx.font = "900 132px 'Arial Black', 'Segoe UI', sans-serif";
    ctx.textBaseline = "middle";
    const gsW = ctx.measureText("GS").width;
    const n25W = ctx.measureText("25").width;
    const sx = cx - (gsW + n25W + 4) / 2;
    ctx.textAlign = "left";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = isEmissive ? 18 : 4;
    ctx.fillStyle = "#ffffff";
    ctx.fillText("GS", sx, cy + 4);
    ctx.shadowColor = "#00c8ff";
    ctx.fillStyle = "#26d4ff";
    ctx.fillText("25", sx + gsW + 4, cy + 4);
    ctx.restore();
  }

  // =========================================================================
  // REGION 3: CAFE25 WINDOW BADGE (512..1024, 358..614)
  // =========================================================================
  {
    const x = 512, y = 358, w = 512, h = 256;
    ctx.save();
    drawRoundRect(ctx, x + 24, y + 34, w - 48, h - 68, 86);
    ctx.fillStyle = isEmissive ? "#dff4ff" : "#ffffff";
    ctx.fill();
    ctx.lineWidth = 12;
    ctx.strokeStyle = "#005baa";
    ctx.stroke();

    ctx.font = "900 84px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#0b2a55";
    ctx.fillText("CAFE 25", x + w / 2, y + h / 2 - 8);
    ctx.font = "700 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillStyle = "#ff6b00";
    ctx.fillText("FRESH BREWED COFFEE", x + w / 2, y + h / 2 + 50);
    ctx.restore();
  }

  // =========================================================================
  // REGION 4: OPEN 24 HOURS SIGN (512..1024, 614..870)
  // =========================================================================
  {
    const x = 512, y = 614, w = 512, h = 256;
    ctx.save();
    drawRoundRect(ctx, x + 22, y + 22, w - 44, h - 44, 28);
    ctx.fillStyle = isEmissive ? "#0a2a52" : "#005baa";
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#26d4ff";
    ctx.shadowColor = "#00c8ff";
    ctx.shadowBlur = isEmissive ? 18 : 6;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 96px 'Arial Black', 'Segoe UI', sans-serif";
    ctx.fillText("OPEN", x + w / 2, y + 108);
    ctx.shadowColor = "#ff6b00";
    ctx.fillStyle = "#ff8528";
    ctx.font = "800 46px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("24 HOURS", x + w / 2, y + 188);
    ctx.restore();
  }

  // =========================================================================
  // REGION 5: PROMO POSTER 1 (1024..1536, 358..870)
  // =========================================================================
  {
    const x = 1024, y = 358, w = 512, h = 512;
    ctx.save();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, isEmissive ? "#004e98" : "#0072ce");
    g.addColorStop(1, isEmissive ? "#002a54" : "#004a99");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    // Orange top ribbon
    ctx.fillStyle = isEmissive ? "#d95b00" : "#ff6b00";
    ctx.fillRect(x, y, w, 92);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 44px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("GS25 MEGA DEAL", x + w / 2, y + 48);

    // Big 1+1 badge
    drawRoundRect(ctx, x + 76, y + 122, w - 152, 166, 26);
    ctx.fillStyle = isEmissive ? "#d8efff" : "#ffffff";
    ctx.fill();
    ctx.fillStyle = "#ff6b00";
    ctx.font = "900 124px 'Arial Black', sans-serif";
    ctx.fillText("1+1", x + w / 2, y + 212);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 38px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("COLD DRINKS", x + w / 2, y + 344);
    ctx.fillStyle = "#6ce5ff";
    ctx.font = "700 34px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("& SNACK COMBOS", x + w / 2, y + 394);

    // Footer bar
    ctx.fillStyle = "#081b36";
    ctx.fillRect(x, y + h - 68, w, 68);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 36px 'Arial Black', sans-serif";
    ctx.fillText("GS25 · EVERYDAY", x + w / 2, y + h - 34);
    ctx.restore();
  }

  // =========================================================================
  // REGION 6: PROMO POSTER 2 (1536..2048, 358..870)
  // =========================================================================
  {
    const x = 1536, y = 358, w = 512, h = 512;
    ctx.save();
    ctx.fillStyle = isEmissive ? "#d8ecff" : "#f7fbff";
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = "#0072ce";
    ctx.fillRect(x, y, w, 108);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 44px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("FRESH TO GO", x + w / 2, y + 54);

    // Stylized triangle kimbap & cup icons
    ctx.fillStyle = "#162a3e";
    ctx.beginPath();
    ctx.moveTo(x + 150, y + 155);
    ctx.lineTo(x + 84, y + 275);
    ctx.lineTo(x + 216, y + 275);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x + 136, y + 205, 28, 52);

    // Ramen cup
    ctx.fillStyle = "#ff6b00";
    drawRoundRect(ctx, x + 286, y + 168, 132, 108, 16);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x + 278, y + 158, 148, 18);

    ctx.fillStyle = "#0b2a55";
    ctx.font = "800 38px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("KIMBAP & RAMEN", x + w / 2, y + 340);
    ctx.fillStyle = "#ff6b00";
    ctx.font = "800 34px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("READY 24 / 7", x + w / 2, y + 392);

    ctx.fillStyle = "#0072ce";
    ctx.fillRect(x, y + h - 68, w, 68);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 36px 'Arial Black', sans-serif";
    ctx.fillText("CAFE25 · GS25", x + w / 2, y + h - 34);
    ctx.restore();
  }

  // =========================================================================
  // REGION 7: LOWER GLASS BLUE FROSTING BAND (0..2048, 870..1024)
  // =========================================================================
  {
    const x = 0, y = 870, w = 2048, h = 154;
    ctx.save();
    const g = ctx.createLinearGradient(0, y, w, y + h);
    g.addColorStop(0, isEmissive ? "#073466" : "#0b66c3");
    g.addColorStop(0.5, isEmissive ? "#0b4b8c" : "#1586e6");
    g.addColorStop(1, isEmissive ? "#073466" : "#0b66c3");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    // Subtle geometric circles
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    for (let i = 0; i < 32; i++) {
      ctx.beginPath();
      ctx.arc(40 + i * 64, y + 40 + (i % 3) * 34, 18 + (i % 4) * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Orange top hairline
    ctx.fillStyle = "#ff6b00";
    ctx.fillRect(0, y, w, 8);
    // Repeating GS25 watermark
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "900 48px 'Arial Black', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 4; i++) {
      ctx.fillText("GS25", 256 + i * 512, y + 84);
    }
    ctx.restore();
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
const [albedoUrl, emissiveUrl] = await page.evaluate(() => [
  document.getElementById("albedo").toDataURL("image/png"),
  document.getElementById("emissive").toDataURL("image/png"),
]);
await browser.close();

writeFileSync(
  resolve(outDir, "gs25_atlas.png"),
  Buffer.from(albedoUrl.split(",")[1], "base64"),
);
writeFileSync(
  resolve(outDir, "gs25_emissive.png"),
  Buffer.from(emissiveUrl.split(",")[1], "base64"),
);
console.log("Generated gs25_atlas.png and gs25_emissive.png");
