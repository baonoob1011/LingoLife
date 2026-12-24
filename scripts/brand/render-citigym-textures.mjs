import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/citigym");
const logoPath = path.join(brandDir, "logo", "citigym-official.png");
const texDir = path.join(brandDir, "textures");
const pubTexDir = path.resolve("src/fe/public/assets/brands/citigym/textures");

mkdirSync(texDir, { recursive: true });
mkdirSync(pubTexDir, { recursive: true });

const logoUri = `data:image/png;base64,${readFileSync(logoPath).toString("base64")}`;

// Main architectural illuminated CITIGYM fascia (exact unmodified official logo embedded!)
const storefrontSignHtml = `
<div style="width:2048px;height:512px;background:linear-gradient(180deg,#15171d 0%,#0d0e12 100%);position:relative;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;box-sizing:border-box;border:10px solid #242730;">
  <div style="position:absolute;top:0;left:0;right:0;height:14px;background:#C41E25;"></div>
  <div style="position:absolute;bottom:0;left:0;right:0;height:10px;background:#C41E25;"></div>
  <div style="position:absolute;left:38px;top:40px;bottom:40px;width:10px;background:#C41E25;"></div>
  <div style="position:absolute;right:38px;top:40px;bottom:40px;width:10px;background:#C41E25;"></div>
  <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:28px;padding-top:10px;">
    <div style="background:#FFFFFF;padding:24px 54px;border-radius:10px;box-shadow:0 0 36px rgba(196,30,37,0.45);">
      <img src="${logoUri}" style="height:175px;width:auto;display:block;" />
    </div>
    <div style="display:flex;align-items:center;gap:28px;color:#F5F5F7;font-size:34px;font-weight:800;letter-spacing:9px;">
      <span>FITNESS &amp; YOGA</span>
      <span style="color:#D9232B;">•</span>
      <span>PERSONAL TRAINING</span>
      <span style="color:#D9232B;">•</span>
      <span>GROUP X</span>
    </div>
  </div>
</div>`;

const entranceHeaderHtml = `
<div style="width:1024px;height:192px;background:#111216;border-top:8px solid #D9232B;border-bottom:6px solid #D9232B;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="color:#FFFFFF;font-size:44px;font-weight:900;letter-spacing:8px;">ENTRANCE · RECEPTION</div>
  <div style="color:#D8DCE4;font-size:24px;font-weight:700;letter-spacing:5px;">OPEN DAILY 06:00 – 22:00 · FREE TRIAL</div>
</div>`;

const membershipBoardHtml = `
<div style="width:512px;height:768px;background:#121318;border:10px solid #C41E25;box-sizing:border-box;padding:30px;font-family:'Segoe UI',Arial,sans-serif;display:flex;flex-direction:column;justify-content:space-between;color:#F5F5F7;">
  <div style="background:#FFFFFF;padding:16px 24px;border-radius:8px;display:flex;justify-content:center;">
    <img src="${logoUri}" style="height:56px;width:auto;display:block;" />
  </div>
  <div>
    <div style="color:#D9232B;font-size:20px;font-weight:800;letter-spacing:4px;">MEMBERSHIP INFO</div>
    <div style="color:#FFFFFF;font-size:36px;font-weight:900;letter-spacing:2px;margin-top:4px;">JOIN TODAY</div>
  </div>
  <div style="display:flex;flex-direction:column;gap:14px;">
    <div style="background:#1B1D24;border-left:6px solid #D9232B;padding:14px 16px;">
      <div style="font-size:22px;font-weight:800;color:#FFFFFF;">DAY PASS · $5.50</div>
      <div style="font-size:16px;color:#B8C0CC;margin-top:3px;">Full Cardio, Weights &amp; Locker Access</div>
    </div>
    <div style="background:#1B1D24;border-left:6px solid #D9232B;padding:14px 16px;">
      <div style="font-size:22px;font-weight:800;color:#FFFFFF;">PERSONAL TRAINING</div>
      <div style="font-size:16px;color:#B8C0CC;margin-top:3px;">1-on-1 Certified Fitness Coaches</div>
    </div>
    <div style="background:#1B1D24;border-left:6px solid #D9232B;padding:14px 16px;">
      <div style="font-size:22px;font-weight:800;color:#FFFFFF;">GROUP X &amp; YOGA</div>
      <div style="font-size:16px;color:#B8C0CC;margin-top:3px;">HIIT · Cycling · Yoga · Pilates Daily</div>
    </div>
  </div>
  <div style="border-top:2px solid #2A2D38;padding-top:16px;text-align:center;">
    <div style="color:#9FA6B5;font-size:16px;font-weight:700;letter-spacing:3px;">OPENING HOURS</div>
    <div style="color:#FFFFFF;font-size:28px;font-weight:900;letter-spacing:2px;margin-top:4px;">06:00 – 22:00 DAILY</div>
  </div>
</div>`;

const promoPoster1Html = `
<div style="width:512px;height:768px;background:linear-gradient(155deg,#1A1C23 0%,#0E0F14 55%,#4B0D12 100%);border:8px solid #2A2D36;box-sizing:border-box;padding:34px;font-family:'Segoe UI',Arial,sans-serif;display:flex;flex-direction:column;justify-content:space-between;color:#FFFFFF;">
  <div style="background:#FFFFFF;padding:14px 20px;border-radius:8px;align-self:flex-start;">
    <img src="${logoUri}" style="height:40px;width:auto;display:block;" />
  </div>
  <div>
    <div style="color:#FF4D55;font-size:22px;font-weight:800;letter-spacing:4px;">PREMIUM FITNESS</div>
    <div style="font-size:58px;font-weight:900;line-height:1.05;margin-top:10px;letter-spacing:2px;">STRENGTH<br/>&amp; CARDIO<br/>ZONE</div>
    <div style="width:90px;height:8px;background:#D9232B;margin-top:20px;"></div>
    <div style="font-size:22px;color:#D4D8E2;margin-top:20px;line-height:1.4;font-weight:600;">Technogym-grade treadmills, free weights &amp; Olympic racks.</div>
  </div>
  <div style="background:#C41E25;padding:16px 20px;text-align:center;font-size:22px;font-weight:900;letter-spacing:3px;border-radius:6px;">
    ASK COACH INSIDE
  </div>
</div>`;

const promoPoster2Html = `
<div style="width:512px;height:768px;background:linear-gradient(155deg,#12141B 0%,#1F222D 55%,#5C1016 100%);border:8px solid #2A2D36;box-sizing:border-box;padding:34px;font-family:'Segoe UI',Arial,sans-serif;display:flex;flex-direction:column;justify-content:space-between;color:#FFFFFF;">
  <div style="background:#FFFFFF;padding:14px 20px;border-radius:8px;align-self:flex-start;">
    <img src="${logoUri}" style="height:40px;width:auto;display:block;" />
  </div>
  <div>
    <div style="color:#FF4D55;font-size:22px;font-weight:800;letter-spacing:4px;">DAILY CLASSES</div>
    <div style="font-size:58px;font-weight:900;line-height:1.05;margin-top:10px;letter-spacing:2px;">GROUP X<br/>&amp; YOGA<br/>STUDIO</div>
    <div style="width:90px;height:8px;background:#D9232B;margin-top:20px;"></div>
    <div style="font-size:22px;color:#D4D8E2;margin-top:20px;line-height:1.4;font-weight:600;">HIIT · Cycling · Zumba · Yoga · Strength Conditioning.</div>
  </div>
  <div style="background:#C41E25;padding:16px 20px;text-align:center;font-size:22px;font-weight:900;letter-spacing:3px;border-radius:6px;">
    OPEN 06:00 – 22:00
  </div>
</div>`;

const darkCladdingSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#252832"/>
      <stop offset="50%" stop-color="#1D1F27"/>
      <stop offset="100%" stop-color="#16181E"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <g stroke="#0D0E12" stroke-width="5">
    <line x1="128" y1="0" x2="128" y2="512"/>
    <line x1="256" y1="0" x2="256" y2="512"/>
    <line x1="384" y1="0" x2="384" y2="512"/>
    <line x1="0" y1="256" x2="512" y2="256"/>
  </g>
</svg>`;

const jobs = [
  { html: storefrontSignHtml, w: 2048, h: 512, name: "storefront-sign.png" },
  { html: entranceHeaderHtml, w: 1024, h: 192, name: "entrance-header.png" },
  { html: membershipBoardHtml, w: 512, h: 768, name: "membership-board.png" },
  { html: promoPoster1Html, w: 512, h: 768, name: "promo-poster-1.png" },
  { html: promoPoster2Html, w: 512, h: 768, name: "promo-poster-2.png" },
  { html: darkCladdingSvg, w: 512, h: 512, name: "dark-cladding.png" },
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  for (const job of jobs) {
    await page.setViewportSize({ width: job.w, height: job.h });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;padding:0;overflow:hidden;">${job.html}</body></html>`,
      { waitUntil: "load" },
    );
    const png = await page.screenshot({ type: "png" });
    writeFileSync(path.join(texDir, job.name), png);
    writeFileSync(path.join(pubTexDir, job.name), png);
    console.log(`Rendered ${job.name} (${job.w}x${job.h}, ${(png.length / 1024).toFixed(1)}KB)`);
  }
} finally {
  await browser.close();
}
