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

function render(canvas, isEmissive) {
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = isEmissive ? "#000000" : "#0a3668";
  ctx.fillRect(0, 0, 2048, 1024);

  // =========================================================================
  // REGION 1: MAIN FASCIA TEXT (0..2048, 0..358) -> UV v: 0.6504..1.0
  // Note: Left area (0..430) is clean white backing behind the separate 3D official iig-logo.png quad
  // =========================================================================
  {
    const h = 358;
    const bg = ctx.createLinearGradient(0, 0, 2048, 0);
    bg.addColorStop(0, isEmissive ? "#072040" : "#082e5c");
    bg.addColorStop(1, isEmissive ? "#0a2d58" : "#0b4280");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 2048, h);

    // Subtle architectural vertical divider lines
    if (!isEmissive) {
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 3;
      for (const sx of [512, 1024, 1536]) {
        ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, h - 24); ctx.stroke();
      }
    }

    // IIG brand tri-color architectural bottom accent bar (Green + Orange + Royal Blue)
    ctx.fillStyle = isEmissive ? "#3f8c30" : "#4e9f3d";
    ctx.fillRect(0, h - 22, 682, 22);
    ctx.fillStyle = isEmissive ? "#d96f16" : "#f4821f";
    ctx.fillRect(682, h - 22, 682, 22);
    ctx.fillStyle = isEmissive ? "#1565c0" : "#0a4a8a";
    ctx.fillRect(1364, h - 22, 684, 22);

    // Main Typography: IIG VIỆT NAM (with accurate Vietnamese accents!)
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#cfe8ff";
    ctx.shadowBlur = isEmissive ? 22 : 4;
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 132px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("IIG VIỆT NAM", 1185, 134);

    ctx.shadowBlur = isEmissive ? 12 : 0;
    ctx.fillStyle = isEmissive ? "#9ad4ff" : "#dceeff";
    ctx.font = "700 44px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ENGLISH TESTING CENTER  ·  TOEIC  ·  TOEFL  ·  MOS", 1185, 252);
    ctx.restore();
  }

  // =========================================================================
  // REGION 2: ENTRANCE TRANSOM SIGN (0..1024, 358..560)
  // =========================================================================
  {
    const x = 0, y = 358, w = 1024, h = 202;
    ctx.fillStyle = isEmissive ? "#07254a" : "#0a3b72";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#f4821f";
    ctx.fillRect(x, y + h - 10, w, 10);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 54px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ENTRANCE  ·  RECEPTION", x + w / 2, y + 76);
    ctx.fillStyle = "#b8dcff";
    ctx.font = "700 32px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("TEST REGISTRATION  ·  CANDIDATE SERVICES", x + w / 2, y + 142);
  }

  // =========================================================================
  // REGION 3: OPENING HOURS & INFO BOARD (0..1024, 560..1024)
  // =========================================================================
  {
    const x = 0, y = 560, w = 1024, h = 464;
    ctx.fillStyle = isEmissive ? "#d4e6f7" : "#f7fafd";
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = "#0a4a8a";
    ctx.fillRect(x, y, w, 92);
    ctx.fillStyle = "#4e9f3d";
    ctx.fillRect(x, y + 92, w / 2, 10);
    ctx.fillStyle = "#f4821f";
    ctx.fillRect(x + w / 2, y + 92, w / 2, 10);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 44px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("IIG VIETNAM  ·  INFORMATION", x + w / 2, y + 48);

    ctx.textAlign = "left";
    ctx.fillStyle = "#0a3668";
    ctx.font = "800 38px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("RECEPTION & TEST REGISTRATION", x + 56, y + 158);
    ctx.fillStyle = "#2b4560";
    ctx.font = "600 32px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("•  Candidate Check-in & ID Verification", x + 56, y + 216);
    ctx.fillText("•  TOEIC / TOEFL / MOS Registration", x + 56, y + 266);
    ctx.fillText("•  Score Reports & Candidate Services", x + 56, y + 316);

    rr(ctx, x + 52, y + 356, w - 104, 78, 16);
    ctx.fillStyle = "#0a4a8a";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 34px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("OPENING HOURS:  MON – SAT  08:00 – 17:30", x + w / 2, y + 396);
  }

  // =========================================================================
  // REGION 4: EXAM POSTER 1 — TOEIC (1024..1536, 358..1024)
  // (Top white box reserved for separate 3D official toeic.png Image Texture!)
  // =========================================================================
  {
    const x = 1024, y = 358, w = 512, h = 666;
    ctx.fillStyle = isEmissive ? "#d4e6f7" : "#ffffff";
    ctx.fillRect(x, y, w, h);

    // Header band
    ctx.fillStyle = "#0a4a8a";
    ctx.fillRect(x, y, w, 92);
    ctx.fillStyle = "#4e9f3d";
    ctx.fillRect(x, y + 92, w, 12);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 34px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ENGLISH TESTING", x + w / 2, y + 48);

    // Lower info panel (y + 340 .. y + h)
    ctx.fillStyle = isEmissive ? "#0c3563" : "#0a4a8a";
    ctx.fillRect(x, y + 348, w, h - 348);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 36px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("LISTENING & READING", x + w / 2, y + 414);
    ctx.fillText("SPEAKING & WRITING", x + w / 2, y + 464);

    rr(ctx, x + 48, y + 516, w - 96, 68, 16);
    ctx.fillStyle = "#f4821f";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 30px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("TEST REGISTRATION", x + w / 2, y + 552);

    ctx.fillStyle = "#b8dcff";
    ctx.font = "700 24px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("IIG VIETNAM TESTING CENTER", x + w / 2, y + 628);
  }

  // =========================================================================
  // REGION 5: EXAM POSTER 2 — TOEFL & MOS (1536..2048, 358..1024)
  // (Top white box reserved for separate 3D official toefl.png Image Texture!)
  // =========================================================================
  {
    const x = 1536, y = 358, w = 512, h = 666;
    ctx.fillStyle = isEmissive ? "#d4e6f7" : "#ffffff";
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = "#0a4a8a";
    ctx.fillRect(x, y, w, 92);
    ctx.fillStyle = "#f4821f";
    ctx.fillRect(x, y + 92, w, 12);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 32px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("GLOBAL PROGRAMS", x + w / 2, y + 48);

    ctx.fillStyle = isEmissive ? "#0c3563" : "#0a4a8a";
    ctx.fillRect(x, y + 348, w, h - 348);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 36px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("TOEFL iBT  ·  MOS", x + w / 2, y + 414);
    ctx.fillStyle = "#cfe8ff";
    ctx.font = "700 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ACADEMIC & OFFICE SKILLS", x + w / 2, y + 464);

    rr(ctx, x + 48, y + 516, w - 96, 68, 16);
    ctx.fillStyle = "#4e9f3d";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 30px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("CANDIDATE SERVICES", x + w / 2, y + 552);

    ctx.fillStyle = "#b8dcff";
    ctx.font = "700 24px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("IIG VIETNAM · RECEPTION", x + w / 2, y + 628);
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

writeFileSync(resolve(outDir, "iig_signage_atlas.png"), Buffer.from(albedoUrl.split(",")[1], "base64"));
writeFileSync(resolve(outDir, "iig_signage_emissive.png"), Buffer.from(emissiveUrl.split(",")[1], "base64"));
console.log("Generated iig_signage_atlas.png and iig_signage_emissive.png");
