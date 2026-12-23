import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/fpt-university");
const texDir = path.join(brandDir, "textures");
const pubTexDir = path.resolve("src/fe/public/assets/brands/fpt-university/textures");

mkdirSync(texDir, { recursive: true });
mkdirSync(pubTexDir, { recursive: true });

// 1. Primary Storefront Fascia Sign (English primary + Vietnamese secondary)
const storefrontSignSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 320" width="2048" height="320">
  <rect width="2048" height="320" fill="#1E232A"/>
  <rect x="0" y="0" width="2048" height="16" fill="#F27125"/>
  <rect x="0" y="304" width="2048" height="16" fill="#F27125"/>
  <rect x="28" y="34" width="14" height="252" rx="7" fill="#F27125"/>
  <rect x="2006" y="34" width="14" height="252" rx="7" fill="#F27125"/>
  <text x="1024" y="168" text-anchor="middle" fill="#FFFFFF"
    font-family="'Segoe UI', 'Helvetica Neue', Arial, sans-serif"
    font-size="112" font-weight="800" letter-spacing="10">FPT UNIVERSITY LIBRARY</text>
  <text x="1024" y="254" text-anchor="middle" fill="#FFA266"
    font-family="'Segoe UI', 'Helvetica Neue', Arial, sans-serif"
    font-size="54" font-weight="700" letter-spacing="8">THƯ VIỆN ĐẠI HỌC FPT</text>
</svg>`;

// 2. Left Entrance Architectural Info Board (Opening Hours & Student Services)
const hoursBoardSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 768" width="512" height="768">
  <rect width="512" height="768" fill="#F5F6F8"/>
  <rect x="12" y="12" width="488" height="744" rx="10" fill="none" stroke="#F27125" stroke-width="10"/>
  <rect x="22" y="22" width="468" height="128" fill="#F27125"/>
  <text x="256" y="78" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="34" font-weight="800" letter-spacing="2">LIBRARY ENTRANCE</text>
  <text x="256" y="120" text-anchor="middle" fill="#FFF3E8" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="3">THƯ VIỆN ĐẠI HỌC FPT</text>

  <text x="44" y="202" fill="#F27125" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="800">OPENING HOURS</text>
  <line x1="44" y1="216" x2="468" y2="216" stroke="#D8DDE4" stroke-width="3"/>
  <g font-family="'Segoe UI', Arial, sans-serif" font-size="23" font-weight="600" fill="#20242A">
    <text x="44" y="256">Mon – Fri</text><text x="468" y="256" text-anchor="end" fill="#0066B3">07:30 – 21:00</text>
    <text x="44" y="294">Sat – Sun</text><text x="468" y="294" text-anchor="end" fill="#0066B3">08:00 – 18:00</text>
  </g>

  <text x="44" y="362" fill="#F27125" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="800">STUDENT SERVICES</text>
  <line x1="44" y1="376" x2="468" y2="376" stroke="#D8DDE4" stroke-width="3"/>
  <g font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="600" fill="#20242A">
    <text x="44" y="416">• BOOK BORROWING &amp; RENEWAL</text>
    <text x="44" y="456">• 24/7 BOOK RETURN DROP BOX</text>
    <text x="44" y="496">• QUIET STUDY ZONE (2F)</text>
    <text x="44" y="536">• GROUP STUDY ROOMS</text>
    <text x="44" y="576">• DIGITAL LIBRARY ACCESS</text>
    <text x="44" y="616">• RESEARCH RESOURCES</text>
  </g>

  <rect x="34" y="654" width="444" height="78" rx="8" fill="#1E232A"/>
  <text x="256" y="690" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="21" font-weight="700">STUDENT ID REQUIRED FOR CHECKOUT</text>
  <text x="256" y="718" text-anchor="middle" fill="#FFA266" font-family="'Segoe UI', Arial, sans-serif" font-size="18" font-weight="600">PLEASE KEEP SILENCE IN READING AREA</text>
</svg>`;

// 3. Right Entrance / Digital Information Display Board
const infoBoardSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 768" width="512" height="768">
  <rect width="512" height="768" fill="#18202A"/>
  <rect x="12" y="12" width="488" height="744" rx="10" fill="none" stroke="#F27125" stroke-width="8"/>
  <rect x="24" y="24" width="464" height="116" rx="6" fill="#0066B3"/>
  <text x="256" y="74" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="30" font-weight="800" letter-spacing="2">DIGITAL LIBRARY</text>
  <text x="256" y="114" text-anchor="middle" fill="#CBE6FF" font-family="'Segoe UI', Arial, sans-serif" font-size="20" font-weight="600">RESEARCH RESOURCES · E-BOOKS</text>

  <g font-family="'Segoe UI', Arial, sans-serif">
    <rect x="36" y="168" width="440" height="112" rx="8" fill="#222D3B" stroke="#F27125" stroke-width="3"/>
    <text x="58" y="212" fill="#FFA266" font-size="24" font-weight="800">READING AREA</text>
    <text x="58" y="248" fill="#E8EEF5" font-size="20">1F: English, IT &amp; Business Collection</text>

    <rect x="36" y="302" width="440" height="112" rx="8" fill="#222D3B" stroke="#0DB14B" stroke-width="3"/>
    <text x="58" y="346" fill="#6EE79E" font-size="24" font-weight="800">QUIET STUDY ZONE</text>
    <text x="58" y="382" fill="#E8EEF5" font-size="20">Individual Desks · Power Outlets · Wi-Fi</text>

    <rect x="36" y="436" width="440" height="112" rx="8" fill="#222D3B" stroke="#0066B3" stroke-width="3"/>
    <text x="58" y="480" fill="#7CC4FF" font-size="24" font-weight="800">GROUP STUDY ROOM</text>
    <text x="58" y="516" fill="#E8EEF5" font-size="20">Book Online · Whiteboard &amp; Display</text>
  </g>

  <rect x="36" y="582" width="440" height="146" rx="8" fill="#F27125"/>
  <text x="256" y="632" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="28" font-weight="800">FREE CAMPUS WI-FI</text>
  <text x="256" y="672" text-anchor="middle" fill="#FFF4EC" font-family="'Segoe UI', Arial, sans-serif" font-size="21" font-weight="600">FPTU-Library-5G · Academic Portal</text>
  <text x="256" y="706" text-anchor="middle" fill="#1E232A" font-family="'Segoe UI', Arial, sans-serif" font-size="18" font-weight="800">PRESS E AT ENTRANCE TO ENTER</text>
</svg>`;

// 4. Exterior Window Bookshelf Display (English, Programming, Business, Journals)
const bookDisplaySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 512" width="1024" height="512">
  <rect width="1024" height="512" fill="#3B2B1E"/>
  <!-- 3 Wooden shelves -->
  <rect x="16" y="16" width="992" height="150" fill="#281E16"/>
  <rect x="16" y="182" width="992" height="150" fill="#281E16"/>
  <rect x="16" y="348" width="992" height="148" fill="#281E16"/>
  <rect x="0" y="166" width="1024" height="16" fill="#B87D4B"/>
  <rect x="0" y="332" width="1024" height="16" fill="#B87D4B"/>
  <rect x="0" y="496" width="1024" height="16" fill="#B87D4B"/>

  <!-- Row 1: Programming & CS Books + Feature Covers -->
  <g font-family="'Segoe UI', Arial, sans-serif" font-weight="800">
    <rect x="34" y="30" width="92" height="134" rx="4" fill="#F27125"/>
    <text x="80" y="84" text-anchor="middle" fill="#FFFFFF" font-size="17">CLEAN</text>
    <text x="80" y="106" text-anchor="middle" fill="#FFFFFF" font-size="17">CODE</text>

    <rect x="136" y="34" width="92" height="130" rx="4" fill="#0066B3"/>
    <text x="182" y="86" text-anchor="middle" fill="#FFFFFF" font-size="15">PYTHON</text>
    <text x="182" y="108" text-anchor="middle" fill="#CBE6FF" font-size="13">AI &amp; DATA</text>

    <rect x="238" y="28" width="96" height="136" rx="4" fill="#0DB14B"/>
    <text x="286" y="82" text-anchor="middle" fill="#FFFFFF" font-size="14">ENGLISH</text>
    <text x="286" y="104" text-anchor="middle" fill="#FFFFFF" font-size="13">GRAMMAR</text>

    <!-- Upright spines -->
    <rect x="352" y="36" width="28" height="128" fill="#D95B16"/>
    <rect x="384" y="42" width="24" height="122" fill="#2B5B84"/>
    <rect x="412" y="32" width="30" height="132" fill="#E8EEF5"/>
    <rect x="446" y="46" width="26" height="118" fill="#1F7A54"/>
    <rect x="476" y="34" width="32" height="130" fill="#C44D29"/>
    <rect x="512" y="40" width="26" height="124" fill="#3B4D61"/>

    <rect x="556" y="30" width="102" height="134" rx="4" fill="#1E232A" stroke="#F27125" stroke-width="3"/>
    <text x="607" y="80" text-anchor="middle" fill="#FFA266" font-size="14">ALGORITHMS</text>
    <text x="607" y="104" text-anchor="middle" fill="#FFFFFF" font-size="13">4TH EDITION</text>

    <rect x="670" y="34" width="98" height="130" rx="4" fill="#F5F6F8"/>
    <text x="719" y="84" text-anchor="middle" fill="#1E232A" font-size="14">BUSINESS</text>
    <text x="719" y="106" text-anchor="middle" fill="#F27125" font-size="13">STRATEGY</text>

    <rect x="784" y="38" width="28" height="126" fill="#0066B3"/>
    <rect x="816" y="30" width="32" height="134" fill="#F27125"/>
    <rect x="852" y="44" width="24" height="120" fill="#0DB14B"/>
    <rect x="880" y="36" width="30" height="128" fill="#8C4A27"/>
    <rect x="914" y="42" width="28" height="122" fill="#2E3B4E"/>
    <rect x="946" y="32" width="34" height="132" fill="#E59A3C"/>
  </g>

  <!-- Row 2: Academic Journals & Business -->
  <g font-family="'Segoe UI', Arial, sans-serif" font-weight="800">
    <rect x="34" y="196" width="104" height="134" rx="4" fill="#004C8C"/>
    <text x="86" y="248" text-anchor="middle" fill="#FFFFFF" font-size="16">IEEE</text>
    <text x="86" y="270" text-anchor="middle" fill="#CBE6FF" font-size="12">JOURNAL</text>

    <rect x="148" y="200" width="100" height="130" rx="4" fill="#C93B2B"/>
    <text x="198" y="252" text-anchor="middle" fill="#FFFFFF" font-size="15">ECONOMICS</text>
    <text x="198" y="274" text-anchor="middle" fill="#FFE2CC" font-size="12">REVIEW</text>

    <rect x="262" y="204" width="28" height="126" fill="#F27125"/>
    <rect x="294" y="196" width="30" height="134" fill="#32527B"/>
    <rect x="328" y="210" width="26" height="120" fill="#1D7A46"/>
    <rect x="358" y="200" width="28" height="130" fill="#D4A359"/>

    <rect x="404" y="196" width="112" height="134" rx="4" fill="#F27125"/>
    <text x="460" y="246" text-anchor="middle" fill="#FFFFFF" font-size="15">IELTS</text>
    <text x="460" y="268" text-anchor="middle" fill="#FFF3E8" font-size="13">ACADEMIC</text>

    <rect x="530" y="200" width="104" height="130" rx="4" fill="#20242A"/>
    <text x="582" y="250" text-anchor="middle" fill="#6EE79E" font-size="14">TYPESCRIPT</text>
    <text x="582" y="272" text-anchor="middle" fill="#FFFFFF" font-size="12">HANDBOOK</text>

    <rect x="648" y="202" width="28" height="128" fill="#0066B3"/>
    <rect x="680" y="196" width="26" height="134" fill="#E8EEF5"/>
    <rect x="710" y="208" width="30" height="122" fill="#D95B16"/>
    <rect x="744" y="198" width="28" height="132" fill="#0DB14B"/>

    <rect x="788" y="196" width="108" height="134" rx="4" fill="#F5F6F8"/>
    <text x="842" y="248" text-anchor="middle" fill="#0066B3" font-size="14">FINANCE</text>
    <text x="842" y="270" text-anchor="middle" fill="#20242A" font-size="12">GLOBAL</text>

    <rect x="910" y="204" width="30" height="126" fill="#F27125"/>
    <rect x="944" y="198" width="34" height="132" fill="#2B5B84"/>
  </g>

  <!-- Row 3: Reference & Study Guides -->
  <g font-family="'Segoe UI', Arial, sans-serif" font-weight="800">
    <rect x="34" y="364" width="28" height="130" fill="#0DB14B"/>
    <rect x="66" y="370" width="26" height="124" fill="#F27125"/>
    <rect x="96" y="360" width="32" height="134" fill="#0066B3"/>
    <rect x="132" y="368" width="28" height="126" fill="#E8EEF5"/>

    <rect x="176" y="362" width="116" height="132" rx="4" fill="#1E232A"/>
    <text x="234" y="416" text-anchor="middle" fill="#FFFFFF" font-size="15">OXFORD</text>
    <text x="234" y="438" text-anchor="middle" fill="#FFA266" font-size="12">DICTIONARY</text>

    <rect x="308" y="364" width="110" height="130" rx="4" fill="#0066B3"/>
    <text x="363" y="416" text-anchor="middle" fill="#FFFFFF" font-size="14">MARKETING</text>
    <text x="363" y="438" text-anchor="middle" fill="#CBE6FF" font-size="12">PRINCIPLES</text>

    <rect x="434" y="368" width="30" height="126" fill="#D95B16"/>
    <rect x="468" y="362" width="28" height="132" fill="#2E3B4E"/>
    <rect x="500" y="372" width="26" height="122" fill="#0DB14B"/>
    <rect x="530" y="360" width="32" height="134" fill="#F27125"/>

    <rect x="578" y="362" width="112" height="132" rx="4" fill="#0DB14B"/>
    <text x="634" y="416" text-anchor="middle" fill="#FFFFFF" font-size="14">RESEARCH</text>
    <text x="634" y="438" text-anchor="middle" fill="#E8FFF0" font-size="12">METHODS</text>

    <rect x="706" y="366" width="106" height="128" rx="4" fill="#F5F6F8"/>
    <text x="759" y="416" text-anchor="middle" fill="#F27125" font-size="14">SPEAKING</text>
    <text x="759" y="438" text-anchor="middle" fill="#20242A" font-size="12">FLUENCY</text>

    <rect x="828" y="362" width="30" height="132" fill="#0066B3"/>
    <rect x="862" y="370" width="28" height="124" fill="#C44D29"/>
    <rect x="894" y="360" width="30" height="134" fill="#F27125"/>
    <rect x="928" y="368" width="28" height="126" fill="#2B5B84"/>
    <rect x="960" y="362" width="26" height="132" fill="#0DB14B"/>
  </g>
</svg>`;

// 5. Outdoor Book Return Box Front Panel
const bookReturnSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" fill="#F27125"/>
  <rect x="20" y="20" width="472" height="472" rx="14" fill="none" stroke="#FFFFFF" stroke-width="10"/>
  <rect x="64" y="64" width="384" height="58" rx="10" fill="#1E232A"/>
  <rect x="92" y="84" width="328" height="18" rx="6" fill="#0A0D10"/>
  <text x="256" y="216" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="56" font-weight="900">BOOK</text>
  <text x="256" y="282" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="56" font-weight="900">RETURN</text>
  <rect x="86" y="324" width="340" height="56" rx="8" fill="#1E232A"/>
  <text x="256" y="362" text-anchor="middle" fill="#FFA266" font-family="'Segoe UI', Arial, sans-serif" font-size="28" font-weight="800">24/7 DROP-OFF</text>
  <text x="256" y="438" text-anchor="middle" fill="#FFF3E8" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="700">FPT UNIVERSITY LIBRARY</text>
</svg>`;

// 6. Upper-floor Reflective Architectural Window Glass (bright daylight sky + warm interior study hint, NEVER black!)
const upperWindowSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0.25" y2="1">
      <stop offset="0%" stop-color="#9AC8E8"/>
      <stop offset="46%" stop-color="#76A8CC"/>
      <stop offset="78%" stop-color="#557D9B"/>
      <stop offset="100%" stop-color="#3F5F78"/>
    </linearGradient>
    <linearGradient id="studyGlow" x1="0.5" y1="1" x2="0.5" y2="0.25">
      <stop offset="0%" stop-color="#FFE0A6" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#FFE0A6" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <rect width="512" height="512" fill="url(#studyGlow)"/>
  <polygon points="36,0 184,0 44,512 -64,512" fill="#FFFFFF" opacity="0.26"/>
  <polygon points="244,0 318,0 178,512 104,512" fill="#FFFFFF" opacity="0.16"/>
  <g stroke="#FFFFFF" stroke-opacity="0.18" stroke-width="3">
    <line x1="0" y1="170" x2="512" y2="170"/>
    <line x1="0" y1="340" x2="512" y2="340"/>
  </g>
</svg>`;

const jobs = [
  { svg: storefrontSignSvg, w: 2048, h: 320, name: "storefront-sign.png" },
  { svg: hoursBoardSvg, w: 512, h: 768, name: "library-hours-board.png" },
  { svg: infoBoardSvg, w: 512, h: 768, name: "university-info-board.png" },
  { svg: bookDisplaySvg, w: 1024, h: 512, name: "book-display-shelf.png" },
  { svg: bookReturnSvg, w: 512, h: 512, name: "book-return-box.png" },
  { svg: upperWindowSvg, w: 512, h: 512, name: "upper-window-glass.png" },
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  for (const job of jobs) {
    await page.setViewportSize({ width: job.w, height: job.h });
    await page.setContent(
      `<!doctype html><html><head><style>html,body{margin:0;padding:0;width:100%;height:100%;background:transparent;overflow:hidden;}svg{display:block;width:100vw;height:100vh;}</style></head><body>${job.svg}</body></html>`,
    );
    const buf = await page.screenshot({ omitBackground: false });
    writeFileSync(path.join(texDir, job.name), buf);
    writeFileSync(path.join(pubTexDir, job.name), buf);
    console.log(`Rendered ${job.name} (${job.w}x${job.h}, ${(buf.length / 1024).toFixed(1)} KB)`);
  }
} finally {
  await browser.close();
}
