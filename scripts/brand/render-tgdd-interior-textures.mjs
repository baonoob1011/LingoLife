import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/thegioididong");
const officialDir = path.join(brandDir, "official");
const texDir = path.join(brandDir, "textures");
const pubTexDir = path.resolve("src/fe/public/assets/brands/thegioididong/textures");

mkdirSync(texDir, { recursive: true });
mkdirSync(pubTexDir, { recursive: true });

const toDataUri = (filePath) =>
  "data:image/png;base64," + readFileSync(filePath).toString("base64");

const mainLogoUri = toDataUri(path.join(officialDir, "tgdd-logo-commons.png"));
const iconLogoUri = toDataUri(path.join(officialDir, "tgdd-logo-vnlogos.png"));

// 1. Main Interior Back Feature Wall Header (2048 x 320)
const interiorMainWallSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 320" width="2048" height="320">
  <rect width="2048" height="320" fill="#0B0D11"/>
  <rect x="0" y="0" width="2048" height="18" fill="#FFD400"/>
  <rect x="0" y="302" width="2048" height="18" fill="#FFD400"/>
  <image href="${mainLogoUri}" x="624" y="24" width="800" height="240" preserveAspectRatio="xMidYMid meet"/>
  <text x="1024" y="286" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="6">SMARTPHONES • LAPTOPS • TABLETS • ACCESSORIES • CUSTOMER SERVICE • CHECKOUT</text>
</svg>`;

// 2. Customer Service & Technical Support Wall Banner (1536 x 280)
const customerServiceWallSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 280" width="1536" height="280">
  <rect width="1536" height="280" fill="#111214"/>
  <rect x="0" y="0" width="1536" height="14" fill="#FFD400"/>
  <rect x="0" y="266" width="1536" height="14" fill="#FFD400"/>
  <image href="${iconLogoUri}" x="42" y="54" width="172" height="172" preserveAspectRatio="xMidYMid meet"/>
  <text x="860" y="96" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="52" font-weight="900" letter-spacing="4">CUSTOMER SERVICE  •  TECHNICAL SUPPORT</text>
  <text x="860" y="164" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="34" font-weight="800" letter-spacing="3">WARRANTY SERVICE  •  PRODUCT RETURNS  •  REPAIR DESK</text>
  <text x="860" y="224" text-anchor="middle" fill="#CBD5E1" font-family="'Segoe UI', Arial, sans-serif" font-size="28" font-weight="700" letter-spacing="3">TRADE-IN PROGRAM  •  0% INSTALLMENT PAYMENT  •  SIMULATED</text>
</svg>`;

// 3. Checkout Counter Wall Banner (1280 x 280)
const checkoutWallSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 280" width="1280" height="280">
  <rect width="1280" height="280" fill="#FFD400"/>
  <rect x="0" y="0" width="1280" height="16" fill="#111214"/>
  <rect x="0" y="264" width="1280" height="16" fill="#111214"/>
  <text x="640" y="106" text-anchor="middle" fill="#111214" font-family="'Segoe UI', Arial, sans-serif" font-size="64" font-weight="900" letter-spacing="6">CHECKOUT  •  CASHIER</text>
  <text x="640" y="176" text-anchor="middle" fill="#111214" font-family="'Segoe UI', Arial, sans-serif" font-size="34" font-weight="800" letter-spacing="3">CASH  •  CARD PAYMENT  •  SIMULATED QR PAYMENT</text>
  <text x="640" y="228" text-anchor="middle" fill="#1E293B" font-family="'Segoe UI', Arial, sans-serif" font-size="26" font-weight="700" letter-spacing="3">OFFICIAL RECEIPT  •  WARRANTY ACTIVATION  •  PICK UP</text>
</svg>`;

// 4. Smartphone Brand Zone Header (1536 x 256)
const smartphoneDeptSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 256" width="1536" height="256">
  <rect width="1536" height="256" fill="#0F131A"/>
  <rect x="0" y="0" width="1536" height="14" fill="#FFD400"/>
  <rect x="0" y="242" width="1536" height="14" fill="#FFD400"/>
  <text x="768" y="106" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="60" font-weight="900" letter-spacing="6">SMARTPHONE DEPARTMENT</text>
  <text x="768" y="182" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="38" font-weight="800" letter-spacing="4">APPLE iPHONE  •  SAMSUNG GALAXY  •  OPPO  •  XIAOMI  •  VIVO  •  REALME</text>
</svg>`;

// 5. Laptop & Tablet Zone Header (1536 x 256)
const laptopDeptSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 256" width="1536" height="256">
  <rect width="1536" height="256" fill="#0F131A"/>
  <rect x="0" y="0" width="1536" height="14" fill="#FFD400"/>
  <rect x="0" y="242" width="1536" height="14" fill="#FFD400"/>
  <text x="768" y="106" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="56" font-weight="900" letter-spacing="5">LAPTOP &amp; TABLET DEPARTMENT</text>
  <text x="768" y="182" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="36" font-weight="800" letter-spacing="4">MACBOOK  •  ASUS  •  DELL  •  HP  •  LENOVO  •  ACER  •  iPAD  •  GALAXY TAB</text>
</svg>`;

// 6. Accessories Wall Header (1536 x 256)
const accessoriesDeptSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 256" width="1536" height="256">
  <rect width="1536" height="256" fill="#111214"/>
  <rect x="0" y="0" width="1536" height="14" fill="#FFD400"/>
  <rect x="0" y="242" width="1536" height="14" fill="#FFD400"/>
  <text x="768" y="100" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="56" font-weight="900" letter-spacing="6">ACCESSORIES &amp; AUDIO WALL</text>
  <text x="768" y="176" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="30" font-weight="700" letter-spacing="3">EARBUDS • HEADPHONES • SMARTWATCHES • CHARGERS • POWER BANKS • CASES • MICE • USB</text>
</svg>`;

// 7. Queue Number Display LED (512 x 256)
const queueDisplaySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 256" width="512" height="256">
  <rect width="512" height="256" fill="#0B0E14"/>
  <rect x="8" y="8" width="496" height="240" rx="8" fill="none" stroke="#FFD400" stroke-width="6"/>
  <rect x="14" y="14" width="484" height="58" fill="#FFD400"/>
  <text x="256" y="52" text-anchor="middle" fill="#111214" font-family="'Segoe UI', Arial, sans-serif" font-size="25" font-weight="900" letter-spacing="2">CUSTOMER SERVICE QUEUE</text>
  <text x="148" y="118" text-anchor="middle" fill="#94A3B8" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700">TICKET</text>
  <text x="366" y="118" text-anchor="middle" fill="#94A3B8" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700">DESK</text>
  <text x="148" y="204" text-anchor="middle" fill="#FFD400" font-family="Consolas, monospace" font-size="74" font-weight="900">B-028</text>
  <text x="366" y="204" text-anchor="middle" fill="#38BDF8" font-family="Consolas, monospace" font-size="74" font-weight="900">02</text>
</svg>`;

// 8. Large Showroom Promotional LED Screen (1024 x 512)
const showroomLedWallSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 512" width="1024" height="512">
  <defs>
    <linearGradient id="ledBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="50%" stop-color="#1E1B4B"/>
      <stop offset="100%" stop-color="#090B10"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="512" fill="url(#ledBg)"/>
  <rect x="0" y="0" width="1024" height="16" fill="#FFD400"/>
  <rect x="0" y="496" width="1024" height="16" fill="#FFD400"/>
  <image href="${mainLogoUri}" x="312" y="34" width="400" height="120" preserveAspectRatio="xMidYMid meet"/>
  <text x="512" y="230" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="56" font-weight="900" letter-spacing="3">NEW ARRIVALS • SPECIAL OFFERS</text>
  <text x="512" y="294" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="34" font-weight="800" letter-spacing="3">0% INSTALLMENT  •  TRADE-IN PROGRAM  •  OFFICIAL WARRANTY</text>
  <rect x="112" y="342" width="800" height="96" rx="14" fill="#FFD400"/>
  <text x="512" y="388" text-anchor="middle" fill="#111214" font-family="'Segoe UI', Arial, sans-serif" font-size="30" font-weight="900">APPROACH ANY TABLE &amp; PRESS [E] TO INSPECT PRODUCTS</text>
  <text x="512" y="422" text-anchor="middle" fill="#1E293B" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700">PRACTICE REAL ENGLISH SHOPPING WITH OUR SPECIALISTS</text>
</svg>`;

// 9. Exit Door Sign (512 x 160)
const exitSignSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 160" width="512" height="160">
  <rect width="512" height="160" rx="14" fill="#16A34A"/>
  <rect x="10" y="10" width="492" height="140" rx="8" fill="none" stroke="#FFFFFF" stroke-width="6"/>
  <text x="256" y="104" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="72" font-weight="900" letter-spacing="10">EXIT</text>
</svg>`;

const jobs = [
  { name: "interior-main-wall.png", svg: interiorMainWallSvg, w: 2048, h: 320 },
  { name: "interior-customer-service.png", svg: customerServiceWallSvg, w: 1536, h: 280 },
  { name: "interior-checkout.png", svg: checkoutWallSvg, w: 1280, h: 280 },
  { name: "interior-dept-smartphones.png", svg: smartphoneDeptSvg, w: 1536, h: 256 },
  { name: "interior-dept-laptops.png", svg: laptopDeptSvg, w: 1536, h: 256 },
  { name: "interior-dept-accessories.png", svg: accessoriesDeptSvg, w: 1536, h: 256 },
  { name: "interior-queue-led.png", svg: queueDisplaySvg, w: 512, h: 256 },
  { name: "interior-led-wall.png", svg: showroomLedWallSvg, w: 1024, h: 512 },
  { name: "interior-exit-sign.png", svg: exitSignSvg, w: 512, h: 160 },
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const job of jobs) {
    const page = await browser.newPage({
      viewport: { width: job.w, height: job.h },
      deviceScaleFactor: 1,
    });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;padding:0;overflow:hidden;background:transparent;">${job.svg}</body></html>`,
      { waitUntil: "load" },
    );
    const buf = await page.screenshot({ type: "png", omitBackground: true });
    writeFileSync(path.join(texDir, job.name), buf);
    writeFileSync(path.join(pubTexDir, job.name), buf);
    await page.close();
    console.log(`[tgdd-int-tex] rendered ${job.name} (${job.w}x${job.h}, ${buf.length} bytes)`);
  }
} finally {
  await browser.close();
}
