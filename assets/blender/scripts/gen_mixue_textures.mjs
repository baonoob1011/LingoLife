/**
 * Generate crisp MIXUE Ice Cream & Tea storefront signage, posters, digital menu,
 * Snow King standee (cropped directly from official logo), and tiled floor textures.
 */
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve("src/fe/node_modules/@playwright/test"));

const REPO = path.resolve(".");
const OFFICIAL_PNG = path.join(REPO, "assets/brands/mixue/logo/mixue-official.png");
const WORDMARK_PNG = path.join(REPO, "assets/brands/mixue/logo/mixue-wordmark.png");
const TEX_DIR = path.join(REPO, "assets/brands/mixue/textures");
const PUB_TEX_DIR = path.join(REPO, "src/fe/public/assets/brands/mixue/textures");
mkdirSync(TEX_DIR, { recursive: true });
mkdirSync(PUB_TEX_DIR, { recursive: true });

const officialUri = "data:image/png;base64," + readFileSync(OFFICIAL_PNG).toString("base64");
const wordmarkUri = "data:image/png;base64," + readFileSync(WORDMARK_PNG).toString("base64");

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function renderHtml(filename, width, height, html, transparent = false) {
  await page.setViewportSize({ width, height });
  await page.setContent(html, { waitUntil: "load" });
  const dst1 = path.join(TEX_DIR, filename);
  const dst2 = path.join(PUB_TEX_DIR, filename);
  await page.screenshot({ path: dst1, omitBackground: transparent });
  copyFileSync(dst1, dst2);
  console.log(`[mixue-tex] saved ${filename} (${width}x${height})`);
}

const baseCss = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { overflow: hidden; font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif; }
`;

// 1. Main Illuminated MIXUE Storefront Sign (2048x512)
// Uses official Snow King + official MIXUE wordmark in crisp white on authentic MIXUE red (#E60012)
await renderHtml(
  "mixue-main-sign.png",
  2048,
  512,
  `<html><head><style>${baseCss}
    body { width:2048px; height:512px; background: linear-gradient(180deg,#E60012 0%,#D10010 100%);
      border: 14px solid #FFFFFF; display:flex; align-items:center; justify-content:center; gap: 58px; }
    .mascot-wrap { width: 320px; height: 390px; background:#FFFFFF; border-radius: 36px;
      display:flex; align-items:center; justify-content:center; overflow:hidden; box-shadow: 0 10px 28px rgba(0,0,0,0.22); }
    .mascot-crop { width: 100%; height: 100%; background-image: url('${officialUri}');
      background-repeat: no-repeat; background-size: 350% auto; background-position: 1% 50%; }
    .right { display:flex; flex-direction:column; align-items:center; gap: 18px; }
    .wm { height: 225px; filter: brightness(0) invert(1) drop-shadow(0 6px 14px rgba(0,0,0,0.2)); }
    .sub { color:#FFFFFF; font-size: 46px; font-weight: 800; letter-spacing: 10px;
      background: rgba(0,0,0,0.16); padding: 8px 34px; border-radius: 999px; }
  </style></head><body>
    <div class="mascot-wrap"><div class="mascot-crop"></div></div>
    <div class="right">
      <img class="wm" src="${wordmarkUri}" />
      <div class="sub">ICE CREAM &amp; TEA  ·  SINCE 1997</div>
    </div>
  </body></html>`,
);

// 2. Entrance Canopy Header (2048x256)
await renderHtml(
  "mixue-canopy-fascia.png",
  2048,
  256,
  `<html><head><style>${baseCss}
    body { width:2048px; height:256px; background: #FFFFFF; border-top: 16px solid #E60012; border-bottom: 16px solid #E60012;
      display:flex; align-items:center; justify-content:space-around; padding: 0 56px; }
    .tag { color:#E60012; font-size: 52px; font-weight: 900; letter-spacing: 4px; }
    .pill { background:#E60012; color:#FFFFFF; font-size: 42px; font-weight: 800; padding: 14px 40px; border-radius: 999px; letter-spacing: 3px; }
  </style></head><body>
    <div class="tag">ORDER HERE</div>
    <div class="pill">FRESH ICE CREAM · FRUIT TEA · TAKEAWAY</div>
    <div class="tag">PICK UP HERE</div>
  </body></html>`,
);

// 3. Official Snow King Mascot Display Standee (768x1024, clean white illuminated panel)
await renderHtml(
  "mixue-snowking-standee.png",
  768,
  1024,
  `<html><head><style>${baseCss}
    body { width:768px; height:1024px; background: linear-gradient(180deg,#FFFFFF 0%,#FFF5F5 100%);
      border: 18px solid #E60012; border-radius: 48px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; padding: 36px 28px 34px; }
    .mascot { width: 640px; height: 730px; background-image: url('${officialUri}');
      background-repeat: no-repeat; background-size: 345% auto; background-position: 1% 50%; }
    .wm { height: 78px; }
    .cap { background:#E60012; color:#FFFFFF; font-size: 32px; font-weight: 800; padding: 10px 36px; border-radius: 999px; letter-spacing: 4px; }
  </style></head><body>
    <div class="mascot"></div>
    <img class="wm" src="${wordmarkUri}" />
    <div class="cap">SNOW KING · WELCOME!</div>
  </body></html>`,
);

// 4. Ice Cream Promotional Poster (768x1024)
await renderHtml(
  "mixue-poster-icecream.png",
  768,
  1024,
  `<html><head><style>${baseCss}
    body { width:768px; height:1024px; background: linear-gradient(180deg,#E60012 0%,#FF3B47 45%,#FFF5F5 45%,#FFFFFF 100%);
      border: 14px solid #FFFFFF; display:flex; flex-direction:column; align-items:center; padding: 38px 36px; justify-content:space-between; }
    .top { text-align:center; color:#FFFFFF; }
    .wm { height: 74px; filter: brightness(0) invert(1); margin-bottom: 14px; }
    .h1 { font-size: 62px; font-weight: 900; letter-spacing: 3px; line-height:1.05; }
    .h2 { font-size: 34px; font-weight: 700; color:#FFE4E6; margin-top: 8px; letter-spacing: 4px; }
    .card { width:100%; background:#FFFFFF; border: 6px solid #E60012; border-radius: 32px; padding: 28px;
      display:flex; flex-direction:column; gap: 22px; box-shadow: 0 12px 26px rgba(230,0,18,0.16); }
    .item { display:flex; align-items:center; gap: 22px; }
    .dot { width: 64px; height: 64px; border-radius: 50%; flex-shrink:0; border: 4px solid #E60012; }
    .it-t { font-size: 34px; font-weight: 900; color:#C4000F; }
    .it-d { font-size: 24px; color:#475569; }
    .foot { background:#E60012; color:#FFFFFF; font-size: 30px; font-weight: 800; padding: 12px 40px; border-radius: 999px; letter-spacing: 3px; }
  </style></head><body>
    <div class="top">
      <img class="wm" src="${wordmarkUri}" />
      <div class="h1">FRESH ICE CREAM</div>
      <div class="h2">CREAMY SOFT SERVE DAILY</div>
    </div>
    <div class="card">
      <div class="item"><div class="dot" style="background:#FFF7E6"></div><div><div class="it-t">VANILLA CONE</div><div class="it-d">Signature Crispy Waffle Soft Serve</div></div></div>
      <div class="item"><div class="dot" style="background:#FF8FA3"></div><div><div class="it-t">STRAWBERRY SUNDAE</div><div class="it-d">Fresh Strawberry Compote Swirl</div></div></div>
      <div class="item"><div class="dot" style="background:#6B3E26"></div><div><div class="it-t">CHOCOLATE SUNDAE</div><div class="it-d">Rich Cocoa Sauce &amp; Crispy Pearls</div></div></div>
    </div>
    <div class="foot">ORDER HERE · TAKEAWAY</div>
  </body></html>`,
);

// 5. Fruit Tea & Bubble Tea Promotional Poster (768x1024)
await renderHtml(
  "mixue-poster-fruittea.png",
  768,
  1024,
  `<html><head><style>${baseCss}
    body { width:768px; height:1024px; background: linear-gradient(180deg,#FFF8E1 0%,#FFE082 42%,#FFFFFF 42%,#FFFDF5 100%);
      border: 14px solid #E60012; display:flex; flex-direction:column; align-items:center; padding: 38px 36px; justify-content:space-between; }
    .top { text-align:center; color:#B91C1C; }
    .wm { height: 74px; margin-bottom: 14px; }
    .h1 { font-size: 58px; font-weight: 900; letter-spacing: 2px; line-height:1.05; color:#E60012; }
    .h2 { font-size: 32px; font-weight: 800; color:#92400E; margin-top: 8px; letter-spacing: 3px; }
    .card { width:100%; background:#FFFFFF; border: 6px solid #E60012; border-radius: 32px; padding: 28px;
      display:flex; flex-direction:column; gap: 22px; }
    .item { display:flex; align-items:center; gap: 22px; }
    .dot { width: 64px; height: 64px; border-radius: 50%; flex-shrink:0; border: 4px solid #E60012; }
    .it-t { font-size: 34px; font-weight: 900; color:#C4000F; }
    .it-d { font-size: 24px; color:#475569; }
    .foot { background:#E60012; color:#FFFFFF; font-size: 30px; font-weight: 800; padding: 12px 40px; border-radius: 999px; letter-spacing: 3px; }
  </style></head><body>
    <div class="top">
      <img class="wm" src="${wordmarkUri}" />
      <div class="h1">FRUIT &amp; BUBBLE TEA</div>
      <div class="h2">FRESHLY BREWED EVERY HOUR</div>
    </div>
    <div class="card">
      <div class="item"><div class="dot" style="background:#FDE047"></div><div><div class="it-t">FRESH LEMON TEA</div><div class="it-d">Hand-Pressed Lemon · Refreshing</div></div></div>
      <div class="item"><div class="dot" style="background:#FDBA74"></div><div><div class="it-t">PEACH OOLONG TEA</div><div class="it-d">Real Peach Pieces &amp; Jelly</div></div></div>
      <div class="item"><div class="dot" style="background:#D2A679"></div><div><div class="it-t">PEARL BUBBLE TEA</div><div class="it-d">Brown Sugar Boba &amp; Milk Tea</div></div></div>
    </div>
    <div class="foot">PICK UP HERE · FRESH DAILY</div>
  </body></html>`,
);

// 6. Indoor Digital Menu Board (1536x768)
await renderHtml(
  "mixue-digital-menu.png",
  1536,
  768,
  `<html><head><style>${baseCss}
    body { width:1536px; height:768px; background:#FFFFFF; border: 16px solid #E60012; display:flex; flex-direction:column; }
    .hdr { background:#E60012; color:#FFFFFF; padding: 24px 48px; display:flex; align-items:center; justify-content:space-between; }
    .hdr img { height: 84px; filter: brightness(0) invert(1); }
    .hdr-t { font-size: 40px; font-weight: 900; letter-spacing: 4px; }
    .grid { flex:1; display:grid; grid-template-columns: 1fr 1fr 1fr; gap: 28px; padding: 34px 44px; }
    .col { background:#FFF5F5; border: 4px solid #FECACA; border-radius: 24px; padding: 24px 28px; }
    .ct { color:#E60012; font-size: 34px; font-weight: 900; border-bottom: 4px solid #E60012; padding-bottom: 10px; margin-bottom: 18px; }
    .li { font-size: 28px; font-weight: 700; color:#1E293B; padding: 10px 0; border-bottom: 1px dashed #FCA5A5; }
    .li:last-child { border-bottom: none; }
    .ftr { background:#1E293B; color:#FFFFFF; padding: 16px 48px; font-size: 28px; font-weight: 800; display:flex; justify-content:space-between; letter-spacing: 3px; }
  </style></head><body>
    <div class="hdr"><img src="${wordmarkUri}" /><div class="hdr-t">ICE CREAM &amp; TEA · MENU</div></div>
    <div class="grid">
      <div class="col"><div class="ct">FRESH ICE CREAM</div><div class="li">Soft Serve Cone</div><div class="li">Strawberry Sundae</div><div class="li">Chocolate Sundae</div><div class="li">Boba Sundae</div></div>
      <div class="col"><div class="ct">FRUIT &amp; LEMON TEA</div><div class="li">Fresh Lemonade</div><div class="li">Peach Four Seasons</div><div class="li">Kiwi Fruit Tea</div><div class="li">Passion Fruit Tea</div></div>
      <div class="col"><div class="ct">BUBBLE TEA</div><div class="li">Brown Sugar Pearl</div><div class="li">Coconut Jelly Milk Tea</div><div class="li">Oats Milk Tea</div><div class="li">Supreme Mixed Milk Tea</div></div>
    </div>
    <div class="ftr"><span>ORDER HERE</span><span>TAKEAWAY · FRESH DAILY</span><span>PICK UP HERE</span></div>
  </body></html>`,
);

// 7. Opening Hours Door Decal (512x512)
await renderHtml(
  "mixue-hours-sign.png",
  512,
  512,
  `<html><head><style>${baseCss}
    body { width:512px; height:512px; background:#FFFFFF; border: 14px solid #E60012; border-radius: 28px;
      display:flex; flex-direction:column; align-items:center; justify-content:center; gap: 20px; text-align:center; padding: 28px; }
    img { height: 70px; }
    .t1 { background:#E60012; color:#FFFFFF; font-size: 32px; font-weight: 900; padding: 8px 28px; border-radius: 999px; letter-spacing: 3px; }
    .t2 { color:#1E293B; font-size: 42px; font-weight: 900; }
    .t3 { color:#E60012; font-size: 28px; font-weight: 800; letter-spacing: 2px; }
  </style></head><body>
    <img src="${wordmarkUri}" />
    <div class="t1">OPENING HOURS</div>
    <div class="t2">08:00 – 22:30</div>
    <div class="t3">DAILY · TAKEAWAY &amp; PICK UP</div>
  </body></html>`,
);

// 8. Clean White Commercial Tile Floor (1024x1024)
await renderHtml(
  "mixue-tile-floor.png",
  1024,
  1024,
  `<html><head><style>${baseCss}</style></head><body><canvas id="c" width="1024" height="1024"></canvas><script>
    const ctx = document.getElementById("c").getContext("2d");
    ctx.fillStyle = "#F8FAFC"; ctx.fillRect(0,0,1024,1024);
    const step = 128;
    for (let y=0; y<1024; y+=step) {
      for (let x=0; x<1024; x+=step) {
        const alt = ((x/step + y/step) % 2) === 0;
        ctx.fillStyle = alt ? "#F9FAFB" : "#F1F5F9";
        ctx.fillRect(x+2, y+2, step-4, step-4);
      }
    }
    ctx.strokeStyle = "#CBD5E1"; ctx.lineWidth = 3;
    for (let p=0; p<=1024; p+=step) {
      ctx.beginPath(); ctx.moveTo(p,0); ctx.lineTo(p,1024); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0,p); ctx.lineTo(1024,p); ctx.stroke();
    }
  </script></body></html>`,
);

await browser.close();
console.log("[mixue-tex] Done!");
