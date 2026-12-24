import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("../../src/fe/node_modules/@playwright/test");
const outDir = resolve("assets/blender");
const brandConfig = JSON.parse(
  readFileSync(resolve("src/fe/public/assets/brands/vinmec/brand.config.json"), "utf8"),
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
  ctx.fillStyle = isEmi ? "#000000" : "#f7fafc";
  ctx.fillRect(0, 0, 2048, 1024);

  // =========================================================================
  // REGION 1 (0..2048, 0..320): MAIN FASCIA ("VINMEC · INTERNATIONAL CLINIC")
  // =========================================================================
  {
    const h = 320;
    const bg = ctx.createLinearGradient(0, 0, 2048, 0);
    bg.addColorStop(0, isEmi ? "#00467a" : "#005a9c");
    bg.addColorStop(1, isEmi ? "#00355e" : "#00477d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 2048, h);

    // Vinmec gold architectural bottom accent line
    ctx.fillStyle = "#d49b2a";
    ctx.fillRect(0, h - 18, 2048, 18);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 118px 'Georgia', 'Times New Roman', serif";
    ctx.fillText("VINMEC", 1180, 114);

    ctx.fillStyle = "#f2cf7e";
    ctx.font = "800 54px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("INTERNATIONAL CLINIC", 1180, 226);
  }

  // =========================================================================
  // REGION 2 (0..1024, 320..520): PATIENT ENTRANCE TRANSOM
  // =========================================================================
  {
    const x = 0, y = 320, w = 1024, h = 200;
    ctx.fillStyle = isEmi ? "#003d6b" : "#005a9c";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#d49b2a";
    ctx.fillRect(x, y + h - 10, w, 10);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 38px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ENTRANCE  ·  RECEPTION  ·  EXIT", x + w / 2, y + 74);
    ctx.fillStyle = "#cfe8ff";
    ctx.font = "700 26px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("PATIENT REGISTRATION  ·  APPOINTMENT BOOKING", x + w / 2, y + 140);
  }

  // =========================================================================
  // REGION 3 (1024..2048, 320..520): CLINIC DEPARTMENTS HEADER
  // =========================================================================
  {
    const x = 1024, y = 320, w = 1024, h = 200;
    ctx.fillStyle = isEmi ? "#003d6b" : "#005a9c";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#d49b2a";
    ctx.fillRect(x, y, w, 10);
    ctx.fillRect(x, y + h - 10, w, 10);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 38px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("GENERAL CONSULTATION  ·  DENTAL CARE", x + w / 2, y + 74);
    ctx.fillStyle = "#f2cf7e";
    ctx.font = "700 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("HEALTH CHECK-UP  ·  LABORATORY  ·  PHARMACY", x + w / 2, y + 140);
  }

  // =========================================================================
  // REGION 4 (0..680, 520..1024): MEDICAL SERVICES & OPENING HOURS BOARD
  // =========================================================================
  {
    const x = 0, y = 520, w = 680, h = 504;
    ctx.fillStyle = isEmi ? "#eef5fc" : "#f8fbff";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#005a9c";
    ctx.fillRect(x, y, w, 86);
    ctx.fillStyle = "#d49b2a";
    ctx.fillRect(x, y + 86, w, 10);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 32px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("CLINIC SERVICES", x + w / 2, y + 44);

    const items = [
      "• General Consultation & Dental Care",
      "• Health Check-up & Laboratory",
      "• Pharmacy & Medical Records",
      "• Health Insurance & Payment Counter",
    ];
    ctx.textAlign = "left";
    ctx.fillStyle = "#003d6b";
    ctx.font = "700 27px 'Segoe UI', Arial, sans-serif";
    items.forEach((line, i) => {
      ctx.fillText(line, x + 36, y + 148 + i * 56);
    });

    rr(ctx, x + 36, y + 382, w - 72, 66, 12);
    ctx.fillStyle = "#005a9c";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 25px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("OPENING HOURS: " + CFG.openingHours.toUpperCase(), x + w / 2, y + 415);

    ctx.fillStyle = "#64748b";
    ctx.font = "600 18px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Educational Simulation · LifeLingo English Clinic", x + w / 2, y + 476);
  }

  // =========================================================================
  // REGION 5 (680..1360, 520..1024): HEALTH SCREENING & APPOINTMENTS POSTER
  // =========================================================================
  {
    const x = 680, y = 520, w = 680, h = 504;
    ctx.fillStyle = isEmi ? "#00467a" : "#005a9c";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#d49b2a";
    ctx.fillRect(x, y, w, 92);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 36px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("HEALTH CHECK-UP", x + w / 2, y + 46);

    rr(ctx, x + 48, y + 126, w - 96, 118, 16);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.fillStyle = "#005a9c";
    ctx.font = "900 34px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("APPOINTMENT BOOKING", x + w / 2, y + 170);
    ctx.fillStyle = "#0369a1";
    ctx.font = "700 24px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("RECEPTION  ·  PATIENT WAITING AREA", x + w / 2, y + 216);

    ctx.fillStyle = "#e0f2fe";
    ctx.font = "700 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Health Insurance & Payment Counter", x + w / 2, y + 318);
    ctx.fillStyle = "#f2cf7e";
    ctx.font = "800 26px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("VINMEC INTERNATIONAL CLINIC", x + w / 2, y + 418);
  }

  // =========================================================================
  // REGION 6 (1360..2048, 520..1024): PATIENT DROP-OFF & ACCESSIBLE SIGNAGE
  // =========================================================================
  {
    const x = 1360, y = 520, w = 688, h = 504;
    ctx.fillStyle = isEmi ? "#eef5fc" : "#ffffff";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#005a9c";
    ctx.fillRect(x, y, w, 96);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 36px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("PATIENT DROP-OFF", x + w / 2, y + 48);

    rr(ctx, x + 48, y + 132, w - 96, 110, 14);
    ctx.fillStyle = "#0284c7";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 32px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("ACCESSIBLE PARKING", x + w / 2, y + 170);
    ctx.font = "700 24px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("WHEELCHAIR RAMP & ASSISTANCE", x + w / 2, y + 214);

    ctx.fillStyle = "#003d6b";
    ctx.font = "800 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("• Patient Registration", x + w / 2, y + 312);
    ctx.fillText("• Medical Records & Insurance", x + w / 2, y + 368);
    ctx.fillStyle = "#d49b2a";
    ctx.font = "900 26px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("PLEASE SANITIZE HANDS", x + w / 2, y + 444);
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

writeFileSync(resolve(outDir, "vinmec_atlas.png"), Buffer.from(alb.split(",")[1], "base64"));
writeFileSync(resolve(outDir, "vinmec_emissive.png"), Buffer.from(emi.split(",")[1], "base64"));
console.log("Generated vinmec_atlas.png and vinmec_emissive.png");
