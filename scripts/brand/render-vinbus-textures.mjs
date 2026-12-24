import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/vinbus");
const logoDir = path.join(brandDir, "logo");
const texDir = path.join(brandDir, "textures");
const pubDir = path.resolve("src/fe/public/assets/brands/vinbus");
const pubLogoDir = path.join(pubDir, "logo");
const pubTexDir = path.join(pubDir, "textures");

for (const dir of [logoDir, texDir, pubLogoDir, pubTexDir]) {
  mkdirSync(dir, { recursive: true });
}

const config = JSON.parse(readFileSync(path.join(brandDir, "brand.config.json"), "utf8"));
const routeNum = config.route.number;
const routeDest = config.route.destination;
const routeCorridor = config.route.corridor;

copyFileSync(
  path.join(brandDir, "brand.config.json"),
  path.join(pubDir, "brand.config.json"),
);

// Embed authentic unmodified official VinBus PNG & VinFast SVG as data URIs
const vinbusPngBuf = readFileSync(path.join(logoDir, "vinbus-logo.png"));
const vinbusDataUri = `data:image/png;base64,${vinbusPngBuf.toString("base64")}`;
const vinfastSvg = readFileSync(path.join(logoDir, "vinfast-v.svg"), "utf8");
const vinfastDataUri = `data:image/svg+xml;base64,${Buffer.from(vinfastSvg, "utf8").toString("base64")}`;

// 1. Side Vehicle Livery & Branding Strip (2048x512, transparent PNG)
const sideLiveryHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:2048px;height:512px;background:transparent;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;display:flex;align-items:center;justify-content:space-between;padding:0 54px;box-sizing:border-box;">
  <!-- Entrance & Accessibility badge -->
  <div style="display:flex;align-items:center;gap:20px;background:rgba(17,22,28,0.88);border:4px solid #FFFFFF;border-radius:20px;padding:18px 28px;">
    <svg width="64" height="64" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <rect width="64" height="64" rx="12" fill="#2563EB"/>
      <circle cx="32" cy="16" r="6" fill="#FFFFFF"/>
      <path d="M26 26 H38 V38 H48 V44 H32 V32 H26 Z" fill="#FFFFFF"/>
      <circle cx="26" cy="44" r="10" fill="none" stroke="#FFFFFF" stroke-width="5"/>
    </svg>
    <div style="display:flex;flex-direction:column;">
      <span style="color:#FFFFFF;font-size:32px;font-weight:900;letter-spacing:2px;">ENTRANCE</span>
      <span style="color:#91E5A0;font-size:20px;font-weight:700;">ACCESSIBLE LOW FLOOR</span>
    </div>
  </div>

  <!-- Official VinBus Logo Pill + Electric Bus Identity -->
  <div style="display:flex;align-items:center;gap:38px;">
    <div style="background:#FFFFFF;border-radius:30px;padding:20px 34px;box-shadow:0 8px 24px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;">
      <img src="${vinbusDataUri}" style="height:220px;width:auto;display:block;" />
    </div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div style="color:#FFFFFF;font-size:66px;font-weight:900;letter-spacing:4px;text-shadow:0 4px 12px rgba(0,30,0,0.45);">ELECTRIC BUS</div>
      <div style="display:inline-flex;align-items:center;gap:14px;background:rgba(17,22,28,0.84);padding:10px 26px;border-radius:999px;width:fit-content;">
        <span style="width:16px;height:16px;border-radius:50%;background:#58C405;display:inline-block;"></span>
        <span style="color:#FFFFFF;font-size:28px;font-weight:800;letter-spacing:3px;">ZERO EMISSION &bull; GREEN TRANSIT</span>
      </div>
    </div>
  </div>

  <!-- Exit & Emergency Exit decal -->
  <div style="display:flex;flex-direction:column;align-items:flex-end;gap:14px;">
    <div style="background:rgba(17,22,28,0.88);border:4px solid #FFFFFF;border-radius:16px;padding:12px 26px;color:#FFFFFF;font-size:30px;font-weight:900;letter-spacing:3px;">EXIT &rarr;</div>
    <div style="background:#DC2626;border:3px solid #FFFFFF;border-radius:12px;padding:8px 20px;color:#FFFFFF;font-size:20px;font-weight:800;letter-spacing:2px;">EMERGENCY EXIT</div>
  </div>
</body></html>`;

// 2. Front Digital LED Route Display (1024x256) — configurable route number & destination
const frontLedHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:256px;overflow:hidden;background:#080C10;font-family:'Consolas','Segoe UI',monospace;">
  <div style="width:1024px;height:256px;background:radial-gradient(circle at 50% 50%,#121820,#05080B);border:10px solid #1E293B;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;padding:0 36px;gap:28px;">
    <div style="background:#FACC15;color:#0A0F14;font-size:108px;font-weight:900;padding:12px 30px;border-radius:16px;letter-spacing:2px;box-shadow:0 0 24px rgba(250,204,21,0.55);">${routeNum}</div>
    <div style="flex:1;display:flex;flex-direction:column;align-items:flex-start;gap:10px;">
      <div style="color:#FDE047;font-size:74px;font-weight:900;letter-spacing:5px;text-shadow:0 0 18px rgba(253,224,71,0.65);line-height:1;">${routeDest}</div>
      <div style="color:#86EFAC;font-size:30px;font-weight:800;letter-spacing:4px;text-shadow:0 0 12px rgba(134,239,172,0.55);">VINBUS ELECTRIC &bull; ${routeCorridor}</div>
    </div>
  </div>
</body></html>`;

// 3. Side Window Digital LED Route Display (1024x192)
const sideLedHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:192px;overflow:hidden;background:#080C10;font-family:'Consolas','Segoe UI',monospace;">
  <div style="width:1024px;height:192px;background:#0A0F14;border:8px solid #1E293B;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:28px;padding:0 28px;">
    <span style="background:#FACC15;color:#0A0F14;font-size:76px;font-weight:900;padding:6px 24px;border-radius:12px;">${routeNum}</span>
    <span style="color:#FDE047;font-size:64px;font-weight:900;letter-spacing:4px;text-shadow:0 0 14px rgba(253,224,71,0.6);">${routeDest}</span>
  </div>
</body></html>`;

// 4. Rear VinBus Branding Panel (1024x512, transparent PNG)
const rearLiveryHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:512px;background:transparent;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;">
  <div style="background:#FFFFFF;border-radius:28px;padding:18px 36px;box-shadow:0 6px 20px rgba(0,0,0,0.3);display:flex;align-items:center;gap:28px;">
    <img src="${vinbusDataUri}" style="height:210px;width:auto;display:block;" />
    <div style="display:flex;flex-direction:column;gap:8px;">
      <div style="color:#0D4722;font-size:52px;font-weight:900;letter-spacing:3px;">ELECTRIC BUS</div>
      <div style="color:#45A304;font-size:30px;font-weight:800;letter-spacing:2px;">100% ZERO EMISSION</div>
      <div style="color:#334155;font-size:24px;font-weight:700;">VINBUS.VN &bull; ROUTE ${routeNum}</div>
    </div>
  </div>
</body></html>`;

// 5. Vietnamese Commercial Yellow Bus License Plate (512x160)
const plateHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:512px;height:160px;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="width:512px;height:160px;background:#FACC15;border:10px solid #111827;border-radius:16px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;">
    <span style="color:#111827;font-size:78px;font-weight:900;letter-spacing:4px;">29B-888.99</span>
  </div>
</body></html>`;

// 6. Authentic VinFast V Emblem (512x512, chrome-silver transparent PNG)
const vinfastHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:512px;height:512px;background:transparent;display:flex;align-items:center;justify-content:center;overflow:hidden;">
  <img src="${vinfastDataUri}" style="width:430px;height:430px;object-fit:contain;display:block;filter:brightness(0) invert(1) drop-shadow(0 4px 10px rgba(0,0,0,0.45));" />
</body></html>`;

const jobs = [
  {
    html: sideLiveryHtml,
    w: 2048,
    h: 512,
    transparent: true,
    out: [
      path.join(texDir, "vinbus-side-livery.png"),
      path.join(pubTexDir, "vinbus-side-livery.png"),
    ],
  },
  {
    html: frontLedHtml,
    w: 1024,
    h: 256,
    transparent: false,
    out: [
      path.join(texDir, "vinbus-front-led.png"),
      path.join(pubTexDir, "vinbus-front-led.png"),
    ],
  },
  {
    html: sideLedHtml,
    w: 1024,
    h: 192,
    transparent: false,
    out: [
      path.join(texDir, "vinbus-side-led.png"),
      path.join(pubTexDir, "vinbus-side-led.png"),
    ],
  },
  {
    html: rearLiveryHtml,
    w: 1024,
    h: 512,
    transparent: true,
    out: [
      path.join(texDir, "vinbus-rear-livery.png"),
      path.join(pubTexDir, "vinbus-rear-livery.png"),
    ],
  },
  {
    html: plateHtml,
    w: 512,
    h: 160,
    transparent: false,
    out: [
      path.join(texDir, "vinbus-plate.png"),
      path.join(pubTexDir, "vinbus-plate.png"),
    ],
  },
  {
    html: vinfastHtml,
    w: 512,
    h: 512,
    transparent: true,
    out: [
      path.join(texDir, "vinfast-emblem.png"),
      path.join(pubTexDir, "vinfast-emblem.png"),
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
