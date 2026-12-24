import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const srcSvg = path.resolve("assets/brands/xanhsm/logo/vinfast-v.svg");
const brandDir = path.resolve("assets/brands/vinfast-vf3");
const logoDir = path.join(brandDir, "logo");
const texDir = path.join(brandDir, "textures");
const pubLogoDir = path.resolve("src/fe/public/assets/brands/vinfast-vf3/logo");
const pubTexDir = path.resolve("src/fe/public/assets/brands/vinfast-vf3/textures");

for (const d of [logoDir, texDir, pubLogoDir, pubTexDir]) {
  mkdirSync(d, { recursive: true });
}

copyFileSync(srcSvg, path.join(logoDir, "vinfast-v.svg"));
copyFileSync(srcSvg, path.join(pubLogoDir, "vinfast-v.svg"));

const vinfastUri = `data:image/svg+xml;base64,${readFileSync(srcSvg).toString("base64")}`;

// Authentic VinFast chrome V emblem rendered directly from official SVG (transparent)
const emblemHtml = `
<div style="width:512px;height:512px;display:flex;align-items:center;justify-content:center;background:transparent;">
  <img src="${vinfastUri}" style="width:440px;height:auto;display:block;filter:brightness(0) invert(1) drop-shadow(0 2px 6px rgba(0,0,0,0.45));" />
</div>`;

// Clean chrome VF 3 tailgate model badge (transparent)
const badgeHtml = `
<div style="width:512px;height:192px;display:flex;align-items:center;justify-content:center;background:transparent;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <span style="color:#F1F5F9;font-size:122px;font-weight:900;letter-spacing:14px;text-shadow:0 3px 8px rgba(0,0,0,0.55);">VF 3</span>
</div>`;

// Vietnamese private passenger vehicle white license plate (512x160 = 3.2:1)
const plateHtml = `
<div style="width:512px;height:160px;background:#FFFFFF;border:10px solid #14181F;border-radius:14px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-family:'Segoe UI',Arial,sans-serif;">
  <span style="color:#111318;font-size:66px;font-weight:900;letter-spacing:4px;white-space:nowrap;">30L-333.33</span>
</div>`;

// Signature VinFast VF 3 10-inch central infotainment display
const screenHtml = `
<div style="width:512px;height:320px;background:linear-gradient(135deg,#0B1324 0%,#14233F 100%);border:8px solid #1E293B;border-radius:16px;box-sizing:border-box;padding:24px 28px;font-family:'Segoe UI',Arial,sans-serif;color:#FFFFFF;display:flex;flex-direction:column;justify-content:space-between;">
  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid rgba(148,163,184,0.25);padding-bottom:12px;">
    <span style="font-size:24px;font-weight:800;color:#F2C929;letter-spacing:2px;">VINFAST VF 3</span>
    <span style="font-size:22px;font-weight:800;color:#4ADE80;">🔋 88% · 185 km</span>
  </div>
  <div style="display:flex;justify-content:space-between;align-items:center;">
    <div>
      <div style="font-size:78px;font-weight:900;line-height:1;">32</div>
      <div style="font-size:18px;color:#94A3B8;font-weight:700;letter-spacing:2px;">KM/H · DRIVE</div>
    </div>
    <div style="background:#1E293B;border:2px solid #38BDF8;border-radius:12px;padding:16px 22px;text-align:center;">
      <div style="color:#38BDF8;font-size:18px;font-weight:800;">MAPLE STREET</div>
      <div style="color:#CBD5E1;font-size:16px;margin-top:4px;">EV ECO MODE</div>
    </div>
  </div>
  <div style="display:flex;justify-content:space-between;color:#94A3B8;font-size:16px;font-weight:700;">
    <span>A/C 22°C</span>
    <span>BLUETOOTH</span>
    <span>AUTO HOLD</span>
  </div>
</div>`;

const jobs = [
  { html: emblemHtml, w: 512, h: 512, transparent: true, name: "vinfast-emblem.png" },
  { html: badgeHtml, w: 512, h: 192, transparent: true, name: "vf3-badge.png" },
  { html: plateHtml, w: 512, h: 160, transparent: false, name: "vf3-plate.png" },
  { html: screenHtml, w: 512, h: 320, transparent: false, name: "vf3-screen.png" },
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  for (const job of jobs) {
    await page.setViewportSize({ width: job.w, height: job.h });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;padding:0;background:transparent;overflow:hidden;">${job.html}</body></html>`,
      { waitUntil: "load" },
    );
    const png = await page.screenshot({ omitBackground: job.transparent, type: "png" });
    writeFileSync(path.join(texDir, job.name), png);
    writeFileSync(path.join(pubTexDir, job.name), png);
    console.log(`Rendered ${job.name} (${job.w}x${job.h}, ${(png.length / 1024).toFixed(1)}KB)`);
  }
} finally {
  await browser.close();
}
