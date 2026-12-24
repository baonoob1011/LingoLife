import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/police-station");
const officialDir = path.join(brandDir, "official");
const texDir = path.join(brandDir, "textures");
const pubTexDir = path.resolve("src/fe/public/assets/brands/police-station/textures");

mkdirSync(texDir, { recursive: true });
mkdirSync(pubTexDir, { recursive: true });

const config = JSON.parse(readFileSync(path.join(brandDir, "brand.config.json"), "utf8"));

const toDataUri = (filePath) =>
  "data:image/png;base64," + readFileSync(filePath).toString("base64");

const nationalEmblemUri = toDataUri(path.join(officialDir, "emblem-of-vietnam.png"));
const policeEmblemUri = toDataUri(path.join(officialDir, "vn-police-emblem.png"));

// 1. Main Official Fascia Signboard (2048 x 232 -> exact 8.83:1 ratio matching 7.88m x 0.89m mesh!)
const mainFasciaSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 232" width="2048" height="232">
  <defs>
    <linearGradient id="bgBlue" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0E3E7A"/>
      <stop offset="100%" stop-color="#092952"/>
    </linearGradient>
  </defs>
  <rect width="2048" height="232" fill="url(#bgBlue)"/>
  <!-- Red & Gold Official Accent Borders -->
  <rect x="0" y="0" width="2048" height="10" fill="#C41E1E"/>
  <rect x="0" y="222" width="2048" height="10" fill="#C41E1E"/>
  <rect x="14" y="14" width="2020" height="204" rx="4" fill="none" stroke="#E8BF43" stroke-width="4"/>

  <!-- Official National Emblem (left, exact 519:529 ratio preserved: 174x177) -->
  <image href="${nationalEmblemUri}" x="56" y="27" width="174" height="177" preserveAspectRatio="xMidYMid meet"/>

  <!-- Official Vietnam People's Public Security Emblem (right, exact 512:414 ratio preserved: 208x168) -->
  <image href="${policeEmblemUri}" x="1784" y="32" width="208" height="168" preserveAspectRatio="xMidYMid meet"/>

  <!-- Center Official Typography -->
  <text x="1024" y="48" text-anchor="middle" fill="#F3D36B" font-family="'Segoe UI', 'Noto Sans', Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="3">THÀNH PHỐ LIFELINGO • MÔ PHỎNG GIÁO DỤC</text>
  <text x="1024" y="114" text-anchor="middle" fill="#FFD94A" font-family="'Segoe UI', 'Noto Sans', Arial, sans-serif" font-size="64" font-weight="900" letter-spacing="3">${config.wardNameVi}</text>
  <line x1="390" y1="128" x2="1658" y2="128" stroke="#E8BF43" stroke-width="2" stroke-opacity="0.85"/>
  <text x="1024" y="174" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', 'Noto Sans', Arial, sans-serif" font-size="42" font-weight="800" letter-spacing="8">POLICE STATION</text>
  <text x="1024" y="206" text-anchor="middle" fill="#CFE2FF" font-family="'Segoe UI', 'Noto Sans', Arial, sans-serif" font-size="20" font-weight="700" letter-spacing="4">PUBLIC ASSISTANCE  •  CITIZEN SERVICES  •  RECEPTION</text>
</svg>`;

// 2. Canopy Fascia Accent Banner (1536 x 116 -> exact 13.2:1 ratio matching 3.28m x 0.24m mesh)
const canopyFasciaSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 116" width="1536" height="116">
  <rect width="1536" height="116" fill="#B71C1C"/>
  <rect x="0" y="0" width="1536" height="6" fill="#E8BF43"/>
  <rect x="0" y="110" width="1536" height="6" fill="#E8BF43"/>
  <rect x="12" y="12" width="1512" height="92" fill="none" stroke="#F5D76E" stroke-width="2" stroke-opacity="0.75"/>
  <text x="768" y="58" text-anchor="middle" fill="#FFE066" font-family="'Segoe UI', Arial, sans-serif" font-size="38" font-weight="900" letter-spacing="5">CÔNG AN PHƯỜNG  •  POLICE STATION</text>
  <text x="768" y="92" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="4">VÌ NHÂN DÂN PHỤC VỤ  •  RECEPTION &amp; CITIZEN SERVICES</text>
</svg>`;

// 3. Outdoor Public Service Information Board (768 x 1024)
const publicInfoBoardSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 768 1024" width="768" height="1024">
  <rect width="768" height="1024" fill="#F8F6F0"/>
  <rect x="14" y="14" width="740" height="996" rx="8" fill="none" stroke="#0D386E" stroke-width="10"/>

  <!-- Official Header -->
  <rect x="24" y="24" width="720" height="176" fill="#0D386E"/>
  <rect x="24" y="192" width="720" height="10" fill="#C41E1E"/>
  <image href="${nationalEmblemUri}" x="46" y="42" width="124" height="126" preserveAspectRatio="xMidYMid meet"/>
  <text x="454" y="84" text-anchor="middle" fill="#FFD94A" font-family="'Segoe UI', Arial, sans-serif" font-size="34" font-weight="900" letter-spacing="2">CÔNG AN PHƯỜNG LÁ PHONG</text>
  <text x="454" y="128" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="30" font-weight="800" letter-spacing="3">PUBLIC INFORMATION BOARD</text>
  <text x="454" y="168" text-anchor="middle" fill="#CFE2FF" font-family="'Segoe UI', Arial, sans-serif" font-size="21" font-weight="700" letter-spacing="2">ADMINISTRATIVE &amp; CITIZEN SERVICES</text>

  <!-- Services List -->
  <g font-family="'Segoe UI', Arial, sans-serif">
    ${config.services
      .map((s, i) => {
        const y = 248 + i * 62;
        return `
      <rect x="44" y="${y - 30}" width="680" height="52" rx="6" fill="${i % 2 === 0 ? "#EDF2F9" : "#FFFFFF"}"/>
      <circle cx="68" cy="${y - 4}" r="7" fill="${i === 9 ? "#C41E1E" : "#0D386E"}"/>
      <text x="88" y="${y - 2}" fill="#0D386E" font-size="21" font-weight="800">${s.en}</text>
      <text x="710" y="${y - 2}" text-anchor="end" fill="#4A5568" font-size="18" font-weight="600">${s.vi}</text>
      `;
      })
      .join("")}
  </g>

  <!-- Educational Simulation Notice -->
  <rect x="40" y="874" width="688" height="114" rx="8" fill="#0D386E"/>
  <rect x="40" y="874" width="688" height="8" fill="#E8BF43"/>
  <text x="384" y="918" text-anchor="middle" fill="#FFD94A" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="900" letter-spacing="2">LIFELINGO CITY • EDUCATIONAL SIMULATION</text>
  <text x="384" y="950" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="19" font-weight="600">Fictional ward police station for English language practice.</text>
  <text x="384" y="975" text-anchor="middle" fill="#CFE2FF" font-family="'Segoe UI', Arial, sans-serif" font-size="17" font-weight="600">Simulated reports are NOT connected to real police services.</text>
</svg>`;

// 4. Administrative Service Signage Plaque (1024 x 640)
const serviceDirectorySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 640" width="1024" height="640">
  <rect width="1024" height="640" fill="#0D386E"/>
  <rect x="16" y="16" width="992" height="608" rx="8" fill="none" stroke="#E8BF43" stroke-width="6"/>
  <rect x="30" y="30" width="964" height="106" fill="#B71C1C"/>
  <text x="512" y="76" text-anchor="middle" fill="#FFD94A" font-family="'Segoe UI', Arial, sans-serif" font-size="36" font-weight="900" letter-spacing="3">CITIZEN SERVICES &amp; PUBLIC ASSISTANCE</text>
  <text x="512" y="116" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="700" letter-spacing="3">POLICE STATION  •  INFORMATION DESK</text>

  <g font-family="'Segoe UI', Arial, sans-serif" fill="#FFFFFF" font-size="30" font-weight="700">
    <text x="64" y="204" fill="#FFD94A">01</text><text x="128" y="204">Reception &amp; Information Desk</text>
    <text x="64" y="268" fill="#FFD94A">02</text><text x="128" y="268">Report an Incident</text>
    <text x="64" y="332" fill="#FFD94A">03</text><text x="128" y="332">Lost and Found  •  Lost Documents</text>
    <text x="64" y="396" fill="#FFD94A">04</text><text x="128" y="396">Identity Verification</text>
    <text x="64" y="460" fill="#FFD94A">05</text><text x="128" y="460">Administrative Services</text>
    <text x="64" y="524" fill="#FF8A80">06</text><text x="128" y="524">Emergency Assistance  •  Waiting Area</text>
  </g>
  <line x1="60" y1="556" x2="964" y2="556" stroke="#E8BF43" stroke-width="2" stroke-opacity="0.6"/>
  <text x="512" y="598" text-anchor="middle" fill="#CFE2FF" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="2">LIFELINGO CITY  •  FICTIONAL EDUCATIONAL SIMULATION</text>
</svg>`;

// 5. Interior Reception Backdrop Sign (1024 x 256)
const interiorReceptionSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 256" width="1024" height="256">
  <rect width="1024" height="256" fill="#0D386E"/>
  <rect x="0" y="0" width="1024" height="12" fill="#C41E1E"/>
  <rect x="0" y="244" width="1024" height="12" fill="#E8BF43"/>
  <image href="${nationalEmblemUri}" x="36" y="42" width="166" height="170" preserveAspectRatio="xMidYMid meet"/>
  <text x="580" y="96" text-anchor="middle" fill="#FFD94A" font-family="'Segoe UI', Arial, sans-serif" font-size="48" font-weight="900" letter-spacing="3">TIẾP CÔNG DÂN  •  RECEPTION</text>
  <text x="580" y="156" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="32" font-weight="700" letter-spacing="3">INFORMATION DESK  •  CITIZEN SERVICES</text>
  <text x="580" y="208" text-anchor="middle" fill="#CFE2FF" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="600" letter-spacing="2">LOST &amp; FOUND  •  REPORT AN INCIDENT  •  WAITING AREA</text>
</svg>`;

// 6. Queue Number Display LED (512 x 256)
const queueDisplaySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 256" width="512" height="256">
  <rect width="512" height="256" fill="#101820"/>
  <rect x="10" y="10" width="492" height="236" rx="8" fill="none" stroke="#3B5B85" stroke-width="6"/>
  <rect x="16" y="16" width="480" height="58" fill="#0D386E"/>
  <text x="256" y="54" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="26" font-weight="800" letter-spacing="3">QUEUE NUMBER • WAITING AREA</text>
  <text x="150" y="122" text-anchor="middle" fill="#9BB8D9" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700">TICKET</text>
  <text x="370" y="122" text-anchor="middle" fill="#9BB8D9" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700">COUNTER</text>
  <text x="150" y="206" text-anchor="middle" fill="#FF5252" font-family="Consolas, 'Courier New', monospace" font-size="78" font-weight="900">A-014</text>
  <text x="370" y="206" text-anchor="middle" fill="#FFD740" font-family="Consolas, 'Courier New', monospace" font-size="78" font-weight="900">01</text>
</svg>`;

// 7. Designated Police Parking Sign (512 x 640)
const parkingSignSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 640" width="512" height="640">
  <rect width="512" height="640" rx="22" fill="#FFFFFF"/>
  <rect x="14" y="14" width="484" height="612" rx="16" fill="none" stroke="#0D386E" stroke-width="14"/>
  <rect x="34" y="34" width="444" height="250" rx="12" fill="#0D386E"/>
  <text x="256" y="220" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="200" font-weight="900">P</text>
  <rect x="34" y="302" width="444" height="66" fill="#C41E1E"/>
  <text x="256" y="347" text-anchor="middle" fill="#FFD94A" font-family="'Segoe UI', Arial, sans-serif" font-size="32" font-weight="900" letter-spacing="2">XE CÔNG VỤ</text>
  <text x="256" y="430" text-anchor="middle" fill="#0D386E" font-family="'Segoe UI', Arial, sans-serif" font-size="38" font-weight="900">POLICE</text>
  <text x="256" y="478" text-anchor="middle" fill="#0D386E" font-family="'Segoe UI', Arial, sans-serif" font-size="34" font-weight="800">VEHICLES ONLY</text>
  <text x="256" y="544" text-anchor="middle" fill="#4A5568" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="700">DESIGNATED PARKING</text>
  <text x="256" y="586" text-anchor="middle" fill="#718096" font-family="'Segoe UI', Arial, sans-serif" font-size="20" font-weight="700">LIFELINGO CITY</text>
</svg>`;

// 8. Patrol Vehicle Side Livery Decal (1024 x 256)
const patrolLiverySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 256" width="1024" height="256">
  <rect width="1024" height="256" fill="#F4F6F8"/>
  <rect x="0" y="20" width="1024" height="24" fill="#0E6B3A"/>
  <rect x="0" y="212" width="1024" height="24" fill="#0D386E"/>
  <image href="${policeEmblemUri}" x="36" y="56" width="176" height="144" preserveAspectRatio="xMidYMid meet"/>
  <text x="604" y="128" text-anchor="middle" fill="#0D386E" font-family="'Segoe UI', Arial, sans-serif" font-size="60" font-weight="900" letter-spacing="4">CÔNG AN PHƯỜNG</text>
  <text x="604" y="186" text-anchor="middle" fill="#0E6B3A" font-family="'Segoe UI', Arial, sans-serif" font-size="36" font-weight="800" letter-spacing="6">POLICE  •  LIFELINGO CITY</text>
</svg>`;

const jobs = [
  { name: "main-fascia-sign.png", svg: mainFasciaSvg, w: 2048, h: 232 },
  { name: "canopy-fascia.png", svg: canopyFasciaSvg, w: 1536, h: 116 },
  { name: "public-info-board.png", svg: publicInfoBoardSvg, w: 768, h: 1024 },
  { name: "window-service-directory.png", svg: serviceDirectorySvg, w: 1024, h: 640 },
  { name: "office-interior-sign.png", svg: interiorReceptionSvg, w: 1024, h: 256 },
  { name: "queue-display.png", svg: queueDisplaySvg, w: 512, h: 256 },
  { name: "parking-sign.png", svg: parkingSignSvg, w: 512, h: 640 },
  { name: "patrol-livery.png", svg: patrolLiverySvg, w: 1024, h: 256 },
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
    console.log(`[police-tex] rendered ${job.name} (${job.w}x${job.h}, ${buf.length} bytes)`);
  }
} finally {
  await browser.close();
}
