import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/photoism");
const logoDir = path.join(brandDir, "logo");
const texDir = path.join(brandDir, "textures");
const pubLogoDir = path.resolve("src/fe/public/assets/brands/photoism/logo");
const pubTexDir = path.resolve("src/fe/public/assets/brands/photoism/textures");

for (const d of [logoDir, texDir, pubLogoDir, pubTexDir]) {
  mkdirSync(d, { recursive: true });
}

const svgPath = path.join(logoDir, "photoism.svg");
const logoDataUri = `data:image/svg+xml;base64,${readFileSync(svgPath).toString("base64")}`;

// 1. High-res transparent official Photoism logo PNG (black, exact vector)
const logo1024Html = `
<div style="width:1024px;height:256px;display:flex;align-items:center;justify-content:center;background:transparent;">
  <img src="${logoDataUri}" style="width:940px;height:auto;display:block;" />
</div>`;

// 2. Main Illuminated Storefront Sign (2048x512 = 4:1) — minimalist matte black + crisp white official logo
const storefrontSignHtml = `
<div style="width:2048px;height:512px;background:#0D0E12;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;border-bottom:10px solid #F9C6D4;">
  <div style="position:absolute;top:0;left:0;right:0;height:8px;background:linear-gradient(90deg,#F9C6D4 0%,#DDD0F8 33%,#C5E1FB 66%,#BCEAD5 100%);"></div>
  <img src="${logoDataUri}" style="width:1360px;height:auto;display:block;filter:brightness(0) invert(1) drop-shadow(0 0 18px rgba(255,255,255,0.28));" />
  <div style="margin-top:26px;display:flex;align-items:center;gap:28px;color:#E5E7EB;font-size:32px;font-weight:700;letter-spacing:10px;">
    <span>SELF PHOTO STUDIO</span>
    <span style="color:#F9C6D4;">•</span>
    <span>CAPTURE YOUR MEMORIES</span>
  </div>
</div>`;

// 3. Entrance Header Sign (1024x256 = 4:1)
const entranceHeaderHtml = `
<div style="width:1024px;height:256px;background:#111318;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;border:4px solid #2A2D36;font-family:'Segoe UI',Arial,sans-serif;">
  <img src="${logoDataUri}" style="width:540px;height:auto;display:block;filter:brightness(0) invert(1);" />
  <div style="margin-top:18px;font-size:24px;font-weight:700;letter-spacing:6px;color:#F9C6D4;">
    PHOTO BOOTH  ·  OPEN 09:00 – 23:00
  </div>
</div>`;

// 4. Photo Package Pricing & Opening Hours Board (512x768 = 2:3)
const pricingBoardHtml = `
<div style="width:512px;height:768px;background:#FAFAFC;box-sizing:border-box;padding:34px 30px;border:10px solid #14151A;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;color:#14151A;display:flex;flex-direction:column;justify-content:space-between;">
  <div style="text-align:center;border-bottom:3px solid #14151A;padding-bottom:18px;">
    <img src="${logoDataUri}" style="width:280px;height:auto;display:inline-block;" />
    <div style="margin-top:10px;font-size:18px;font-weight:800;letter-spacing:4px;color:#52525B;">SELF PHOTO STUDIO</div>
  </div>
  <div style="display:flex;flex-direction:column;gap:16px;">
    <div style="font-size:24px;font-weight:900;letter-spacing:2px;background:#14151A;color:#FFFFFF;padding:8px 14px;text-align:center;border-radius:6px;">PHOTO PACKAGES</div>
    <div style="display:flex;justify-content:space-between;align-items:center;background:#FDEBF0;padding:14px 16px;border-radius:10px;border-left:6px solid #EC4899;">
      <div>
        <div style="font-size:21px;font-weight:800;">4-CUT CLASSIC</div>
        <div style="font-size:15px;color:#52525B;">2 Printed Strips + QR Video</div>
      </div>
      <div style="font-size:22px;font-weight:900;">70K</div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;background:#EEF6FF;padding:14px 16px;border-radius:10px;border-left:6px solid #3B82F6;">
      <div>
        <div style="font-size:21px;font-weight:800;">COLORED BOOTH</div>
        <div style="font-size:15px;color:#52525B;">Pastel Backdrop · 2 Strips</div>
      </div>
      <div style="font-size:22px;font-weight:900;">80K</div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;background:#F3EEFE;padding:14px 16px;border-radius:10px;border-left:6px solid #8B5CF6;">
      <div>
        <div style="font-size:21px;font-weight:800;">ARTIST FRAME</div>
        <div style="font-size:15px;color:#52525B;">Special Edition · 2 Strips</div>
      </div>
      <div style="font-size:22px;font-weight:900;">100K</div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;background:#ECFDF5;padding:14px 16px;border-radius:10px;border-left:6px solid #10B981;">
      <div>
        <div style="font-size:21px;font-weight:800;">EXTRA PRINT</div>
        <div style="font-size:15px;color:#52525B;">Additional 2 Strips</div>
      </div>
      <div style="font-size:22px;font-weight:900;">20K</div>
    </div>
  </div>
  <div style="text-align:center;border-top:2px solid #E4E4E7;padding-top:16px;">
    <div style="font-size:17px;font-weight:800;letter-spacing:2px;color:#14151A;">OPENING HOURS</div>
    <div style="font-size:22px;font-weight:900;color:#14151A;margin-top:4px;">09:00 – 23:00 DAILY</div>
    <div style="font-size:14px;color:#52525B;margin-top:4px;">FREE PROPS · MIRRORS · QR DOWNLOAD</div>
  </div>
</div>`;

// 5. Self-Photo Studio Instructions Board (512x768 = 2:3)
const instructionsBoardHtml = `
<div style="width:512px;height:768px;background:#14151A;box-sizing:border-box;padding:34px 30px;border:10px solid #F9C6D4;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;color:#FFFFFF;display:flex;flex-direction:column;justify-content:space-between;">
  <div style="text-align:center;border-bottom:2px solid #2E313D;padding-bottom:18px;">
    <div style="font-size:16px;font-weight:800;letter-spacing:4px;color:#F9C6D4;">HOW TO ENJOY</div>
    <div style="font-size:32px;font-weight:900;letter-spacing:2px;margin-top:6px;">PHOTO BOOTH</div>
  </div>
  <div style="display:flex;flex-direction:column;gap:20px;">
    <div style="display:flex;align-items:center;gap:16px;background:#1F212A;padding:16px;border-radius:12px;">
      <div style="min-width:52px;height:52px;border-radius:50%;background:#F9C6D4;color:#14151A;font-size:24px;font-weight:900;display:flex;align-items:center;justify-content:center;">01</div>
      <div>
        <div style="font-size:21px;font-weight:800;">CHOOSE YOUR FRAME</div>
        <div style="font-size:15px;color:#CBD5E1;">Pick classic 4-cut or pastel frames</div>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:16px;background:#1F212A;padding:16px;border-radius:12px;">
      <div style="min-width:52px;height:52px;border-radius:50%;background:#C5E1FB;color:#14151A;font-size:24px;font-weight:900;display:flex;align-items:center;justify-content:center;">02</div>
      <div>
        <div style="font-size:21px;font-weight:800;">PICK FUN PROPS</div>
        <div style="font-size:15px;color:#CBD5E1;">Headbands, sunglasses & plush hats</div>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:16px;background:#1F212A;padding:16px;border-radius:12px;">
      <div style="min-width:52px;height:52px;border-radius:50%;background:#BCEAD5;color:#14151A;font-size:24px;font-weight:900;display:flex;align-items:center;justify-content:center;">03</div>
      <div>
        <div style="font-size:21px;font-weight:800;">TAKE YOUR PHOTOS</div>
        <div style="font-size:15px;color:#CBD5E1;">Strike 4 poses inside the booth</div>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:16px;background:#1F212A;padding:16px;border-radius:12px;">
      <div style="min-width:52px;height:52px;border-radius:50%;background:#DDD0F8;color:#14151A;font-size:24px;font-weight:900;display:flex;align-items:center;justify-content:center;">04</div>
      <div>
        <div style="font-size:21px;font-weight:800;">PRINT YOUR MEMORIES</div>
        <div style="font-size:15px;color:#CBD5E1;">Instant strips + scan QR to save</div>
      </div>
    </div>
  </div>
  <div style="text-align:center;padding-top:10px;">
    <div style="font-size:15px;font-weight:700;letter-spacing:3px;color:#BCEAD5;">CAPTURE YOUR MEMORIES</div>
  </div>
</div>`;

// Helper for stylized 4-cut photo strip card (original vector silhouettes)
function stripHtml(frameColor, textColor, accents, tiltDeg, label) {
  const frames = accents
    .map(
      ([bg, circle, badge]) => `
      <div style="width:100%;height:78px;background:${bg};border-radius:4px;position:relative;overflow:hidden;display:flex;align-items:flex-end;justify-content:center;">
        <div style="width:36px;height:36px;border-radius:50%;background:${circle};position:absolute;top:12px;"></div>
        <div style="width:68px;height:34px;border-radius:34px 34px 0 0;background:${circle};opacity:0.9;"></div>
        <div style="position:absolute;top:6px;right:8px;font-size:16px;">${badge}</div>
      </div>`,
    )
    .join("");
  return `
    <div style="width:146px;background:${frameColor};padding:10px 10px 14px 10px;border-radius:6px;box-shadow:0 8px 18px rgba(0,0,0,0.18);transform:rotate(${tiltDeg}deg);display:flex;flex-direction:column;gap:7px;box-sizing:border-box;">
      ${frames}
      <div style="text-align:center;margin-top:4px;">
        <div style="font-size:11px;font-weight:900;letter-spacing:2px;color:${textColor};">${label}</div>
      </div>
    </div>`;
}

// 6. Photo Strip Display Wall (1024x1024 = 1:1)
const photoStripWallHtml = `
<div style="width:1024px;height:1024px;background:#F7F7FA;background-image:linear-gradient(#E5E7EB 1px,transparent 1px),linear-gradient(90deg,#E5E7EB 1px,transparent 1px);background-size:48px 48px;box-sizing:border-box;padding:36px;font-family:'Segoe UI',Arial,sans-serif;display:flex;flex-direction:column;justify-content:space-between;">
  <div style="display:flex;justify-content:space-between;align-items:center;background:#14151A;padding:18px 28px;border-radius:14px;">
    <img src="${logoDataUri}" style="width:260px;height:auto;filter:brightness(0) invert(1);" />
    <span style="color:#F9C6D4;font-size:22px;font-weight:800;letter-spacing:4px;">PHOTO STRIP GALLERY</span>
  </div>
  <div style="display:flex;justify-content:space-around;align-items:center;">
    ${stripHtml("#14151A", "#FFFFFF", [["#FDE2E8", "#334155", "★"], ["#E0F2FE", "#1E293B", "♥"], ["#EDE9FE", "#334155", "✦"], ["#DCFCE7", "#1E293B", "♪"]], -3, "PHOTOISM")}
    ${stripHtml("#F9C6D4", "#14151A", [["#FFF7ED", "#475569", "♥"], ["#FDF2F8", "#334155", "★"], ["#F0FDF4", "#475569", "✿"], ["#EFF6FF", "#334155", "✦"]], 2, "CAPTURE")}
    ${stripHtml("#FFFFFF", "#14151A", [["#DBEAFE", "#1E293B", "✦"], ["#FCE7F3", "#334155", "♥"], ["#FEF9C3", "#475569", "★"], ["#E0E7FF", "#1E293B", "♪"]], -2, "SELF STUDIO")}
    ${stripHtml("#C5E1FB", "#14151A", [["#F8FAFC", "#334155", "★"], ["#ECFDF5", "#1E293B", "✿"], ["#F5F3FF", "#334155", "♥"], ["#FFF1F2", "#1E293B", "✦"]], 3, "MEMORIES")}
  </div>
  <div style="display:flex;justify-content:space-around;align-items:center;">
    ${stripHtml("#DDD0F8", "#14151A", [["#FFFFFF", "#334155", "✿"], ["#FEF3C7", "#475569", "★"], ["#E0F2FE", "#1E293B", "✦"], ["#FCE7F3", "#334155", "♥"]], 2, "4-CUT BOX")}
    ${stripHtml("#14151A", "#F9C6D4", [["#F1F5F9", "#0F172A", "★"], ["#E2E8F0", "#1E293B", "✦"], ["#F8FAFC", "#334155", "♥"], ["#E2E8F0", "#0F172A", "♪"]], -2, "MONO B&W")}
    ${stripHtml("#BCEAD5", "#14151A", [["#FFFBEB", "#334155", "♥"], ["#EFF6FF", "#1E293B", "★"], ["#FDF2F8", "#334155", "✿"], ["#F0FDF4", "#1E293B", "✦"]], 3, "COLORED")}
    ${stripHtml("#FFFFFF", "#14151A", [["#FCE7F3", "#1E293B", "♪"], ["#DBEAFE", "#334155", "★"], ["#EDE9FE", "#1E293B", "♥"], ["#DCFCE7", "#334155", "✦"]], -3, "PHOTOISM")}
  </div>
</div>`;

// 7. Korean-style Promotional Poster Left (512x768 = 2:3)
const promoLeftHtml = `
<div style="width:512px;height:768px;background:linear-gradient(160deg,#FCE7F3 0%,#F9C6D4 45%,#DDD0F8 100%);box-sizing:border-box;padding:34px;font-family:'Segoe UI',Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:space-between;border:8px solid #14151A;">
  <img src="${logoDataUri}" style="width:290px;height:auto;" />
  <div style="text-align:center;">
    <div style="font-size:38px;font-weight:900;color:#14151A;line-height:1.08;">CAPTURE<br/>YOUR<br/>MEMORIES</div>
    <div style="margin-top:12px;font-size:17px;font-weight:800;letter-spacing:3px;color:#3F3F46;">CHOOSE YOUR FRAME</div>
  </div>
  <div style="display:flex;gap:18px;align-items:center;">
    ${stripHtml("#14151A", "#FFFFFF", [["#FFF1F2", "#334155", "♥"], ["#EFF6FF", "#1E293B", "★"], ["#F5F3FF", "#334155", "✦"]], -6, "PHOTOISM")}
    ${stripHtml("#FFFFFF", "#14151A", [["#ECFDF5", "#1E293B", "✿"], ["#FEF3C7", "#334155", "★"], ["#FCE7F3", "#1E293B", "♥"]], 6, "4-CUT")}
  </div>
  <div style="background:#14151A;color:#FFFFFF;padding:10px 24px;border-radius:999px;font-size:16px;font-weight:800;letter-spacing:3px;">SELF PHOTO STUDIO</div>
</div>`;

// 8. Korean-style Promotional Poster Right (512x768 = 2:3)
const promoRightHtml = `
<div style="width:512px;height:768px;background:linear-gradient(160deg,#E0F2FE 0%,#C5E1FB 50%,#BCEAD5 100%);box-sizing:border-box;padding:34px;font-family:'Segoe UI',Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:space-between;border:8px solid #14151A;">
  <div style="background:#14151A;color:#BCEAD5;padding:8px 20px;border-radius:999px;font-size:15px;font-weight:800;letter-spacing:3px;">NEW PASTEL FRAMES</div>
  <div style="text-align:center;">
    <div style="font-size:38px;font-weight:900;color:#14151A;line-height:1.1;">TAKE YOUR<br/>PHOTOS &amp;<br/>PRINT NOW</div>
    <div style="margin-top:12px;font-size:17px;font-weight:800;letter-spacing:3px;color:#334155;">PRINT YOUR MEMORIES</div>
  </div>
  <div style="width:360px;background:#FFFFFF;border:5px solid #14151A;border-radius:16px;padding:18px;display:grid;grid-template-columns:1fr 1fr;gap:12px;box-shadow:0 10px 24px rgba(0,0,0,0.14);">
    <div style="height:105px;background:#F9C6D4;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;color:#14151A;">PINK</div>
    <div style="height:105px;background:#C5E1FB;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;color:#14151A;">SKY</div>
    <div style="height:105px;background:#BCEAD5;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;color:#14151A;">MINT</div>
    <div style="height:105px;background:#DDD0F8;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;color:#14151A;">LILAC</div>
  </div>
  <img src="${logoDataUri}" style="width:260px;height:auto;" />
</div>`;

// 9. Photo Booth Touch-Screen UI (512x384 = 4:3)
const boothScreenHtml = `
<div style="width:512px;height:384px;background:#0F172A;box-sizing:border-box;padding:22px;font-family:'Segoe UI',Arial,sans-serif;color:#FFFFFF;display:flex;flex-direction:column;justify-content:space-between;border:8px solid #334155;">
  <div style="display:flex;justify-content:space-between;align-items:center;">
    <img src="${logoDataUri}" style="width:170px;height:auto;filter:brightness(0) invert(1);" />
    <span style="background:#F9C6D4;color:#14151A;padding:4px 12px;border-radius:999px;font-size:14px;font-weight:900;">READY</span>
  </div>
  <div style="text-align:center;">
    <div style="font-size:26px;font-weight:900;letter-spacing:2px;color:#F9C6D4;">CHOOSE YOUR FRAME</div>
    <div style="display:flex;justify-content:center;gap:14px;margin-top:16px;">
      <div style="width:92px;height:122px;background:#F9C6D4;border-radius:8px;border:3px solid #FFFFFF;"></div>
      <div style="width:92px;height:122px;background:#C5E1FB;border-radius:8px;border:3px solid #94A3B8;"></div>
      <div style="width:92px;height:122px;background:#BCEAD5;border-radius:8px;border:3px solid #94A3B8;"></div>
      <div style="width:92px;height:122px;background:#1E293B;border-radius:8px;border:3px solid #94A3B8;"></div>
    </div>
  </div>
  <div style="background:#FFFFFF;color:#14151A;text-align:center;padding:10px;border-radius:10px;font-size:20px;font-weight:900;letter-spacing:3px;">TOUCH TO START</div>
</div>`;

const jobs = [
  { html: logo1024Html, w: 1024, h: 256, transparent: true, dir: [logoDir, pubLogoDir], name: "photoism-1024.png" },
  { html: storefrontSignHtml, w: 2048, h: 512, transparent: false, dir: [texDir, pubTexDir], name: "storefront-sign.png" },
  { html: entranceHeaderHtml, w: 1024, h: 256, transparent: false, dir: [texDir, pubTexDir], name: "entrance-header.png" },
  { html: pricingBoardHtml, w: 512, h: 768, transparent: false, dir: [texDir, pubTexDir], name: "pricing-board.png" },
  { html: instructionsBoardHtml, w: 512, h: 768, transparent: false, dir: [texDir, pubTexDir], name: "instructions-board.png" },
  { html: photoStripWallHtml, w: 1024, h: 1024, transparent: false, dir: [texDir, pubTexDir], name: "photo-strip-wall.png" },
  { html: promoLeftHtml, w: 512, h: 768, transparent: false, dir: [texDir, pubTexDir], name: "promo-poster-left.png" },
  { html: promoRightHtml, w: 512, h: 768, transparent: false, dir: [texDir, pubTexDir], name: "promo-poster-right.png" },
  { html: boothScreenHtml, w: 512, h: 384, transparent: false, dir: [texDir, pubTexDir], name: "booth-screen.png" },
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
    for (const d of job.dir) writeFileSync(path.join(d, job.name), png);
    console.log(`Rendered ${job.name} (${job.w}x${job.h}, ${(png.length / 1024).toFixed(1)}KB)`);
  }
} finally {
  await browser.close();
}
