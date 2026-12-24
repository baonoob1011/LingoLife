import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/longchau");
const logoDir = path.join(brandDir, "logo");
const texDir = path.join(brandDir, "textures");
const pubDir = path.resolve("src/fe/public/assets/brands/longchau");
const pubLogoDir = path.join(pubDir, "logo");
const pubTexDir = path.join(pubDir, "textures");

for (const dir of [logoDir, texDir, pubLogoDir, pubTexDir]) {
  mkdirSync(dir, { recursive: true });
}

// Authentic official FPT Long Chau SVG (original vector from nhathuoclongchau.com.vn via Wikimedia Commons)
const officialSvgPath = path.join(logoDir, "longchau.svg");
const officialSvg = readFileSync(officialSvgPath, "utf8");
copyFileSync(officialSvgPath, path.join(pubLogoDir, "longchau.svg"));
copyFileSync(
  path.join(brandDir, "brand.config.json"),
  path.join(pubDir, "brand.config.json"),
);

// Encode original SVG as data URI so it embeds at full lossless vector precision into signage/posters
const logoDataUri = `data:image/svg+xml;base64,${Buffer.from(officialSvg, "utf8").toString("base64")}`;

// 1. High-resolution transparent PNG of the authentic logo (exact 238:52 aspect ratio inside 1024x224)
const logoOnlyHtml = `<!doctype html>
<html><body style="margin:0;padding:0;background:transparent;width:1024px;height:224px;display:flex;align-items:center;justify-content:center;overflow:hidden;">
  <img src="${logoDataUri}" style="width:1004px;height:219px;object-fit:contain;display:block;" />
</body></html>`;

// 2. Main Illuminated Storefront Fascia Sign (2048x384) — authentic FPT Long Chau royal blue + official SVG + English PHARMACY subtitle
const storefrontSignHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:2048px;height:384px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="position:relative;width:2048px;height:384px;background:linear-gradient(180deg,#1B5CF0 0%,#1250DC 48%,#0B3BB5 100%);display:flex;align-items:center;justify-content:space-between;padding:0 88px;box-sizing:border-box;">
    <div style="position:absolute;top:0;left:0;right:0;height:14px;background:#91CAFF;"></div>
    <div style="position:absolute;bottom:0;left:0;right:0;height:18px;background:#FFFFFF;"></div>
    <div style="display:flex;align-items:center;height:260px;">
      <img src="${logoDataUri}" style="height:236px;width:auto;display:block;filter:drop-shadow(0 4px 10px rgba(2,11,39,0.28));" />
    </div>
    <div style="width:4px;height:210px;background:rgba(255,255,255,0.42);border-radius:2px;margin:0 36px;"></div>
    <div style="display:flex;flex-direction:column;justify-content:center;align-items:flex-start;min-width:560px;">
      <div style="color:#FFFFFF;font-size:84px;font-weight:800;letter-spacing:8px;line-height:1.05;text-shadow:0 3px 10px rgba(2,11,39,0.3);">PHARMACY</div>
      <div style="color:#CFE4FF;font-size:30px;font-weight:700;letter-spacing:3.5px;margin-top:16px;">HEALTHCARE &bull; PERSONAL CARE</div>
      <div style="display:inline-flex;align-items:center;gap:12px;margin-top:14px;background:rgba(255,255,255,0.16);border:2px solid rgba(255,255,255,0.45);border-radius:999px;padding:6px 22px;">
        <span style="width:14px;height:14px;border-radius:50%;background:#51B848;display:inline-block;"></span>
        <span style="color:#FFFFFF;font-size:24px;font-weight:700;letter-spacing:2px;">PHARMACIST CONSULTATION</span>
      </div>
    </div>
  </div>
</body></html>`;

// 3. Entrance & Window Decals (1024x512) — Opening Hours, Entrance, and Bilingual Services
const windowDecalsHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:512px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="width:1024px;height:512px;background:#FFFFFF;border:12px solid #1250DC;box-sizing:border-box;display:flex;flex-direction:column;">
    <div style="background:linear-gradient(90deg,#1250DC,#0A369D);padding:24px 40px;display:flex;align-items:center;justify-content:space-between;">
      <img src="${logoDataUri}" style="height:82px;width:auto;display:block;" />
      <div style="background:#51B848;color:#FFFFFF;font-size:32px;font-weight:800;letter-spacing:4px;padding:10px 28px;border-radius:10px;">OPEN</div>
    </div>
    <div style="flex:1;padding:28px 44px;display:flex;justify-content:space-between;align-items:center;gap:32px;">
      <div style="flex:1;display:flex;flex-direction:column;gap:14px;">
        <div style="color:#0A369D;font-size:34px;font-weight:800;letter-spacing:1.5px;">ENTRANCE &bull; PHARMACY</div>
        <div style="color:#1E293B;font-size:26px;font-weight:700;">&#10003; PHARMACIST CONSULTATION</div>
        <div style="color:#1E293B;font-size:26px;font-weight:700;">&#10003; HEALTHCARE PRODUCTS</div>
        <div style="color:#1E293B;font-size:26px;font-weight:700;">&#10003; VITAMINS &amp; PERSONAL CARE</div>
      </div>
      <div style="width:3px;height:210px;background:#CBD5E1;"></div>
      <div style="width:300px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;">
        <div style="color:#1250DC;font-size:24px;font-weight:800;letter-spacing:2px;">OPENING HOURS</div>
        <div style="color:#020B27;font-size:40px;font-weight:800;">07:00 – 22:00</div>
        <div style="color:#475569;font-size:22px;font-weight:600;">OPEN DAILY &bull; MON – SUN</div>
        <div style="margin-top:8px;background:#EFF6FF;border:2px solid #91CAFF;color:#0A369D;font-size:20px;font-weight:700;padding:8px 18px;border-radius:8px;">GPP STANDARD PHARMACY</div>
      </div>
    </div>
  </div>
</body></html>`;

// 4. Healthcare Promotional Poster (512x768) — Clean retail healthcare promo (no medical claims/dosage)
const promoPosterHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:512px;height:768px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="width:512px;height:768px;background:#F8FAFC;border:10px solid #1250DC;box-sizing:border-box;display:flex;flex-direction:column;">
    <div style="background:linear-gradient(180deg,#1B5CF0,#0A369D);padding:26px 28px 22px;display:flex;flex-direction:column;align-items:center;gap:12px;">
      <img src="${logoDataUri}" style="height:68px;width:auto;display:block;" />
      <div style="color:#91CAFF;font-size:18px;font-weight:800;letter-spacing:3px;">EVERYDAY HEALTH &amp; WELLNESS</div>
    </div>
    <div style="flex:1;padding:24px 28px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;">
      <div style="text-align:center;">
        <div style="color:#0A369D;font-size:32px;font-weight:800;line-height:1.15;">HEALTHCARE &amp;<br/>PERSONAL CARE</div>
        <div style="color:#475569;font-size:18px;font-weight:600;margin-top:8px;">Vitamins &bull; First Aid &bull; Wellness</div>
      </div>
      <svg width="360" height="230" viewBox="0 0 360 230" xmlns="http://www.w3.org/2000/svg">
        <rect x="20" y="180" width="320" height="14" rx="7" fill="#CBD5E1"/>
        <!-- Vitamin Bottle -->
        <rect x="44" y="68" width="76" height="112" rx="14" fill="#FFFFFF" stroke="#1250DC" stroke-width="4"/>
        <rect x="58" y="46" width="48" height="22" rx="6" fill="#F37021"/>
        <rect x="48" y="102" width="68" height="52" fill="#1250DC"/>
        <text x="82" y="126" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="800" font-family="Arial">DAILY</text>
        <text x="82" y="144" text-anchor="middle" fill="#91CAFF" font-size="13" font-weight="700" font-family="Arial">VITAMIN</text>
        <!-- First Aid Kit Box -->
        <rect x="138" y="88" width="100" height="92" rx="10" fill="#FFFFFF" stroke="#0A369D" stroke-width="4"/>
        <rect x="168" y="72" width="40" height="16" rx="5" fill="none" stroke="#0A369D" stroke-width="4"/>
        <rect x="180" y="110" width="16" height="48" rx="3" fill="#51B848"/>
        <rect x="164" y="126" width="48" height="16" rx="3" fill="#51B848"/>
        <!-- Personal Care Bottle -->
        <rect x="256" y="76" width="62" height="104" rx="12" fill="#E0F2FE" stroke="#1250DC" stroke-width="4"/>
        <rect x="276" y="54" width="22" height="22" rx="4" fill="#1250DC"/>
        <rect x="266" y="44" width="42" height="10" rx="5" fill="#1250DC"/>
        <circle cx="287" cy="128" r="18" fill="#1250DC"/>
        <path d="M287 116 C281 124 277 128 277 133 A10 10 0 0 0 297 133 C297 128 293 124 287 116 Z" fill="#FFFFFF"/>
      </svg>
      <div style="width:100%;display:flex;flex-direction:column;gap:10px;">
        <div style="background:#EFF6FF;border-left:6px solid #1250DC;padding:10px 14px;color:#0A369D;font-size:19px;font-weight:700;">PHARMACIST CONSULTATION</div>
        <div style="background:#F0FDF4;border-left:6px solid #51B848;padding:10px 14px;color:#166534;font-size:19px;font-weight:700;">GENUINE HEALTHCARE PRODUCTS</div>
      </div>
      <div style="width:100%;background:#1250DC;color:#FFFFFF;text-align:center;padding:14px 12px;border-radius:10px;font-size:22px;font-weight:800;letter-spacing:2px;">OPEN DAILY &bull; ENTRANCE</div>
    </div>
  </div>
</body></html>`;

// 5. Realistic Pharmacy Packaging Texture Atlas (1024x512) for 3D Window Display Boxes & Bottles
const windowProductsHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:512px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;background:#FFFFFF;">
  <div style="display:grid;grid-template-columns:repeat(4,256px);grid-template-rows:repeat(2,256px);width:1024px;height:512px;">
    <!-- Tile 0: Vitamin C (Orange/White) -->
    <div style="background:#FFFFFF;border:6px solid #F37021;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="background:#F37021;color:#FFF;font-size:20px;font-weight:800;padding:8px;text-align:center;border-radius:6px;">VITAMIN C</div>
      <div style="text-align:center;color:#EA580C;font-size:48px;font-weight:900;">C+</div>
      <div style="text-align:center;color:#475569;font-size:16px;font-weight:700;">DAILY WELLNESS</div>
    </div>
    <!-- Tile 1: Omega-3 (Long Chau Blue) -->
    <div style="background:#FFFFFF;border:6px solid #1250DC;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="background:#1250DC;color:#FFF;font-size:20px;font-weight:800;padding:8px;text-align:center;border-radius:6px;">OMEGA-3</div>
      <div style="text-align:center;color:#1250DC;font-size:38px;font-weight:900;">HEALTH</div>
      <div style="text-align:center;color:#475569;font-size:16px;font-weight:700;">SUPPLEMENTS</div>
    </div>
    <!-- Tile 2: First Aid Kit (Green/White) -->
    <div style="background:#FFFFFF;border:6px solid #51B848;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="background:#51B848;color:#FFF;font-size:20px;font-weight:800;padding:8px;text-align:center;border-radius:6px;">FIRST AID</div>
      <div style="text-align:center;color:#51B848;font-size:64px;font-weight:900;line-height:1;">+</div>
      <div style="text-align:center;color:#166534;font-size:16px;font-weight:700;">CARE BANDAGES</div>
    </div>
    <!-- Tile 3: Digital Thermometer (Sky Blue) -->
    <div style="background:#EFF6FF;border:6px solid #0A369D;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="background:#0A369D;color:#FFF;font-size:18px;font-weight:800;padding:8px;text-align:center;border-radius:6px;">MEDICAL CARE</div>
      <div style="text-align:center;color:#0A369D;font-size:30px;font-weight:900;">THERMO</div>
      <div style="text-align:center;color:#1E3A8A;font-size:16px;font-weight:700;">DIGITAL DEVICE</div>
    </div>
    <!-- Tile 4: Personal Care Lotion -->
    <div style="background:#F0F9FF;border:6px solid #0284C7;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="background:#0284C7;color:#FFF;font-size:18px;font-weight:800;padding:8px;text-align:center;border-radius:6px;">SKIN CARE</div>
      <div style="text-align:center;color:#0369A1;font-size:32px;font-weight:900;">DERMA</div>
      <div style="text-align:center;color:#475569;font-size:16px;font-weight:700;">GENTLE LOTION</div>
    </div>
    <!-- Tile 5: Multivitamin -->
    <div style="background:#FFFFFF;border:6px solid #2563EB;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="background:#2563EB;color:#FFF;font-size:18px;font-weight:800;padding:8px;text-align:center;border-radius:6px;">MULTIVITAMIN</div>
      <div style="text-align:center;color:#2563EB;font-size:40px;font-weight:900;">A–Z</div>
      <div style="text-align:center;color:#475569;font-size:16px;font-weight:700;">FAMILY CARE</div>
    </div>
    <!-- Tile 6: Cold & Flu Care -->
    <div style="background:#FFFFFF;border:6px solid #0D9488;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="background:#0D9488;color:#FFF;font-size:18px;font-weight:800;padding:8px;text-align:center;border-radius:6px;">WELLNESS</div>
      <div style="text-align:center;color:#0F766E;font-size:32px;font-weight:900;">HERBAL</div>
      <div style="text-align:center;color:#475569;font-size:16px;font-weight:700;">SOOTHING CARE</div>
    </div>
    <!-- Tile 7: Blood Pressure Monitor -->
    <div style="background:#F8FAFC;border:6px solid #1E40AF;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="background:#1E40AF;color:#FFF;font-size:17px;font-weight:800;padding:8px;text-align:center;border-radius:6px;">HOME MONITOR</div>
      <div style="text-align:center;color:#1E40AF;font-size:34px;font-weight:900;">HEALTH</div>
      <div style="text-align:center;color:#475569;font-size:16px;font-weight:700;">EQUIPMENT</div>
    </div>
  </div>
</body></html>`;

// 6. Modern Reflective Commercial Upper-Floor Window Glass (512x512, sky-blue reflective sheen, NEVER black!)
const upperWindowSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" stop-color="#B7DCFA"/>
      <stop offset="45%" stop-color="#85B8E6"/>
      <stop offset="78%" stop-color="#5B8FC4"/>
      <stop offset="100%" stop-color="#4272A8"/>
    </linearGradient>
    <linearGradient id="glow" x1="0.5" y1="1" x2="0.5" y2="0.25">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <rect width="512" height="512" fill="url(#glow)"/>
  <polygon points="35,0 185,0 45,512 -65,512" fill="#FFFFFF" opacity="0.28"/>
  <polygon points="245,0 320,0 180,512 105,512" fill="#FFFFFF" opacity="0.18"/>
  <g stroke="#0A369D" stroke-opacity="0.14" stroke-width="4">
    <line x1="0" y1="52" x2="512" y2="52"/>
    <line x1="0" y1="90" x2="512" y2="90"/>
    <line x1="0" y1="128" x2="512" y2="128"/>
    <line x1="0" y1="166" x2="512" y2="166"/>
  </g>
</svg>`;

const jobs = [
  {
    html: logoOnlyHtml,
    w: 1024,
    h: 224,
    transparent: true,
    out: [
      path.join(logoDir, "longchau-1024.png"),
      path.join(pubLogoDir, "longchau-1024.png"),
    ],
  },
  {
    html: storefrontSignHtml,
    w: 2048,
    h: 384,
    transparent: false,
    out: [
      path.join(texDir, "storefront-sign.png"),
      path.join(pubTexDir, "storefront-sign.png"),
    ],
  },
  {
    html: windowDecalsHtml,
    w: 1024,
    h: 512,
    transparent: false,
    out: [
      path.join(texDir, "window-decals.png"),
      path.join(pubTexDir, "window-decals.png"),
    ],
  },
  {
    html: promoPosterHtml,
    w: 512,
    h: 768,
    transparent: false,
    out: [
      path.join(texDir, "promotional-poster.png"),
      path.join(pubTexDir, "promotional-poster.png"),
    ],
  },
  {
    html: windowProductsHtml,
    w: 1024,
    h: 512,
    transparent: false,
    out: [
      path.join(texDir, "window-products.png"),
      path.join(pubTexDir, "window-products.png"),
    ],
  },
  {
    html: `<!doctype html><html><body style="margin:0;padding:0;overflow:hidden;">${upperWindowSvg}</body></html>`,
    w: 512,
    h: 512,
    transparent: false,
    out: [
      path.join(texDir, "upper-window-glass.png"),
      path.join(pubTexDir, "upper-window-glass.png"),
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
