import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/vinmec");
const officialDir = path.join(brandDir, "official");
const texDir = path.join(brandDir, "textures");
const pubTexDir = path.resolve("src/fe/public/assets/brands/vinmec/textures");

mkdirSync(texDir, { recursive: true });
mkdirSync(pubTexDir, { recursive: true });

const config = JSON.parse(readFileSync(path.join(brandDir, "brand.config.json"), "utf8"));
const officialSvgDataUri =
  "data:image/svg+xml;base64," +
  readFileSync(path.join(officialDir, "vinmec-official.svg")).toString("base64");

// 1. Main Illuminated Facade Signboard (2048 x 384 -> exact 5.333:1 ratio matching 6.72m x 1.26m mesh)
const mainFasciaSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 384" width="2048" height="384">
  <defs>
    <linearGradient id="bgWhite" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#F2F6FA"/>
    </linearGradient>
  </defs>
  <rect width="2048" height="384" fill="url(#bgWhite)"/>
  <!-- Official Vinmec Deep Blue & Gold Top/Bottom Architectural Accent Bars -->
  <rect x="0" y="0" width="2048" height="20" fill="#00549A"/>
  <rect x="0" y="20" width="2048" height="6" fill="#D49B2A"/>
  <rect x="0" y="358" width="2048" height="6" fill="#D49B2A"/>
  <rect x="0" y="364" width="2048" height="20" fill="#00549A"/>

  <!-- Official Vinmec Vector Logo (128x80 = exact 1.6:1 ratio -> 424 x 265) -->
  <image href="${officialSvgDataUri}" x="190" y="58" width="424" height="265" preserveAspectRatio="xMidYMid meet"/>

  <!-- Vertical Gold Divider -->
  <rect x="668" y="72" width="4" height="240" fill="#D49B2A" opacity="0.85"/>

  <!-- Secondary English Healthcare Identity -->
  <text x="1336" y="160" text-anchor="middle" fill="#00549A" font-family="'Segoe UI', Georgia, serif" font-size="68" font-weight="800" letter-spacing="6">INTERNATIONAL CLINIC</text>
  <line x1="756" y1="194" x2="1916" y2="194" stroke="#D49B2A" stroke-width="3" opacity="0.7"/>
  <text x="1336" y="252" text-anchor="middle" fill="#0B2C52" font-family="'Segoe UI', Arial, sans-serif" font-size="26" font-weight="700" letter-spacing="3">GENERAL CONSULTATION  •  HEALTH CHECK-UP  •  MEDICAL SERVICES</text>
  <text x="1336" y="302" text-anchor="middle" fill="#4A6583" font-family="'Segoe UI', Arial, sans-serif" font-size="23" font-weight="600" letter-spacing="3">RECEPTION  •  PATIENT REGISTRATION  •  APPOINTMENT DESK</text>
</svg>`;

// 2. Slim Entrance Canopy Fascia (1536 x 128 -> exact 12:1 ratio matching 2.88m x 0.24m canopy)
const canopyFasciaSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 128" width="1536" height="128">
  <rect width="1536" height="128" fill="#0B2C52"/>
  <rect x="0" y="0" width="1536" height="8" fill="#D49B2A"/>
  <rect x="0" y="120" width="1536" height="8" fill="#D49B2A"/>
  <text x="768" y="60" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="38" font-weight="800" letter-spacing="6">VINMEC INTERNATIONAL CLINIC  •  MAIN ENTRANCE</text>
  <text x="768" y="100" text-anchor="middle" fill="#F2C864" font-family="'Segoe UI', Arial, sans-serif" font-size="23" font-weight="700" letter-spacing="4">RECEPTION  •  PATIENT REGISTRATION  •  OPEN DAILY ${config.openingHours}</text>
</svg>`;

// 3. Projecting Double-Sided Blade Sign (512 x 512)
const bladeSignSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" fill="#FFFFFF"/>
  <rect x="12" y="12" width="488" height="488" rx="18" fill="none" stroke="#00549A" stroke-width="14"/>
  <rect x="28" y="28" width="456" height="456" rx="10" fill="none" stroke="#D49B2A" stroke-width="4"/>
  <image href="${officialSvgDataUri}" x="56" y="76" width="400" height="250" preserveAspectRatio="xMidYMid meet"/>
  <rect x="44" y="346" width="424" height="106" rx="10" fill="#00549A"/>
  <text x="256" y="394" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="30" font-weight="800" letter-spacing="3">INTERNATIONAL</text>
  <text x="256" y="434" text-anchor="middle" fill="#F2C864" font-family="'Segoe UI', Arial, sans-serif" font-size="30" font-weight="800" letter-spacing="5">CLINIC</text>
</svg>`;

// 4. Lobby Back Wall Official Vinmec Feature Panel (1280 x 640)
const lobbyBrandWallSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 640" width="1280" height="640">
  <rect width="1280" height="640" fill="#F7F9FC"/>
  <rect x="0" y="0" width="1280" height="22" fill="#00549A"/>
  <rect x="0" y="618" width="1280" height="22" fill="#00549A"/>
  <rect x="34" y="42" width="1212" height="556" rx="12" fill="none" stroke="#D49B2A" stroke-width="4" opacity="0.65"/>
  <image href="${officialSvgDataUri}" x="340" y="76" width="600" height="375" preserveAspectRatio="xMidYMid meet"/>
  <text x="640" y="510" text-anchor="middle" fill="#00549A" font-family="'Segoe UI', Arial, sans-serif" font-size="42" font-weight="800" letter-spacing="6">INTERNATIONAL CLINIC</text>
  <text x="640" y="562" text-anchor="middle" fill="#4A6583" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="700" letter-spacing="4">RECEPTION  •  APPOINTMENT DESK  •  MEDICAL SERVICES</text>
</svg>`;

// 5. Left Window — Health Information & Medical Services Poster (768 x 1024)
const healthInfoPosterSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 768 1024" width="768" height="1024">
  <rect width="768" height="1024" fill="#FFFFFF"/>
  <rect x="16" y="16" width="736" height="992" rx="12" fill="none" stroke="#00549A" stroke-width="10"/>
  <rect x="26" y="26" width="716" height="220" fill="#F2F6FA"/>
  <image href="${officialSvgDataUri}" x="234" y="42" width="300" height="188" preserveAspectRatio="xMidYMid meet"/>
  <rect x="26" y="246" width="716" height="72" fill="#00549A"/>
  <text x="384" y="294" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="34" font-weight="800" letter-spacing="4">MEDICAL SERVICES</text>

  <g font-family="'Segoe UI', Arial, sans-serif">
    ${[
      ["GENERAL CONSULTATION", "Primary care & specialist doctors"],
      ["HEALTH CHECK-UP", "Annual comprehensive screening"],
      ["PATIENT REGISTRATION", "Fast check-in at Reception Desk"],
      ["APPOINTMENT DESK", "Scheduled visits & follow-ups"],
      ["WAITING AREA", "Comfortable patient lounge"],
    ]
      .map(
        ([title, sub], i) => `
      <rect x="54" y="${354 + i * 104}" width="660" height="86" rx="10" fill="${i % 2 === 0 ? "#F2F7FC" : "#FFFFFF"}" stroke="#D8E4F0" stroke-width="2"/>
      <rect x="54" y="${354 + i * 104}" width="10" height="86" rx="4" fill="#D49B2A"/>
      <text x="86" y="${392 + i * 104}" fill="#00549A" font-size="25" font-weight="800">${title}</text>
      <text x="86" y="${424 + i * 104}" fill="#4A6583" font-size="20" font-weight="600">${sub}</text>
    `,
      )
      .join("")}
  </g>

  <rect x="44" y="886" width="680" height="94" rx="10" fill="#0B2C52"/>
  <text x="384" y="928" text-anchor="middle" fill="#F2C864" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="3">OPEN DAILY · ${config.openingHours}</text>
  <text x="384" y="962" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="20" font-weight="600">LIFELINGO CITY • INTERNATIONAL CLINIC</text>
</svg>`;

// 6. Appointment Information Digital Display (Left Window, 640 x 440)
const appointmentScreenSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 440" width="640" height="440">
  <rect width="640" height="440" fill="#0B2C52"/>
  <rect x="12" y="12" width="616" height="416" rx="10" fill="#FFFFFF"/>
  <rect x="12" y="12" width="616" height="78" rx="10" fill="#00549A"/>
  <text x="320" y="62" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="30" font-weight="800" letter-spacing="3">APPOINTMENT DESK • WAITING AREA</text>
  <g font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700">
    <rect x="34" y="114" width="572" height="62" rx="8" fill="#EFF6FF"/>
    <text x="56" y="153" fill="#00549A">Room 101 · General Consultation</text>
    <text x="584" y="153" text-anchor="end" fill="#16A34A">OPEN</text>

    <rect x="34" y="192" width="572" height="62" rx="8" fill="#F8FAFC"/>
    <text x="56" y="231" fill="#00549A">Room 102 · Health Check-up</text>
    <text x="584" y="231" text-anchor="end" fill="#16A34A">OPEN</text>

    <rect x="34" y="270" width="572" height="62" rx="8" fill="#EFF6FF"/>
    <text x="56" y="309" fill="#00549A">Desk 01 · Patient Registration</text>
    <text x="584" y="309" text-anchor="end" fill="#D49B2A">NOW SERVING</text>
  </g>
  <text x="320" y="392" text-anchor="middle" fill="#4A6583" font-family="'Segoe UI', Arial, sans-serif" font-size="20" font-weight="700">Please check in at Reception upon arrival</text>
</svg>`;

// 7. Queue Number Display LED (Right Window Reception, 512 x 256)
const queueDisplaySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 256" width="512" height="256">
  <rect width="512" height="256" fill="#0A192F"/>
  <rect x="10" y="10" width="492" height="236" rx="8" fill="none" stroke="#D49B2A" stroke-width="5"/>
  <rect x="16" y="16" width="480" height="58" fill="#00549A"/>
  <text x="256" y="54" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="3">PATIENT REGISTRATION QUEUE</text>
  <text x="150" y="122" text-anchor="middle" fill="#93C5FD" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700">TICKET</text>
  <text x="366" y="122" text-anchor="middle" fill="#93C5FD" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700">RECEPTION</text>
  <text x="150" y="206" text-anchor="middle" fill="#38BDF8" font-family="Consolas, monospace" font-size="76" font-weight="900">V-012</text>
  <text x="366" y="206" text-anchor="middle" fill="#F2C864" font-family="Consolas, monospace" font-size="76" font-weight="900">01</text>
</svg>`;

// 8. Reception Counter Header Sign (Right Window, 1024 x 256)
const receptionBannerSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 256" width="1024" height="256">
  <rect width="1024" height="256" fill="#00549A"/>
  <rect x="0" y="0" width="1024" height="12" fill="#D49B2A"/>
  <rect x="0" y="244" width="1024" height="12" fill="#D49B2A"/>
  <text x="512" y="96" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="52" font-weight="900" letter-spacing="5">RECEPTION  •  PATIENT REGISTRATION</text>
  <text x="512" y="156" text-anchor="middle" fill="#F2C864" font-family="'Segoe UI', Arial, sans-serif" font-size="32" font-weight="800" letter-spacing="4">APPOINTMENT DESK  •  HEALTH CHECK-UP</text>
  <text x="512" y="210" text-anchor="middle" fill="#DBEAFE" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="700" letter-spacing="3">GENERAL CONSULTATION  •  MEDICAL SERVICES</text>
</svg>`;

const jobs = [
  { name: "main-fascia-sign.png", svg: mainFasciaSvg, w: 2048, h: 384 },
  { name: "canopy-fascia.png", svg: canopyFasciaSvg, w: 1536, h: 128 },
  { name: "blade-sign.png", svg: bladeSignSvg, w: 512, h: 512 },
  { name: "lobby-brand-wall.png", svg: lobbyBrandWallSvg, w: 1280, h: 640 },
  { name: "health-info-poster.png", svg: healthInfoPosterSvg, w: 768, h: 1024 },
  { name: "appointment-screen.png", svg: appointmentScreenSvg, w: 640, h: 440 },
  { name: "queue-display.png", svg: queueDisplaySvg, w: 512, h: 256 },
  { name: "reception-banner.png", svg: receptionBannerSvg, w: 1024, h: 256 },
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
    console.log(`[vinmec-tex] rendered ${job.name} (${job.w}x${job.h}, ${buf.length} bytes)`);
  }
} finally {
  await browser.close();
}
