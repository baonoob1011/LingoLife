/**
 * Generate crisp Hilton Hotel signage and PBR architectural textures using Chrome Canvas/HTML.
 * Embeds the exact downloaded official Hilton SVG/PNG logo without redrawing or approximation.
 */
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve("src/fe/node_modules/@playwright/test"));

const REPO = path.resolve(".");
const LOGO_PNG = path.join(REPO, "assets/brands/hilton/logo/hilton-official.png");
const TEX_DIR = path.join(REPO, "assets/brands/hilton/textures");
const PUB_TEX_DIR = path.join(REPO, "src/fe/public/assets/brands/hilton/textures");
mkdirSync(TEX_DIR, { recursive: true });
mkdirSync(PUB_TEX_DIR, { recursive: true });

const logoDataUri = "data:image/png;base64," + readFileSync(LOGO_PNG).toString("base64");

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function renderHtml(filename, width, height, html) {
  await page.setViewportSize({ width, height });
  await page.setContent(html, { waitUntil: "load" });
  const dst1 = path.join(TEX_DIR, filename);
  const dst2 = path.join(PUB_TEX_DIR, filename);
  await page.screenshot({ path: dst1, omitBackground: false });
  copyFileSync(dst1, dst2);
  console.log(`[hilton-tex] saved ${filename} (${width}x${height})`);
}

const commonStyle = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { overflow: hidden; font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif; }
  .white-logo { filter: brightness(0) invert(1); }
`;

// 1. Rooftop illuminated Hilton sign (2048x1024)
await renderHtml(
  "hilton-rooftop-sign.png",
  2048,
  1024,
  `<html><head><style>${commonStyle}
    body { width:2048px; height:1024px; background: linear-gradient(180deg,#081A2E 0%,#0E2E50 50%,#081A2E 100%);
      display:flex; align-items:center; justify-content:center; border: 18px solid #C5A56A; }
    img { max-width: 1580px; max-height: 780px; filter: brightness(0) invert(1) drop-shadow(0 0 28px rgba(255,244,214,0.85)); }
  </style></head><body><img src="${logoDataUri}" /></body></html>`,
);

// 2. Main entrance canopy fascia sign (2048x512)
await renderHtml(
  "hilton-canopy-sign.png",
  2048,
  512,
  `<html><head><style>${commonStyle}
    body { width:2048px; height:512px; background: linear-gradient(180deg,#0A223B 0%,#103357 55%,#081A2E 100%);
      border-top: 14px solid #C5A56A; border-bottom: 14px solid #C5A56A;
      display:flex; flex-direction:column; align-items:center; justify-content:center; gap: 18px; }
    img { height: 320px; filter: brightness(0) invert(1) drop-shadow(0 0 18px rgba(255,240,205,0.6)); }
    .sub { color: #E8D09B; font-size: 38px; font-weight: 700; letter-spacing: 8px; }
  </style></head><body>
    <img src="${logoDataUri}" />
    <div class="sub">MAIN ENTRANCE · HOTEL RECEPTION · CONCIERGE</div>
  </body></html>`,
);

// 3. Hotel Information Directory Board (1024x1280)
await renderHtml(
  "hilton-info-board.png",
  1024,
  1280,
  `<html><head><style>${commonStyle}
    body { width:1024px; height:1280px; background: linear-gradient(180deg,#081A2E 0%,#0D2A47 100%);
      padding: 46px; display:flex; flex-direction:column; border: 14px solid #C5A56A; color:#fff; }
    .frame { flex:1; border: 2px solid rgba(197,165,106,0.45); padding: 40px 54px; display:flex; flex-direction:column; }
    .hdr { display:flex; flex-direction:column; align-items:center; border-bottom: 3px solid #C5A56A; padding-bottom: 26px; margin-bottom: 28px; }
    .hdr img { height: 240px; filter: brightness(0) invert(1); margin-bottom: 18px; }
    .welcome { color:#E8D09B; font-size: 46px; font-weight: 700; letter-spacing: 6px; }
    .row { padding: 22px 0; border-bottom: 1px solid rgba(197,165,106,0.28); }
    .row:last-child { border-bottom: none; }
    .rt { font-size: 36px; font-weight: 700; letter-spacing: 2px; color: #FFFFFF; margin-bottom: 8px; }
    .rd { font-size: 28px; color: #C6D8EA; }
  </style></head><body><div class="frame">
    <div class="hdr">
      <img src="${logoDataUri}" />
      <div class="welcome">WELCOME TO HILTON</div>
    </div>
    <div class="row"><div class="rt">HOTEL RECEPTION · MAIN ENTRANCE</div><div class="rd">Ground Floor Lobby · Open 24 Hours</div></div>
    <div class="row"><div class="rt">CHECK-IN  /  CHECK-OUT</div><div class="rd">Check-in 14:00 · Check-out 12:00 · Express Key Drop</div></div>
    <div class="row"><div class="rt">GUEST SERVICES &amp; CONCIERGE</div><div class="rd">Bellboy Luggage Assistance · City Tours</div></div>
    <div class="row"><div class="rt">TAXI PICK-UP &amp; VALET PARKING</div><div class="rd">Covered Front Driveway · Xanh SM &amp; GrabBike</div></div>
  </div></body></html>`,
);

// 4. Taxi Pick-up & Valet Directional Sign (1024x512)
await renderHtml(
  "hilton-dropoff-sign.png",
  1024,
  512,
  `<html><head><style>${commonStyle}
    body { width:1024px; height:512px; background: linear-gradient(180deg,#0A223B 0%,#103357 100%);
      border: 12px solid #C5A56A; display:flex; flex-direction:column; align-items:center; justify-content:center; gap: 22px; color:#fff; }
    .t1 { color:#E8D09B; font-size: 56px; font-weight: 800; letter-spacing: 4px; }
    .t2 { color:#FFFFFF; font-size: 42px; font-weight: 700; letter-spacing: 3px; }
    .t3 { color:#C6D8EA; font-size: 32px; letter-spacing: 2px; }
    .pill { background:#C5A56A; color:#081A2E; font-size: 30px; font-weight: 800; padding: 10px 34px; border-radius: 999px; letter-spacing: 3px; }
  </style></head><body>
    <div class="t1">TAXI PICK-UP &amp; DROP-OFF</div>
    <div class="t2">VALET PARKING · GUEST SERVICES</div>
    <div class="t3">XANH SM TAXI  |  GRABBIKE  |  LUGGAGE LOADING</div>
    <div class="pill">◀  MAIN ENTRANCE · CHECK-IN  ▶</div>
  </body></html>`,
);

// 5. Ceremonial Hilton Flag (512x1024)
await renderHtml(
  "hilton-flag.png",
  512,
  1024,
  `<html><head><style>${commonStyle}
    body { width:512px; height:1024px; background: linear-gradient(180deg,#0B2745 0%,#104C7A 50%,#0B2745 100%);
      border: 14px solid #C5A56A; display:flex; flex-direction:column; align-items:center; justify-content:center; gap: 56px; }
    img { width: 390px; filter: brightness(0) invert(1); }
    .txt { color:#E8D09B; font-size: 40px; font-weight: 700; letter-spacing: 8px; }
  </style></head><body>
    <img src="${logoDataUri}" />
    <div class="txt">WELCOME</div>
  </body></html>`,
);

// 6. Seamless Warm Limestone / Travertine Architectural Stone Cladding (1024x1024)
await renderHtml(
  "hilton-stone-facade.png",
  1024,
  1024,
  `<html><head><style>${commonStyle}</style></head><body><canvas id="c" width="1024" height="1024"></canvas><script>
    const ctx = document.getElementById("c").getContext("2d");
    let seed = 42;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    ctx.fillStyle = "#DFD8CC"; ctx.fillRect(0,0,1024,1024);
    const rows = 8, cols = 4, rh = 1024/rows, cw = 1024/cols;
    for (let r=0; r<rows; r++) {
      const off = (r % 2) ? cw/2 : 0;
      for (let c=-1; c<=cols; c++) {
        const x = c*cw + off, y = r*rh;
        const d = Math.floor((rand()-0.5)*14);
        ctx.fillStyle = \`rgb(\${224+d},\${217+d},\${204+d})\`;
        ctx.fillRect(x+2, y+2, cw-4, rh-4);
        // subtle travertine horizontal veins
        for (let k=0; k<6; k++) {
          ctx.fillStyle = \`rgba(165,154,138,\${0.08 + rand()*0.1})\`;
          ctx.fillRect(x+4, y + rand()*(rh-6), cw-8, 2 + rand()*3);
        }
      }
      ctx.fillStyle = "#B4AA9B"; ctx.fillRect(0, r*rh, 1024, 3);
    }
  </script></body></html>`,
);

// 7. Polished Calacatta Marble Floor (1024x1024)
await renderHtml(
  "hilton-marble-floor.png",
  1024,
  1024,
  `<html><head><style>${commonStyle}</style></head><body><canvas id="c" width="1024" height="1024"></canvas><script>
    const ctx = document.getElementById("c").getContext("2d");
    let seed = 99;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    ctx.fillStyle = "#EEE9DF"; ctx.fillRect(0,0,1024,1024);
    for (let i=0; i<32; i++) {
      ctx.beginPath();
      let x = rand()*1024 - 150, y = rand()*1024;
      ctx.moveTo(x,y);
      for (let s=0; s<8; s++) { x += 60 + rand()*110; y += (rand()-0.5)*90; ctx.lineTo(x,y); }
      ctx.strokeStyle = \`rgba(176,166,152,\${0.14 + rand()*0.18})\`;
      ctx.lineWidth = 2 + rand()*5;
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(182,172,158,0.65)"; ctx.lineWidth = 3;
    for (let p=0; p<1024; p+=256) {
      ctx.beginPath(); ctx.moveTo(p,0); ctx.lineTo(p,1024); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0,p); ctx.lineTo(1024,p); ctx.stroke();
    }
  </script></body></html>`,
);

// 8. Warm Illuminated Hotel Guest Room Window with Curtains (512x512)
await renderHtml(
  "hilton-window-warm.png",
  512,
  512,
  `<html><head><style>${commonStyle}</style></head><body><canvas id="c" width="512" height="512"></canvas><script>
    const ctx = document.getElementById("c").getContext("2d");
    const g = ctx.createLinearGradient(0,0,0,512);
    g.addColorStop(0,"#FFF0CE"); g.addColorStop(0.45,"#ECC383"); g.addColorStop(1,"#9E6E3B");
    ctx.fillStyle = g; ctx.fillRect(0,0,512,512);
    // Warm recessed ceiling light + bedside lamp glow
    const rad = ctx.createRadialGradient(256,60,10,256,100,210);
    rad.addColorStop(0,"rgba(255,250,235,0.95)"); rad.addColorStop(1,"rgba(255,220,160,0)");
    ctx.fillStyle = rad; ctx.fillRect(0,0,512,320);
    // Subtle room headboard / furniture silhouette
    ctx.fillStyle = "rgba(86,56,34,0.45)"; ctx.fillRect(145,345,222,167);
    ctx.fillStyle = "rgba(255,238,195,0.85)"; ctx.beginPath(); ctx.arc(386,292,28,0,Math.PI*2); ctx.fill();
    // Pleated luxury curtains left & right
    for (let x=0; x<108; x+=18) {
      ctx.fillStyle = (x/18)%2===0 ? "#C9B99F" : "#AFA087";
      ctx.fillRect(x,0,18,512);
    }
    for (let x=404; x<512; x+=18) {
      ctx.fillStyle = ((x-404)/18)%2===0 ? "#C9B99F" : "#AFA087";
      ctx.fillRect(x,0,18,512);
    }
    // Sheer center glass highlight
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath(); ctx.moveTo(115,0); ctx.lineTo(240,0); ctx.lineTo(145,512); ctx.lineTo(108,512); ctx.fill();
  </script></body></html>`,
);

// 9. Daytime Architectural Reflective Glass with Drawn Curtains (512x512)
await renderHtml(
  "hilton-window-day.png",
  512,
  512,
  `<html><head><style>${commonStyle}</style></head><body><canvas id="c" width="512" height="512"></canvas><script>
    const ctx = document.getElementById("c").getContext("2d");
    const g = ctx.createLinearGradient(0,0,0,512);
    g.addColorStop(0,"#7BA4C7"); g.addColorStop(0.5,"#4E7699"); g.addColorStop(1,"#2E4C66");
    ctx.fillStyle = g; ctx.fillRect(0,0,512,512);
    // Subtle curtains visible behind reflective glass
    for (let x=0; x<96; x+=16) {
      ctx.fillStyle = (x/16)%2===0 ? "rgba(218,226,234,0.22)" : "rgba(140,162,182,0.18)";
      ctx.fillRect(x,0,16,512);
    }
    for (let x=416; x<512; x+=16) {
      ctx.fillStyle = ((x-416)/16)%2===0 ? "rgba(218,226,234,0.22)" : "rgba(140,162,182,0.18)";
      ctx.fillRect(x,0,16,512);
    }
    // Sky diagonal reflection streak
    ctx.fillStyle = "rgba(225,242,255,0.24)";
    ctx.beginPath(); ctx.moveTo(70,0); ctx.lineTo(230,0); ctx.lineTo(95,512); ctx.lineTo(0,512); ctx.fill();
    ctx.fillStyle = "rgba(225,242,255,0.12)";
    ctx.beginPath(); ctx.moveTo(270,0); ctx.lineTo(340,0); ctx.lineTo(205,512); ctx.lineTo(135,512); ctx.fill();
  </script></body></html>`,
);

await browser.close();
console.log("[hilton-tex] Done!");
