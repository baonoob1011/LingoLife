import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/30shine");
const logoDir = path.join(brandDir, "logo");
const texDir = path.join(brandDir, "textures");
const pubDir = path.resolve("src/fe/public/assets/brands/30shine");
const pubLogoDir = path.join(pubDir, "logo");
const pubTexDir = path.join(pubDir, "textures");

for (const dir of [logoDir, texDir, pubLogoDir, pubTexDir]) {
  mkdirSync(dir, { recursive: true });
}

copyFileSync(
  path.join(brandDir, "brand.config.json"),
  path.join(pubDir, "brand.config.json"),
);

// Embed the authentic unmodified official 30Shine logo PNG (from https://30shine.com/logo-new.png)
const logoBuf = readFileSync(path.join(logoDir, "30shine-logo.png"));
const logoDataUri = `data:image/png;base64,${logoBuf.toString("base64")}`;

// 1. Main Illuminated Storefront Fascia Sign (2048x384)
//    Premium black architectural frame + crisp backlit white pill displaying the exact original 30Shine logo + Men's Hair Salon
const storefrontSignHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:2048px;height:384px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="position:relative;width:2048px;height:384px;background:linear-gradient(180deg,#171B22 0%,#0E1116 100%);display:flex;align-items:center;justify-content:space-between;padding:0 72px;box-sizing:border-box;">
    <div style="position:absolute;top:0;left:0;right:0;height:10px;background:#FFFFFF;"></div>
    <div style="position:absolute;bottom:0;left:0;right:0;height:10px;background:#15397F;"></div>
    <div style="background:#FFFFFF;border-radius:20px;padding:24px 48px;box-shadow:0 8px 28px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;">
      <img src="${logoDataUri}" style="height:192px;width:auto;display:block;" />
    </div>
    <div style="display:flex;flex-direction:column;align-items:flex-end;justify-content:center;gap:14px;">
      <div style="color:#FFFFFF;font-size:74px;font-weight:900;letter-spacing:6px;line-height:1.05;">MEN'S HAIR SALON</div>
      <div style="color:#A0C9EB;font-size:30px;font-weight:700;letter-spacing:4px;">HAIRCUT &amp; STYLING &bull; HAIR WASH &bull; BEARD TRIM</div>
      <div style="display:inline-flex;align-items:center;gap:16px;background:rgba(255,255,255,0.10);border:2px solid rgba(255,255,255,0.35);border-radius:999px;padding:8px 26px;">
        <span style="color:#FFFFFF;font-size:24px;font-weight:800;letter-spacing:2.5px;">WALK-INS WELCOME &bull; BOOK AN APPOINTMENT</span>
      </div>
    </div>
  </div>
</body></html>`;

// 2. Service Information Board (512x768) — No invented prices, clean English service list
const serviceBoardHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:512px;height:768px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="width:512px;height:768px;background:#12151A;border:8px solid #FFFFFF;box-sizing:border-box;display:flex;flex-direction:column;">
    <div style="background:#FFFFFF;padding:22px 26px;display:flex;flex-direction:column;align-items:center;gap:8px;">
      <img src="${logoDataUri}" style="height:64px;width:auto;display:block;" />
      <div style="color:#15397F;font-size:18px;font-weight:900;letter-spacing:3px;">MEN'S HAIR SALON</div>
    </div>
    <div style="flex:1;padding:26px 32px;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="color:#A0C9EB;font-size:20px;font-weight:800;letter-spacing:3px;border-bottom:2px solid #2A3240;padding-bottom:10px;">SALON SERVICES</div>
      <div style="display:flex;flex-direction:column;gap:18px;color:#FFFFFF;font-size:26px;font-weight:800;">
        <div style="display:flex;align-items:center;gap:14px;"><span style="color:#A0C9EB;">&#9670;</span> Haircut &amp; Styling</div>
        <div style="display:flex;align-items:center;gap:14px;"><span style="color:#A0C9EB;">&#9670;</span> Hair Wash</div>
        <div style="display:flex;align-items:center;gap:14px;"><span style="color:#A0C9EB;">&#9670;</span> Hair Coloring</div>
        <div style="display:flex;align-items:center;gap:14px;"><span style="color:#A0C9EB;">&#9670;</span> Beard Trim</div>
        <div style="display:flex;align-items:center;gap:14px;"><span style="color:#A0C9EB;">&#9670;</span> Scalp Care</div>
      </div>
      <div style="background:#1B222D;border:2px solid #15397F;border-radius:12px;padding:16px 18px;text-align:center;display:flex;flex-direction:column;gap:6px;">
        <div style="color:#FFFFFF;font-size:22px;font-weight:900;letter-spacing:1.5px;">BOOK AN APPOINTMENT</div>
        <div style="color:#A0C9EB;font-size:19px;font-weight:700;">WALK-INS WELCOME &bull; RECEPTION</div>
      </div>
      <div style="text-align:center;color:#E2E8F0;font-size:20px;font-weight:700;letter-spacing:1.5px;">OPENING HOURS &bull; 08:30 – 21:00</div>
    </div>
  </div>
</body></html>`;

// 3. Modern Men's Hairstyle Promotional Poster (512x768)
const hairstylePosterHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:512px;height:768px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="width:512px;height:768px;background:#F4F6F9;border:8px solid #12151A;box-sizing:border-box;display:flex;flex-direction:column;">
    <div style="background:#12151A;padding:24px 28px;display:flex;flex-direction:column;align-items:center;gap:10px;">
      <div style="background:#FFFFFF;border-radius:10px;padding:10px 22px;">
        <img src="${logoDataUri}" style="height:52px;width:auto;display:block;" />
      </div>
      <div style="color:#A0C9EB;font-size:18px;font-weight:800;letter-spacing:3px;">MODERN GROOMING COLLECTION</div>
    </div>
    <div style="flex:1;padding:24px 26px;display:flex;flex-direction:column;justify-content:space-between;align-items:center;">
      <div style="text-align:center;">
        <div style="color:#12151A;font-size:34px;font-weight:900;line-height:1.1;">FRESH CUT.<br/>SHARP STYLE.</div>
        <div style="color:#15397F;font-size:19px;font-weight:800;margin-top:8px;">LAYER &bull; QUIFF &bull; SIDE PART &bull; MOHICAN</div>
      </div>
      <!-- Clean geometric salon styling illustration -->
      <svg width="340" height="230" viewBox="0 0 340 230" xmlns="http://www.w3.org/2000/svg">
        <rect x="20" y="18" width="300" height="194" rx="16" fill="#12151A"/>
        <circle cx="170" cy="96" r="52" fill="#1E293B" stroke="#A0C9EB" stroke-width="4"/>
        <!-- Stylized silhouette of sharp men's hair profile + scissors accent -->
        <path d="M138 112 C136 82 152 60 182 58 C196 58 206 66 206 78 C190 74 176 76 164 84 C156 90 152 100 150 114 Z" fill="#FFFFFF"/>
        <circle cx="170" cy="112" r="24" fill="#CBD5E1"/>
        <path d="M132 162 C132 140 208 140 208 162 Z" fill="#15397F"/>
        <text x="170" y="196" text-anchor="middle" fill="#FFFFFF" font-size="18" font-weight="800" letter-spacing="3" font-family="Arial">MEN'S HAIR SALON</text>
      </svg>
      <div style="width:100%;display:flex;flex-direction:column;gap:8px;">
        <div style="background:#FFFFFF;border-left:6px solid #15397F;padding:10px 14px;color:#12151A;font-size:19px;font-weight:800;">HAIRCUT &amp; STYLING &bull; SCALP CARE</div>
        <div style="background:#FFFFFF;border-left:6px solid #12151A;padding:10px 14px;color:#12151A;font-size:19px;font-weight:800;">RECEPTION &bull; WALK-INS WELCOME</div>
      </div>
      <div style="width:100%;background:#15397F;color:#FFFFFF;text-align:center;padding:14px 12px;border-radius:10px;font-size:22px;font-weight:900;letter-spacing:2px;">BOOK AN APPOINTMENT</div>
    </div>
  </div>
</body></html>`;

// 4. Entrance Opening Hours & Reception Decal (1024x512)
const entranceDecalHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:512px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="width:1024px;height:512px;background:#FFFFFF;border:12px solid #12151A;box-sizing:border-box;display:flex;flex-direction:column;">
    <div style="background:#12151A;padding:22px 38px;display:flex;align-items:center;justify-content:space-between;">
      <div style="background:#FFFFFF;border-radius:12px;padding:10px 24px;">
        <img src="${logoDataUri}" style="height:66px;width:auto;display:block;" />
      </div>
      <div style="background:#15397F;color:#FFFFFF;font-size:28px;font-weight:900;letter-spacing:3px;padding:12px 28px;border-radius:10px;">WALK-INS WELCOME</div>
    </div>
    <div style="flex:1;padding:26px 42px;display:flex;justify-content:space-between;align-items:center;gap:30px;">
      <div style="flex:1;display:flex;flex-direction:column;gap:12px;">
        <div style="color:#15397F;font-size:32px;font-weight:900;letter-spacing:1.5px;">RECEPTION &bull; MEN'S HAIR SALON</div>
        <div style="color:#12151A;font-size:25px;font-weight:800;">&#10003; Haircut &amp; Styling &bull; Beard Trim</div>
        <div style="color:#12151A;font-size:25px;font-weight:800;">&#10003; Hair Wash &bull; Hair Coloring &bull; Scalp Care</div>
        <div style="color:#475569;font-size:22px;font-weight:700;">Book an Appointment or Walk In Anytime</div>
      </div>
      <div style="width:280px;background:#F4F6F9;border:3px solid #12151A;border-radius:14px;padding:18px;text-align:center;">
        <div style="color:#15397F;font-size:22px;font-weight:900;letter-spacing:2px;">OPENING HOURS</div>
        <div style="color:#12151A;font-size:38px;font-weight:900;margin:8px 0;">08:30 – 21:00</div>
        <div style="color:#475569;font-size:20px;font-weight:700;">MON – SUN</div>
      </div>
    </div>
  </div>
</body></html>`;

// 5. Salon Products Label Atlas (1024x512, 4x2 tiles for shampoo bottles & hair wax jars)
const productAtlasHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:512px;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;background:#12151A;">
  <div style="display:grid;grid-template-columns:repeat(4,256px);grid-template-rows:repeat(2,256px);width:1024px;height:512px;">
    <div style="background:#12151A;border:6px solid #FFFFFF;box-sizing:border-box;padding:18px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="color:#A0C9EB;font-size:20px;font-weight:800;">30SHINE CARE</div>
      <div style="color:#FFFFFF;font-size:34px;font-weight:900;">SHAMPOO</div>
      <div style="background:#15397F;color:#FFF;font-size:18px;font-weight:800;padding:6px;border-radius:6px;">SCALP FRESH</div>
    </div>
    <div style="background:#FFFFFF;border:6px solid #15397F;box-sizing:border-box;padding:18px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="color:#15397F;font-size:20px;font-weight:800;">STYLING PRO</div>
      <div style="color:#12151A;font-size:34px;font-weight:900;">MATTE WAX</div>
      <div style="background:#12151A;color:#FFF;font-size:18px;font-weight:800;padding:6px;border-radius:6px;">STRONG HOLD</div>
    </div>
    <div style="background:#15397F;border:6px solid #FFFFFF;box-sizing:border-box;padding:18px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="color:#A0C9EB;font-size:20px;font-weight:800;">GROOMING</div>
      <div style="color:#FFFFFF;font-size:32px;font-weight:900;">CLAY WAX</div>
      <div style="background:#FFFFFF;color:#12151A;font-size:18px;font-weight:800;padding:6px;border-radius:6px;">NATURAL FINISH</div>
    </div>
    <div style="background:#1E293B;border:6px solid #A0C9EB;box-sizing:border-box;padding:18px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="color:#A0C9EB;font-size:20px;font-weight:800;">MEN'S SALON</div>
      <div style="color:#FFFFFF;font-size:32px;font-weight:900;">HAIR SPRAY</div>
      <div style="background:#15397F;color:#FFF;font-size:18px;font-weight:800;padding:6px;border-radius:6px;">ALL-DAY LOCK</div>
    </div>
    <div style="background:#F8FAFC;border:6px solid #12151A;box-sizing:border-box;padding:18px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="color:#12151A;font-size:20px;font-weight:800;">SCALP CARE</div>
      <div style="color:#15397F;font-size:32px;font-weight:900;">TONIC</div>
      <div style="background:#12151A;color:#FFF;font-size:18px;font-weight:800;padding:6px;border-radius:6px;">COOL MINT</div>
    </div>
    <div style="background:#0F172A;border:6px solid #94A3B8;box-sizing:border-box;padding:18px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="color:#CBD5E1;font-size:20px;font-weight:800;">BEARD CARE</div>
      <div style="color:#FFFFFF;font-size:32px;font-weight:900;">SHAVE GEL</div>
      <div style="background:#15397F;color:#FFF;font-size:18px;font-weight:800;padding:6px;border-radius:6px;">SMOOTH TRIM</div>
    </div>
    <div style="background:#FFFFFF;border:6px solid #12151A;box-sizing:border-box;padding:18px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="color:#15397F;font-size:20px;font-weight:800;">STYLING</div>
      <div style="color:#12151A;font-size:32px;font-weight:900;">POMADE</div>
      <div style="background:#15397F;color:#FFF;font-size:18px;font-weight:800;padding:6px;border-radius:6px;">CLASSIC SHINE</div>
    </div>
    <div style="background:#12151A;border:6px solid #15397F;box-sizing:border-box;padding:18px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="color:#A0C9EB;font-size:20px;font-weight:800;">HAIR COLOR</div>
      <div style="color:#FFFFFF;font-size:30px;font-weight:900;">COLOR CARE</div>
      <div style="background:#FFFFFF;color:#12151A;font-size:18px;font-weight:800;padding:6px;border-radius:6px;">SALON SERIES</div>
    </div>
  </div>
</body></html>`;

// 6. Modern Architectural Reflective Upper-Floor Window Glass (512x512, sky reflection + subtle interior warmth, NEVER black!)
const upperWindowSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" stop-color="#C2DCF2"/>
      <stop offset="45%" stop-color="#8FAEC9"/>
      <stop offset="78%" stop-color="#607B94"/>
      <stop offset="100%" stop-color="#44586B"/>
    </linearGradient>
    <linearGradient id="warm" x1="0.5" y1="1" x2="0.5" y2="0.3">
      <stop offset="0%" stop-color="#FFF2D6" stop-opacity="0.30"/>
      <stop offset="100%" stop-color="#FFF2D6" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <rect width="512" height="512" fill="url(#warm)"/>
  <polygon points="35,0 185,0 45,512 -65,512" fill="#FFFFFF" opacity="0.28"/>
  <polygon points="245,0 320,0 180,512 105,512" fill="#FFFFFF" opacity="0.16"/>
  <g stroke="#12151A" stroke-opacity="0.14" stroke-width="4">
    <line x1="0" y1="54" x2="512" y2="54"/>
    <line x1="0" y1="92" x2="512" y2="92"/>
    <line x1="0" y1="130" x2="512" y2="130"/>
  </g>
</svg>`;

const jobs = [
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
    html: serviceBoardHtml,
    w: 512,
    h: 768,
    transparent: false,
    out: [
      path.join(texDir, "service-board.png"),
      path.join(pubTexDir, "service-board.png"),
    ],
  },
  {
    html: hairstylePosterHtml,
    w: 512,
    h: 768,
    transparent: false,
    out: [
      path.join(texDir, "hairstyle-poster.png"),
      path.join(pubTexDir, "hairstyle-poster.png"),
    ],
  },
  {
    html: entranceDecalHtml,
    w: 1024,
    h: 512,
    transparent: false,
    out: [
      path.join(texDir, "entrance-decal.png"),
      path.join(pubTexDir, "entrance-decal.png"),
    ],
  },
  {
    html: productAtlasHtml,
    w: 1024,
    h: 512,
    transparent: false,
    out: [
      path.join(texDir, "salon-products.png"),
      path.join(pubTexDir, "salon-products.png"),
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
