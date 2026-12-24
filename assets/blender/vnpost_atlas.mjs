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
  ctx.fillStyle = isEmi ? "#000000" : "#f5a800";
  ctx.fillRect(0, 0, 2048, 1024);

  // =========================================================================
  // REGION 1 (0..2048, 0..340): MAIN FASCIA TEXT ("VIETNAM POST · BƯU ĐIỆN VIỆT NAM")
  // =========================================================================
  {
    const h = 340;
    const bg = ctx.createLinearGradient(0, 0, 2048, 0);
    bg.addColorStop(0, isEmi ? "#d68d00" : "#f9ae16");
    bg.addColorStop(1, isEmi ? "#c98200" : "#f5a000");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 2048, h);

    // Signature Vietnam Post royal blue bottom bar
    ctx.fillStyle = isEmi ? "#003d75" : "#004b8d";
    ctx.fillRect(0, h - 24, 2048, 24);

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = isEmi ? "#003566" : "#004b8d";
    ctx.font = "900 120px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("VIETNAM POST", 1230, 118);

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#003566";
    ctx.shadowBlur = isEmi ? 8 : 2;
    ctx.font = "800 54px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("BƯU ĐIỆN VIỆT NAM  ·  POSTAL SERVICES", 1230, 236);
    ctx.restore();
  }

  // =========================================================================
  // REGION 2 (0..1024, 340..540): ENTRANCE TRANSOM ("PICK-UP · DROP-OFF · CUSTOMER SERVICE")
  // =========================================================================
  {
    const x = 0, y = 340, w = 1024, h = 200;
    ctx.fillStyle = isEmi ? "#003a70" : "#004b8d";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#f9ae16";
    ctx.fillRect(x, y + h - 12, w, 12);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 36px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("CUSTOMER SERVICE  ·  TAKE A QUEUE NUMBER", x + w / 2, y + 74);
    ctx.fillStyle = "#ffe082";
    ctx.font = "700 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("PICK-UP COUNTER   ·   DROP-OFF COUNTER", x + w / 2, y + 140);
  }

  // =========================================================================
  // REGION 3 (1024..2048, 340..540): PARCEL COLLECTION LOCKERS & DROP-OFF HEADER
  // =========================================================================
  {
    const x = 1024, y = 340, w = 1024, h = 200;
    ctx.fillStyle = isEmi ? "#003a70" : "#004b8d";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#f9ae16";
    ctx.fillRect(x, y, w, 12);
    ctx.fillRect(x, y + h - 12, w, 12);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 58px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("PARCEL DROP-OFF & LOCKERS", x + w / 2, y + 84);
    ctx.fillStyle = "#ffe082";
    ctx.font = "700 30px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("SEND A PARCEL   ·   PARCEL COLLECTION 24/7", x + w / 2, y + 150);
  }

  // =========================================================================
  // REGION 4 (0..680, 540..1024): POSTAL SERVICES & OPENING HOURS BOARD
  // =========================================================================
  {
    const x = 0, y = 540, w = 680, h = 484;
    ctx.fillStyle = isEmi ? "#fff3d6" : "#fffcf5";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#004b8d";
    ctx.fillRect(x, y, w, 90);
    ctx.fillStyle = "#f9ae16";
    ctx.fillRect(x, y + 90, w, 12);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 36px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("POSTAL SERVICES", x + w / 2, y + 46);

    ctx.textAlign = "left";
    ctx.fillStyle = "#003b73";
    ctx.font = "800 33px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("•  Send a Parcel", x + 50, y + 156);
    ctx.fillText("•  Express Delivery", x + 50, y + 212);
    ctx.fillText("•  International Shipping", x + 50, y + 268);
    ctx.fillText("•  Shipping Supplies", x + 50, y + 324);

    rr(ctx, x + 42, y + 382, w - 84, 70, 14);
    ctx.fillStyle = "#004b8d";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe082";
    ctx.font = "800 26px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("OPENING HOURS: MON–SAT 07:30–18:00", x + w / 2, y + 418);
  }

  // =========================================================================
  // REGION 5 (680..1360, 540..1024): PACKAGE TRACKING & EXPRESS POSTER
  // =========================================================================
  {
    const x = 680, y = 540, w = 680, h = 484;
    ctx.fillStyle = isEmi ? "#003b73" : "#004b8d";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#f9ae16";
    ctx.fillRect(x, y, w, 96);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#003566";
    ctx.font = "900 38px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("EXPRESS DELIVERY", x + w / 2, y + 48);

    rr(ctx, x + 54, y + 132, w - 108, 128, 18);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.fillStyle = "#004b8d";
    ctx.font = "900 40px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("PACKAGE TRACKING", x + w / 2, y + 180);
    ctx.fillStyle = "#d97706";
    ctx.font = "700 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("EMS  ·  DOMESTIC  ·  GLOBAL", x + w / 2, y + 228);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 30px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Track parcels online 24/7", x + w / 2, y + 324);
    ctx.fillStyle = "#ffe082";
    ctx.font = "800 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("VIETNAM POST · BƯU ĐIỆN VIỆT NAM", x + w / 2, y + 412);
  }

  // =========================================================================
  // REGION 6 (1360..2048, 540..1024): LOCKER KIOSK SCREEN UI
  // =========================================================================
  {
    const x = 1360, y = 540, w = 688, h = 484;
    ctx.fillStyle = isEmi ? "#003a70" : "#004b8d";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#f9ae16";
    ctx.fillRect(x, y, w, 76);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#003566";
    ctx.font = "900 36px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("PARCEL COLLECTION", x + w / 2, y + 38);

    const btns = ["DROP OFF PARCEL", "PICK UP PARCEL", "SCAN BARCODE", "TRACK PACKAGE"];
    btns.forEach((b, i) => {
      const bx = x + 44 + (i % 2) * 308;
      const by = y + 132 + Math.floor(i / 2) * 140;
      rr(ctx, bx, by, 290, 96, 14);
      ctx.fillStyle = i === 0 ? "#f9ae16" : "#ffffff";
      ctx.fill();
      ctx.fillStyle = "#003566";
      ctx.font = "800 24px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(b, bx + 145, by + 48);
    });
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

writeFileSync(resolve(outDir, "vnpost_atlas.png"), Buffer.from(alb.split(",")[1], "base64"));
writeFileSync(resolve(outDir, "vnpost_emissive.png"), Buffer.from(emi.split(",")[1], "base64"));
console.log("Generated vnpost_atlas.png and vnpost_emissive.png");
