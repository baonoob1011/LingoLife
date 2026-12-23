import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/xanhsm");
const logoDir = path.join(brandDir, "logo");
const texDir = path.join(brandDir, "textures");
const pubDir = path.resolve("src/fe/public/assets/brands/xanhsm");
const pubLogoDir = path.join(pubDir, "logo");
const pubTexDir = path.join(pubDir, "textures");

for (const dir of [logoDir, texDir, pubLogoDir, pubTexDir]) {
  mkdirSync(dir, { recursive: true });
}

const xanhsmSvg = readFileSync(path.join(logoDir, "xanhsm.svg"), "utf8");
const vinfastSvg = readFileSync(path.join(logoDir, "vinfast-v.svg"), "utf8");

copyFileSync(path.join(logoDir, "xanhsm.svg"), path.join(pubLogoDir, "xanhsm.svg"));
copyFileSync(path.join(logoDir, "vinfast-v.svg"), path.join(pubLogoDir, "vinfast-v.svg"));
copyFileSync(
  path.join(brandDir, "brand.config.json"),
  path.join(pubDir, "brand.config.json"),
);

// White-on-cyan official livery version: preserves exact original SVG paths & #FBCD48 gold, swaps #28BDBF fill to #FFFFFF for door legibility
const xanhsmWhiteSvg = xanhsmSvg.replaceAll('fill="#28BDBF"', 'fill="#FFFFFF"');

const xanhsmDataUri = `data:image/svg+xml;base64,${Buffer.from(xanhsmSvg, "utf8").toString("base64")}`;
const xanhsmWhiteUri = `data:image/svg+xml;base64,${Buffer.from(xanhsmWhiteSvg, "utf8").toString("base64")}`;
const vinfastDataUri = `data:image/svg+xml;base64,${Buffer.from(vinfastSvg, "utf8").toString("base64")}`;

// 1. Side Door Branding Decal (1024x320, transparent PNG) — authentic white+gold Xanh SM logo + hotline
const sideDoorHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:320px;background:transparent;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;">
  <img src="${xanhsmWhiteUri}" style="height:178px;width:auto;display:block;filter:drop-shadow(0 3px 6px rgba(0,40,44,0.35));" />
  <div style="display:flex;align-items:center;gap:24px;color:#FFFFFF;font-size:38px;font-weight:800;letter-spacing:4px;text-shadow:0 2px 5px rgba(0,40,44,0.4);">
    <span>ELECTRIC TAXI</span>
    <span style="color:#FBCD48;">&bull;</span>
    <span style="color:#FBCD48;">1900 2088</span>
  </div>
</body></html>`;

// 2. Illuminated Roof Taxi Sign (1024x256) — crisp white diffuser with authentic original Xanh SM SVG + TAXI badge
const roofSignHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:256px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="width:1024px;height:256px;background:linear-gradient(180deg,#FFFFFF 0%,#F0FDFA 100%);border:10px solid #28BDBF;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:34px;padding:0 36px;">
    <img src="${xanhsmDataUri}" style="height:142px;width:auto;display:block;" />
    <div style="background:#28BDBF;color:#FFFFFF;font-size:66px;font-weight:900;letter-spacing:6px;padding:12px 30px;border-radius:16px;">TAXI</div>
  </div>
</body></html>`;

// 3. Authentic VinFast V Emblem (512x512, transparent PNG, chrome-silver tint from exact original SVG)
const vinfastEmblemHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:512px;height:512px;background:transparent;display:flex;align-items:center;justify-content:center;overflow:hidden;">
  <img src="${vinfastDataUri}" style="width:430px;height:430px;object-fit:contain;display:block;filter:brightness(0) invert(1) drop-shadow(0 4px 10px rgba(0,0,0,0.45));" />
</body></html>`;

// 4. Vietnamese Commercial Yellow Taxi License Plate (512x160)
const licensePlateHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:512px;height:160px;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="width:512px;height:160px;background:#FACC15;border:10px solid #111827;border-radius:16px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:18px;">
    <span style="color:#111827;font-size:78px;font-weight:900;letter-spacing:4px;">30K-888.68</span>
  </div>
</body></html>`;

// 5. VinFast VF e34 Digital Instrument Cluster & Center Infotainment Screen (1024x384)
const dashboardScreenHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:384px;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;background:#09111A;">
  <div style="width:1024px;height:384px;display:flex;align-items:stretch;padding:18px;box-sizing:border-box;gap:20px;">
    <!-- Driver Digital Cluster -->
    <div style="flex:1.1;background:linear-gradient(135deg,#0D1B2A,#112A36);border:3px solid #28BDBF;border-radius:20px;padding:24px 30px;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span style="color:#28BDBF;font-size:24px;font-weight:800;letter-spacing:2px;">VF e34 EV</span>
        <span style="color:#51B848;font-size:24px;font-weight:800;">92% &bull; 265 km</span>
      </div>
      <div style="text-align:center;">
        <div style="color:#FFFFFF;font-size:96px;font-weight:900;line-height:1;">32</div>
        <div style="color:#94A3B8;font-size:22px;font-weight:700;letter-spacing:4px;">KM/H &bull; DRIVE</div>
      </div>
      <div style="display:flex;justify-content:space-between;color:#CBD5E1;font-size:20px;font-weight:700;">
        <span>ECO MODE</span>
        <span style="color:#FBCD48;">METER ACTIVE</span>
      </div>
    </div>
    <!-- Center Infotainment Screen -->
    <div style="flex:1;background:linear-gradient(180deg,#0E2430,#091722);border:3px solid #28BDBF;border-radius:20px;padding:22px;display:flex;flex-direction:column;justify-content:space-between;align-items:center;">
      <img src="${xanhsmWhiteUri}" style="height:56px;width:auto;display:block;" />
      <div style="width:100%;height:150px;background:#133240;border-radius:14px;border:2px solid rgba(40,189,191,0.4);position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;">
        <svg width="360" height="140" viewBox="0 0 360 140" xmlns="http://www.w3.org/2000/svg">
          <path d="M20 110 L130 110 L180 60 L330 60" stroke="#28BDBF" stroke-width="8" fill="none" stroke-linecap="round"/>
          <circle cx="180" cy="60" r="10" fill="#FBCD48"/>
          <circle cx="330" cy="60" r="9" fill="#51B848"/>
        </svg>
      </div>
      <div style="color:#91E5E6;font-size:22px;font-weight:700;letter-spacing:2px;">MAPLE STREET &bull; GPS READY</div>
    </div>
  </div>
</body></html>`;

// 6. Xanh SM Taxi Station Main Illuminated Fascia Sign (2048x384)
const stationSignHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:2048px;height:384px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="position:relative;width:2048px;height:384px;background:linear-gradient(90deg,#0B4F54 0%,#168B8E 45%,#28BDBF 100%);display:flex;align-items:center;justify-content:space-between;padding:0 74px;box-sizing:border-box;">
    <div style="position:absolute;top:0;left:0;right:0;height:14px;background:#FBCD48;"></div>
    <div style="position:absolute;bottom:0;left:0;right:0;height:14px;background:#FFFFFF;"></div>
    <div style="background:#FFFFFF;border-radius:24px;padding:24px 42px;box-shadow:0 8px 24px rgba(0,30,34,0.28);display:flex;align-items:center;">
      <img src="${xanhsmDataUri}" style="height:152px;width:auto;display:block;" />
    </div>
    <div style="display:flex;flex-direction:column;align-items:flex-end;text-align:right;">
      <div style="color:#FFFFFF;font-size:86px;font-weight:900;letter-spacing:5px;line-height:1.05;text-shadow:0 4px 12px rgba(0,30,34,0.35);">XANH SM TAXI STATION</div>
      <div style="color:#FBCD48;font-size:32px;font-weight:800;letter-spacing:4px;margin-top:16px;">100% ELECTRIC VINFAST VF e34 &bull; PICKUP &amp; WAITING AREA</div>
    </div>
  </div>
</body></html>`;

// 7. Xanh SM Taxi Station Pickup & Waiting Area Info Panel (1024x512)
const stationInfoHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:512px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="width:1024px;height:512px;background:#FFFFFF;border:12px solid #28BDBF;box-sizing:border-box;display:flex;flex-direction:column;">
    <div style="background:linear-gradient(90deg,#0D5E63,#28BDBF);padding:24px 40px;display:flex;align-items:center;justify-content:space-between;">
      <img src="${xanhsmWhiteUri}" style="height:76px;width:auto;display:block;" />
      <div style="background:#FBCD48;color:#0A2528;font-size:28px;font-weight:900;letter-spacing:3px;padding:10px 26px;border-radius:10px;">24/7 PICKUP</div>
    </div>
    <div style="flex:1;padding:28px 44px;display:flex;justify-content:space-between;align-items:center;gap:32px;">
      <div style="flex:1;display:flex;flex-direction:column;gap:14px;">
        <div style="color:#0D5E63;font-size:34px;font-weight:900;">TAXI PICKUP &amp; WAITING AREA</div>
        <div style="color:#1E293B;font-size:26px;font-weight:700;">&#10003; ZERO-EMISSION VINFAST VF e34</div>
        <div style="color:#1E293B;font-size:26px;font-weight:700;">&#10003; PRESS [E] TO HAIL XANH SM TAXI</div>
        <div style="color:#1E293B;font-size:26px;font-weight:700;">&#10003; ENGLISH CONVERSATION PRACTICE</div>
      </div>
      <div style="width:260px;background:#F0FDFA;border:3px solid #28BDBF;border-radius:16px;padding:22px;text-align:center;">
        <div style="color:#0D5E63;font-size:22px;font-weight:800;">HOTLINE</div>
        <div style="color:#168B8E;font-size:40px;font-weight:900;margin:8px 0;">1900 2088</div>
        <div style="color:#475569;font-size:20px;font-weight:700;">CARD &bull; CASH</div>
      </div>
    </div>
  </div>
</body></html>`;

const jobs = [
  {
    html: sideDoorHtml,
    w: 1024,
    h: 320,
    transparent: true,
    out: [
      path.join(texDir, "xanhsm-side-white.png"),
      path.join(pubTexDir, "xanhsm-side-white.png"),
    ],
  },
  {
    html: roofSignHtml,
    w: 1024,
    h: 256,
    transparent: false,
    out: [
      path.join(texDir, "xanhsm-roof-sign.png"),
      path.join(pubTexDir, "xanhsm-roof-sign.png"),
    ],
  },
  {
    html: vinfastEmblemHtml,
    w: 512,
    h: 512,
    transparent: true,
    out: [
      path.join(texDir, "vinfast-emblem.png"),
      path.join(pubTexDir, "vinfast-emblem.png"),
    ],
  },
  {
    html: licensePlateHtml,
    w: 512,
    h: 160,
    transparent: false,
    out: [
      path.join(texDir, "license-plate.png"),
      path.join(pubTexDir, "license-plate.png"),
    ],
  },
  {
    html: dashboardScreenHtml,
    w: 1024,
    h: 384,
    transparent: false,
    out: [
      path.join(texDir, "dashboard-screen.png"),
      path.join(pubTexDir, "dashboard-screen.png"),
    ],
  },
  {
    html: stationSignHtml,
    w: 2048,
    h: 384,
    transparent: false,
    out: [
      path.join(texDir, "station-sign.png"),
      path.join(pubTexDir, "station-sign.png"),
    ],
  },
  {
    html: stationInfoHtml,
    w: 1024,
    h: 512,
    transparent: false,
    out: [
      path.join(texDir, "station-info.png"),
      path.join(pubTexDir, "station-info.png"),
    ],
  },
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  for (const job of jobs) {
    await page.setViewportSize({ width: job.w, height: job.h });
    await page.setContent(job.html, { waitUntil: "load" });
    const buf = await page.screenshot({ omitBackground: job.transparent });
    for (const target of job.out) {
      writeFileSync(target, buf);
    }
    console.log(
      `Rendered ${path.basename(job.out[0])} (${job.w}x${job.h}, ${(buf.length / 1024).toFixed(1)} KB)`,
    );
  }
} finally {
  await browser.close();
}
