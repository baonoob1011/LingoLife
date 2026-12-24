import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/thegioididong");
const officialDir = path.join(brandDir, "official");
const texDir = path.join(brandDir, "textures");
const pubTexDir = path.resolve("src/fe/public/assets/brands/thegioididong/textures");

mkdirSync(texDir, { recursive: true });
mkdirSync(pubTexDir, { recursive: true });

const config = JSON.parse(readFileSync(path.join(brandDir, "brand.config.json"), "utf8"));

const toDataUri = (filePath) =>
  "data:image/png;base64," + readFileSync(filePath).toString("base64");

const mainLogoUri = toDataUri(path.join(officialDir, "tgdd-logo-commons.png"));
const iconLogoUri = toDataUri(path.join(officialDir, "tgdd-logo-vnlogos.png"));

// 1. Main Illuminated Storefront Fascia (2048 x 384 -> exact 5.333:1 ratio matching 6.84m x 1.28m mesh)
const mainFasciaSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 384" width="2048" height="384">
  <rect width="2048" height="384" fill="#000000"/>
  <!-- Signature TGDD Yellow Top & Bottom LED Accent Strips -->
  <rect x="0" y="0" width="2048" height="22" fill="#FFD400"/>
  <rect x="0" y="362" width="2048" height="22" fill="#FFD400"/>

  <!-- Official thegioididong.com logo (1200x360 = exact 3.333:1 ratio -> 1040 x 312) -->
  <image href="${mainLogoUri}" x="504" y="10" width="1040" height="312" preserveAspectRatio="xMidYMid meet"/>

  <!-- Bottom English Educational Category Bar -->
  <line x1="80" y1="302" x2="1968" y2="302" stroke="#FFD400" stroke-width="2" stroke-opacity="0.5"/>
  <text x="1024" y="340" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="28" font-weight="800" letter-spacing="5">SMARTPHONES  •  LAPTOPS  •  TABLETS  •  SMARTWATCHES  •  ACCESSORIES</text>
</svg>`;

// 2. Entrance Canopy Fascia (1536 x 128 -> exact 12:1 ratio matching 2.88m x 0.24m canopy)
const canopyFasciaSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 128" width="1536" height="128">
  <rect width="1536" height="128" fill="#FFD400"/>
  <rect x="0" y="0" width="1536" height="10" fill="#111214"/>
  <rect x="0" y="118" width="1536" height="10" fill="#111214"/>
  <text x="768" y="64" text-anchor="middle" fill="#111214" font-family="'Segoe UI', Arial, sans-serif" font-size="40" font-weight="900" letter-spacing="5">ENTRANCE  •  NEW ARRIVALS  •  SPECIAL OFFERS</text>
  <text x="768" y="102" text-anchor="middle" fill="#111214" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="4">PRODUCT CONSULTATION  •  TRADE-IN PROGRAM  •  0% INSTALLMENT</text>
</svg>`;

// 3. Left Smartphone Promotional Poster (768 x 1024)
const promoSmartphonesSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 768 1024" width="768" height="1024">
  <defs>
    <linearGradient id="bgDark" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#14171D"/>
      <stop offset="100%" stop-color="#090B0E"/>
    </linearGradient>
    <linearGradient id="phoneScr1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1D4ED8"/>
      <stop offset="50%" stop-color="#7C3AED"/>
      <stop offset="100%" stop-color="#EC4899"/>
    </linearGradient>
    <linearGradient id="phoneScr2" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0F766E"/>
      <stop offset="100%" stop-color="#2563EB"/>
    </linearGradient>
  </defs>
  <rect width="768" height="1024" fill="url(#bgDark)"/>
  <rect x="0" y="0" width="768" height="18" fill="#FFD400"/>
  <rect x="0" y="1006" width="768" height="18" fill="#FFD400"/>

  <!-- Top Yellow Badge -->
  <rect x="44" y="48" width="680" height="72" rx="10" fill="#FFD400"/>
  <text x="384" y="95" text-anchor="middle" fill="#111214" font-family="'Segoe UI', Arial, sans-serif" font-size="30" font-weight="900" letter-spacing="2">NEW ARRIVALS • SMARTPHONES</text>

  <text x="384" y="176" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="42" font-weight="900">FLAGSHIP SERIES</text>
  <text x="384" y="220" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="700" letter-spacing="2">iPhone • Samsung • OPPO • Xiaomi</text>

  <!-- Stylized Flagship Phones Visual -->
  <g transform="translate(134, 260)">
    <rect x="0" y="20" width="210" height="410" rx="28" fill="#2A2F38" stroke="#64748B" stroke-width="5"/>
    <rect x="12" y="34" width="186" height="382" rx="20" fill="url(#phoneScr1)"/>
    <rect x="68" y="44" width="74" height="16" rx="8" fill="#0B0E14"/>
    <circle cx="105" cy="180" r="46" fill="#FFFFFF" fill-opacity="0.18"/>
    <text x="105" y="360" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="800">PRO TITANIUM</text>
  </g>
  <g transform="translate(410, 290)">
    <rect x="0" y="0" width="210" height="390" rx="22" fill="#1F242C" stroke="#FFD400" stroke-width="4"/>
    <rect x="12" y="14" width="186" height="362" rx="14" fill="url(#phoneScr2)"/>
    <!-- Rear Triple Camera Module badge -->
    <rect x="26" y="30" width="54" height="118" rx="16" fill="#0F172A" fill-opacity="0.85"/>
    <circle cx="53" cy="56" r="14" fill="#334155" stroke="#94A3B8" stroke-width="2"/>
    <circle cx="53" cy="89" r="14" fill="#334155" stroke="#94A3B8" stroke-width="2"/>
    <circle cx="53" cy="122" r="14" fill="#334155" stroke="#94A3B8" stroke-width="2"/>
    <text x="105" y="330" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="800">ULTRA 5G</text>
  </g>

  <!-- Offer Pills -->
  <rect x="44" y="730" width="326" height="72" rx="10" fill="#FFD400"/>
  <text x="207" y="775" text-anchor="middle" fill="#111214" font-family="'Segoe UI', Arial, sans-serif" font-size="23" font-weight="900">0% INSTALLMENT</text>
  <rect x="398" y="730" width="326" height="72" rx="10" fill="#232830" stroke="#FFD400" stroke-width="3"/>
  <text x="561" y="775" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="23" font-weight="900">TRADE-IN PROGRAM</text>

  <rect x="44" y="824" width="680" height="82" rx="10" fill="#1E242E"/>
  <text x="384" y="862" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="800">WARRANTY SERVICE • CUSTOMER SERVICE</text>
  <text x="384" y="892" text-anchor="middle" fill="#94A3B8" font-family="'Segoe UI', Arial, sans-serif" font-size="18" font-weight="600">Simulated Educational Storefront — LifeLingo City</text>

  <image href="${mainLogoUri}" x="194" y="920" width="380" height="76" preserveAspectRatio="xMidYMid meet"/>
</svg>`;

// 4. Right Laptop & Tablet Promotional Poster (768 x 1024)
const promoLaptopsSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 768 1024" width="768" height="1024">
  <defs>
    <linearGradient id="bgLap" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#181C24"/>
      <stop offset="100%" stop-color="#0B0D11"/>
    </linearGradient>
    <linearGradient id="lapScr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0284C7"/>
      <stop offset="50%" stop-color="#4F46E5"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
  </defs>
  <rect width="768" height="1024" fill="url(#bgLap)"/>
  <rect x="0" y="0" width="768" height="18" fill="#FFD400"/>
  <rect x="0" y="1006" width="768" height="18" fill="#FFD400"/>

  <rect x="44" y="48" width="680" height="72" rx="10" fill="#FFD400"/>
  <text x="384" y="96" text-anchor="middle" fill="#111214" font-family="'Segoe UI', Arial, sans-serif" font-size="34" font-weight="900" letter-spacing="3">SPECIAL OFFERS • LAPTOPS</text>

  <text x="384" y="176" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="40" font-weight="900">MACBOOK &amp; ULTRABOOKS</text>
  <text x="384" y="220" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="700" letter-spacing="2">Laptops • iPads • Tablets • Accessories</text>

  <!-- Modern Laptop Illustration -->
  <g transform="translate(84, 290)">
    <rect x="44" y="0" width="512" height="316" rx="16" fill="#2A303A" stroke="#94A3B8" stroke-width="5"/>
    <rect x="60" y="16" width="480" height="284" rx="6" fill="url(#lapScr)"/>
    <text x="300" y="152" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="36" font-weight="900" letter-spacing="3">ULTRA THIN PRO</text>
    <text x="300" y="196" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700">SIMULATED PRICE FROM $599</text>
    <polygon points="0,316 600,316 566,348 34,348" fill="#CBD5E1"/>
    <rect x="240" y="322" width="120" height="8" rx="4" fill="#64748B"/>
  </g>

  <rect x="44" y="700" width="680" height="106" rx="12" fill="#FFD400"/>
  <text x="384" y="746" text-anchor="middle" fill="#111214" font-family="'Segoe UI', Arial, sans-serif" font-size="28" font-weight="900">INSTALLMENT PAYMENT • 0% INTEREST</text>
  <text x="384" y="786" text-anchor="middle" fill="#111214" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="800">PRODUCT CONSULTATION • OFFICIAL WARRANTY</text>

  <rect x="44" y="828" width="680" height="74" rx="10" fill="#1E242E"/>
  <text x="384" y="874" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700">OPEN DAILY: ${config.openingHours}  •  LIFELINGO CITY</text>

  <image href="${mainLogoUri}" x="194" y="918" width="380" height="76" preserveAspectRatio="xMidYMid meet"/>
</svg>`;

// 5. Vertical Digital Advertising Screen (512 x 896)
const digitalScreenSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 896" width="512" height="896">
  <rect width="512" height="896" fill="#0B0D11"/>
  <rect x="0" y="0" width="512" height="14" fill="#FFD400"/>
  <rect x="0" y="882" width="512" height="14" fill="#FFD400"/>
  <image href="${iconLogoUri}" x="176" y="34" width="160" height="160" preserveAspectRatio="xMidYMid meet"/>
  <text x="256" y="232" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="34" font-weight="900" letter-spacing="2">SPECIAL OFFERS</text>
  <text x="256" y="268" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700">thegioididong.com</text>

  <g font-family="'Segoe UI', Arial, sans-serif">
    ${[
      ["SMARTPHONES", "iPhone • Samsung • OPPO • Xiaomi"],
      ["LAPTOPS & TABLETS", "MacBook • Windows • iPad"],
      ["SMARTWATCHES", "Watch • Earbuds • Headphones"],
      ["ACCESSORIES", "Cases • Chargers • Power Banks"],
      ["SERVICES", "Trade-in • Warranty • Installment"],
    ]
      .map(
        ([t, sub], i) => `
      <rect x="30" y="${302 + i * 96}" width="452" height="80" rx="10" fill="${i % 2 === 0 ? "#1A1F28" : "#141820"}" stroke="#FFD400" stroke-width="2" stroke-opacity="0.5"/>
      <text x="256" y="${338 + i * 96}" text-anchor="middle" fill="#FFD400" font-size="24" font-weight="900">${t}</text>
      <text x="256" y="${368 + i * 96}" text-anchor="middle" fill="#E2E8F0" font-size="18" font-weight="600">${sub}</text>
    `,
      )
      .join("")}
  </g>

  <rect x="30" y="794" width="452" height="66" rx="10" fill="#FFD400"/>
  <text x="256" y="836" text-anchor="middle" fill="#111214" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="900">OPEN: ${config.openingHours}</text>
</svg>`;

// 6. Interior Service Counter Wall Banner (1024 x 256)
const interiorBannerSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 256" width="1024" height="256">
  <rect width="1024" height="256" fill="#0B0D11"/>
  <rect x="0" y="0" width="1024" height="14" fill="#FFD400"/>
  <rect x="0" y="242" width="1024" height="14" fill="#FFD400"/>
  <image href="${iconLogoUri}" x="36" y="48" width="156" height="156" preserveAspectRatio="xMidYMid meet"/>
  <text x="600" y="96" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="40" font-weight="900" letter-spacing="3">CUSTOMER SERVICE  •  CHECKOUT</text>
  <text x="600" y="150" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="28" font-weight="800" letter-spacing="2">PRODUCT CONSULTATION  •  WARRANTY SERVICE</text>
  <text x="600" y="202" text-anchor="middle" fill="#CBD5E1" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="2">TRADE-IN PROGRAM  •  INSTALLMENT PAYMENT  •  EXIT</text>
</svg>`;

// 7. Glossy Smartphone Screen UI Texture (256 x 512)
const phoneScreenSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 512" width="256" height="512">
  <defs>
    <linearGradient id="pwall" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2563EB"/>
      <stop offset="48%" stop-color="#7C3AED"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </linearGradient>
  </defs>
  <rect width="256" height="512" fill="url(#pwall)"/>
  <rect x="86" y="14" width="84" height="18" rx="9" fill="#000000"/>
  <text x="128" y="98" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="54" font-weight="800">09:41</text>
  <text x="128" y="130" text-anchor="middle" fill="#FDE68A" font-family="'Segoe UI', Arial, sans-serif" font-size="18" font-weight="700">LIFELINGO 5G</text>
  ${[0, 1, 2]
    .map((r) =>
      [0, 1, 2, 3]
        .map(
          (c) =>
            `<rect x="${24 + c * 54}" y="${180 + r * 62}" width="40" height="40" rx="10" fill="${
              ["#38BDF8", "#34D399", "#FBBF24", "#F472B6", "#A78BFA", "#FB7185"][(r * 4 + c) % 6]
            }"/>`,
        )
        .join(""),
    )
    .join("")}
  <rect x="20" y="438" width="216" height="56" rx="18" fill="#FFFFFF" fill-opacity="0.26"/>
</svg>`;

// 8. Glossy Laptop Desktop Screen Texture (512 x 320)
const laptopScreenSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 320" width="512" height="320">
  <defs>
    <linearGradient id="lwall" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0EA5E9"/>
      <stop offset="50%" stop-color="#4F46E5"/>
      <stop offset="100%" stop-color="#1E1B4B"/>
    </linearGradient>
  </defs>
  <rect width="512" height="320" fill="url(#lwall)"/>
  <rect x="0" y="0" width="512" height="22" fill="#0F172A" fill-opacity="0.65"/>
  <rect x="34" y="44" width="210" height="190" rx="10" fill="#FFFFFF" fill-opacity="0.92"/>
  <rect x="46" y="58" width="186" height="20" rx="4" fill="#FFD400"/>
  <rect x="46" y="88" width="140" height="12" rx="4" fill="#334155"/>
  <rect x="46" y="110" width="170" height="10" rx="4" fill="#94A3B8"/>
  <rect x="46" y="132" width="186" height="86" rx="6" fill="#E2E8F0"/>
  <rect x="266" y="58" width="212" height="162" rx="10" fill="#0F172A" fill-opacity="0.82"/>
  <text x="372" y="132" text-anchor="middle" fill="#FFD400" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="900">PRO STUDIO</text>
  <text x="372" y="164" text-anchor="middle" fill="#E2E8F0" font-family="'Segoe UI', Arial, sans-serif" font-size="16" font-weight="600">thegioididong.com</text>
  <rect x="116" y="276" width="280" height="30" rx="12" fill="#FFFFFF" fill-opacity="0.28"/>
</svg>`;

const jobs = [
  { name: "main-fascia-sign.png", svg: mainFasciaSvg, w: 2048, h: 384 },
  { name: "canopy-fascia.png", svg: canopyFasciaSvg, w: 1536, h: 128 },
  { name: "promo-smartphones.png", svg: promoSmartphonesSvg, w: 768, h: 1024 },
  { name: "promo-laptops.png", svg: promoLaptopsSvg, w: 768, h: 1024 },
  { name: "digital-ad-screen.png", svg: digitalScreenSvg, w: 512, h: 896 },
  { name: "interior-service-banner.png", svg: interiorBannerSvg, w: 1024, h: 256 },
  { name: "phone-screen-ui.png", svg: phoneScreenSvg, w: 256, h: 512 },
  { name: "laptop-screen-ui.png", svg: laptopScreenSvg, w: 512, h: 320 },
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
    console.log(`[tgdd-tex] rendered ${job.name} (${job.w}x${job.h}, ${buf.length} bytes)`);
  }
} finally {
  await browser.close();
}
