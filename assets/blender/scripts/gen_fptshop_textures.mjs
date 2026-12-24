/**
 * Generate crisp FPT Shop storefront signage, LED promo posters, interior wall branding,
 * and electronics screen textures using Chrome Canvas/HTML.
 * Embeds the exact downloaded official FPT Shop logos without redrawing or approximation.
 */
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve("src/fe/node_modules/@playwright/test"));

const REPO = path.resolve(".");
const LOGO_DARKTEXT = path.join(REPO, "assets/brands/fptshop/logo/fptshop-official-darktext.png");
const LOGO_RAW_WHITE = path.join(REPO, "assets/brands/fptshop/logo/fptshop-official.png");
const LOGO_WHITETEXT = path.join(REPO, "assets/brands/fptshop/logo/fptshop-official-whitetext.png");
const PUB_LOGO_DIR = path.join(REPO, "src/fe/public/assets/brands/fptshop/logo");
const TEX_DIR = path.join(REPO, "assets/brands/fptshop/textures");
const PUB_TEX_DIR = path.join(REPO, "src/fe/public/assets/brands/fptshop/textures");
mkdirSync(TEX_DIR, { recursive: true });
mkdirSync(PUB_TEX_DIR, { recursive: true });
mkdirSync(PUB_LOGO_DIR, { recursive: true });

const darkLogoUri = "data:image/png;base64," + readFileSync(LOGO_DARKTEXT).toString("base64");
const rawWhiteUri = "data:image/png;base64," + readFileSync(LOGO_RAW_WHITE).toString("base64");

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ deviceScaleFactor: 1 });

// Auto-trim transparent padding around the official Wikimedia Commons logo and produce
// a razor-sharp white-text variant (preserving the official blue/orange/green FPT emblem pixels untouched).
await page.setViewportSize({ width: 1024, height: 420 });
await page.setContent(
  `<html><body style="margin:0;background:transparent;overflow:hidden;">
    <canvas id="c"></canvas>
    <script>
      window.__done = new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const tmp = document.createElement("canvas");
          tmp.width = img.width;
          tmp.height = img.height;
          const tctx = tmp.getContext("2d");
          tctx.drawImage(img, 0, 0);
          const src = tctx.getImageData(0, 0, tmp.width, tmp.height);
          const d = src.data;
          let minX = tmp.width, minY = tmp.height, maxX = 0, maxY = 0;
          for (let y = 0; y < tmp.height; y++) {
            for (let x = 0; x < tmp.width; x++) {
              const i = (y * tmp.width + x) * 4;
              if (d[i + 3] > 20) {
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
                if (d[i] < 60 && d[i + 1] < 60 && d[i + 2] < 60) {
                  d[i] = 255; d[i + 1] = 255; d[i + 2] = 255;
                }
              }
            }
          }
          tctx.putImageData(src, 0, 0);
          const cw = maxX - minX + 1;
          const ch = maxY - minY + 1;
          const out = document.getElementById("c");
          out.width = cw;
          out.height = ch;
          out.getContext("2d").drawImage(tmp, minX, minY, cw, ch, 0, 0, cw, ch);
          resolve(out.toDataURL("image/png"));
        };
        img.src = ${JSON.stringify(darkLogoUri)};
      });
    </script>
  </body></html>`,
  { waitUntil: "load" },
);
const whiteLogoUri = await page.evaluate(() => window.__done);
const whiteBuf = Buffer.from(whiteLogoUri.split(",")[1], "base64");
const { writeFileSync } = await import("node:fs");
writeFileSync(LOGO_WHITETEXT, whiteBuf);
copyFileSync(LOGO_WHITETEXT, path.join(PUB_LOGO_DIR, "fptshop-official-whitetext.png"));
console.log("[fptshop-tex] saved clean official white-text logo");

async function renderHtml(filename, width, height, html) {
  await page.setViewportSize({ width, height });
  await page.setContent(html, { waitUntil: "load" });
  const dst1 = path.join(TEX_DIR, filename);
  const dst2 = path.join(PUB_TEX_DIR, filename);
  await page.screenshot({ path: dst1, omitBackground: false });
  copyFileSync(dst1, dst2);
  console.log(`[fptshop-tex] saved ${filename} (${width}x${height})`);
}

const commonStyle = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { overflow: hidden; font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif; }
`;

// 1. Main Red Aluminum Composite Fascia Sign (2048x512) — official logo occupies ~62% width, no neon glow
const mainSignLayout = (emissiveOnly) => `<html><head><style>${commonStyle}
  body {
    width: 2048px; height: 512px;
    background: ${emissiveOnly ? "#000000" : "#B51B21"};
    border-top: 16px solid ${emissiveOnly ? "#000000" : "#15181E"};
    border-bottom: 16px solid ${emissiveOnly ? "#000000" : "#15181E"};
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px;
    padding: 24px 64px 20px;
  }
  img {
    width: 1260px; height: auto; max-height: 315px; object-fit: contain;
    ${emissiveOnly ? "filter: brightness(1.05);" : "filter: drop-shadow(0 4px 10px rgba(0,0,0,0.28));"}
  }
  .sub {
    color: #F4F6F8; font-size: 27px; font-weight: 700; letter-spacing: 6.5px;
    padding: 7px 32px; border-radius: 999px;
    background: ${emissiveOnly ? "transparent" : "rgba(18,20,24,0.72)"};
    border: ${emissiveOnly ? "none" : "1.5px solid rgba(255,255,255,0.16)"};
  }
</style></head><body>
  <img src="${whiteLogoUri}" />
  <div class="sub">SMARTPHONES · LAPTOPS · TABLETS · ACCESSORIES</div>
</body></html>`;

await renderHtml("fptshop-main-sign.png", 2048, 512, mainSignLayout(false));
await renderHtml("fptshop-main-sign-emissive.png", 2048, 512, mainSignLayout(true));

// 2. Projecting Double-Sided Street Blade Sign (512x1024) + logo-only emissive mask
const bladeSignLayout = (emissiveOnly) => `<html><head><style>${commonStyle}
  body {
    width: 512px; height: 1024px;
    background: ${emissiveOnly ? "#000000" : "linear-gradient(180deg, #B51B21 0%, #A4161B 74%, #15181E 74%, #15181E 100%)"};
    border: 18px solid ${emissiveOnly ? "#000000" : "#15181E"};
    display: flex; flex-direction: column; align-items: center; justify-content: space-between;
    padding: 40px 28px 44px;
  }
  .pill {
    background: ${emissiveOnly ? "#EAEAEA" : "#FFFFFF"}; border-radius: 24px; padding: 26px 20px; width: 100%;
    display: flex; align-items: center; justify-content: center;
    box-shadow: ${emissiveOnly ? "none" : "0 8px 20px rgba(0,0,0,0.22)"};
  }
  .pill img { width: 100%; height: auto; }
  .mid {
    color: #FFFFFF; text-align: center; font-size: 46px; font-weight: 900;
    letter-spacing: 4px; line-height: 1.2; margin-bottom: 30px;
  }
  .bot {
    color: #FFFFFF; text-align: center; font-size: 28px; font-weight: 700;
    letter-spacing: 3px; line-height: 1.5;
  }
  .accent { color: #F26B70; font-size: 24px; font-weight: 800; letter-spacing: 4px; margin-top: 8px; }
</style></head><body>
  <div class="pill"><img src="${darkLogoUri}" /></div>
  <div class="mid">PHONE<br/>LAPTOP<br/>TECH</div>
  <div class="bot">
    OFFICIAL STORE
    <div class="accent">OPEN 08:00 – 22:00</div>
  </div>
</body></html>`;

await renderHtml("fptshop-blade-sign.png", 512, 1024, bladeSignLayout(false));
await renderHtml("fptshop-blade-sign-emissive.png", 512, 1024, bladeSignLayout(true));

// 3. Smartphone LED Promotional Poster — Left Window (1024x1536)
await renderHtml(
  "fptshop-promo-phone.png",
  1024,
  1536,
  `<html><head><style>${commonStyle}
    body {
      width: 1024px; height: 1536px;
      background: linear-gradient(160deg, #14161A 0%, #241218 48%, #9E1419 100%);
      padding: 58px; display: flex; flex-direction: column; justify-content: space-between; color: #fff;
      border: 14px solid #CB1C22;
    }
    .tag {
      display: inline-block; align-self: flex-start;
      background: #CB1C22; color: #fff; font-size: 32px; font-weight: 800;
      padding: 12px 30px; border-radius: 999px; letter-spacing: 3px;
    }
    .title { font-size: 86px; font-weight: 900; line-height: 1.08; margin-top: 26px; letter-spacing: -1px; }
    .sub { font-size: 38px; color: #F5C2C4; margin-top: 18px; font-weight: 600; }
    .hero {
      flex: 1; display: flex; align-items: center; justify-content: center; gap: 38px; margin: 36px 0;
    }
    .phone {
      width: 280px; height: 560px; border-radius: 44px;
      background: linear-gradient(135deg, #2D323B 0%, #101216 100%);
      border: 8px solid #D6D9DF; padding: 18px; position: relative;
      box-shadow: 0 28px 60px rgba(0,0,0,0.6);
    }
    .phone .scr {
      width: 100%; height: 100%; border-radius: 30px;
      background: linear-gradient(180deg, #1E3A8A 0%, #7C3AED 45%, #EC4899 82%, #F97316 100%);
      display: flex; flex-direction: column; align-items: center; padding-top: 52px;
    }
    .phone .island { width: 88px; height: 24px; border-radius: 14px; background: #0B0D10; margin-bottom: 42px; }
    .phone .time { font-size: 64px; font-weight: 800; color: #fff; letter-spacing: 2px; }
    .phone.back {
      background: linear-gradient(145deg, #4B5563 0%, #1F242D 100%);
      border-color: #9CA3AF; display: flex; flex-direction: column; align-items: flex-start; padding: 30px;
    }
    .cam-box {
      width: 120px; height: 120px; border-radius: 26px; background: rgba(15,18,22,0.8);
      border: 3px solid #6B7280; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 14px;
    }
    .lens { width: 38px; height: 38px; border-radius: 50%; background: radial-gradient(circle, #38BDF8 12%, #0F172A 55%, #475569 100%); border: 3px solid #94A3B8; }
    .foot {
      background: #FFFFFF; border-radius: 22px; padding: 24px 36px;
      display: flex; align-items: center; justify-content: space-between;
    }
    .foot img { height: 74px; }
    .deal { color: #CB1C22; font-size: 34px; font-weight: 900; text-align: right; line-height: 1.2; }
  </style></head><body>
    <div>
      <div class="tag">NEW FLAGSHIP 2026</div>
      <div class="title">PRO TITANIUM<br/>SMARTPHONES</div>
      <div class="sub">Official Apple &amp; Samsung Authorized Retailer</div>
    </div>
    <div class="hero">
      <div class="phone"><div class="scr"><div class="island"></div><div class="time">09:41</div></div></div>
      <div class="phone back"><div class="cam-box"><div class="lens"></div><div class="lens"></div><div class="lens"></div></div></div>
    </div>
    <div class="foot">
      <img src="${darkLogoUri}" />
      <div class="deal">0% INSTALLMENT<br/>TRADE-IN BONUS</div>
    </div>
  </body></html>`,
);

// 4. Laptop & Gaming LED Promotional Poster — Right Window (1024x1536)
await renderHtml(
  "fptshop-promo-laptop.png",
  1024,
  1536,
  `<html><head><style>${commonStyle}
    body {
      width: 1024px; height: 1536px;
      background: linear-gradient(155deg, #0E1117 0%, #161B26 55%, #7F1218 100%);
      padding: 58px; display: flex; flex-direction: column; justify-content: space-between; color: #fff;
      border: 14px solid #CB1C22;
    }
    .tag {
      display: inline-block; align-self: flex-start;
      background: #FFFFFF; color: #CB1C22; font-size: 32px; font-weight: 900;
      padding: 12px 30px; border-radius: 999px; letter-spacing: 3px;
    }
    .title { font-size: 84px; font-weight: 900; line-height: 1.08; margin-top: 26px; }
    .sub { font-size: 36px; color: #CBD5E1; margin-top: 18px; font-weight: 600; }
    .hero {
      flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px;
    }
    .lid {
      width: 680px; height: 420px; border-radius: 22px 22px 8px 8px;
      background: linear-gradient(135deg, #06B6D4 0%, #2563EB 45%, #CB1C22 100%);
      border: 14px solid #1E242D; box-shadow: 0 24px 55px rgba(0,0,0,0.65);
      display: flex; align-items: center; justify-content: center;
      font-size: 62px; font-weight: 900; letter-spacing: 6px; text-shadow: 0 6px 24px rgba(0,0,0,0.45);
    }
    .base {
      width: 780px; height: 34px; border-radius: 6px 6px 20px 20px;
      background: linear-gradient(180deg, #D1D5DB 0%, #6B7280 100%);
    }
    .specs { display: flex; gap: 20px; margin-top: 26px; }
    .chip {
      background: rgba(255,255,255,0.12); border: 2px solid rgba(255,255,255,0.22);
      padding: 14px 24px; border-radius: 14px; font-size: 28px; font-weight: 700;
    }
    .foot {
      background: #FFFFFF; border-radius: 22px; padding: 24px 36px;
      display: flex; align-items: center; justify-content: space-between;
    }
    .foot img { height: 74px; }
    .deal { color: #14161A; font-size: 32px; font-weight: 900; text-align: right; line-height: 1.2; }
  </style></head><body>
    <div>
      <div class="tag">AI LAPTOP &amp; GAMING</div>
      <div class="title">NEXT-GEN<br/>PERFORMANCE</div>
      <div class="sub">Ultrabooks · RTX Gaming · Tablets · Audio</div>
    </div>
    <div class="hero">
      <div class="lid">AI POWERED</div>
      <div class="base"></div>
      <div class="specs">
        <div class="chip">OLED 120Hz</div>
        <div class="chip">RTX GRAPHICS</div>
        <div class="chip">STUDENT DEAL</div>
      </div>
    </div>
    <div class="foot">
      <img src="${darkLogoUri}" />
      <div class="deal">FREE BACKPACK<br/>+ 2YR WARRANTY</div>
    </div>
  </body></html>`,
);

// 5. Interior Showroom Back-Wall Branding (2048x1024)
await renderHtml(
  "fptshop-wall-brand.png",
  2048,
  1024,
  `<html><head><style>${commonStyle}
    body {
      width: 2048px; height: 1024px;
      background: linear-gradient(180deg, #FFFFFF 0%, #F4F5F7 84%, #CB1C22 84%, #A51419 100%);
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      padding: 110px 120px 44px;
    }
    .top-bar { position: absolute; top: 0; left: 0; right: 0; height: 24px; background: #14161A; }
    img { width: 1320px; height: auto; }
    .sub {
      color: #FFFFFF; font-size: 46px; font-weight: 800; letter-spacing: 8px;
    }
  </style></head><body>
    <div class="top-bar"></div>
    <img src="${darkLogoUri}" />
    <div class="sub">EXPERIENCE ZONE · CUSTOMER CONSULTATION</div>
  </body></html>`,
);

// 6. Smartphone OLED Screen Texture (512x1024)
await renderHtml(
  "fptshop-screen-phone.png",
  512,
  1024,
  `<html><head><style>${commonStyle}
    body {
      width: 512px; height: 1024px;
      background: linear-gradient(165deg, #0F172A 0%, #1D4ED8 32%, #9333EA 65%, #F43F5E 100%);
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      padding: 44px 36px 48px; color: #fff;
    }
    .island { width: 150px; height: 38px; border-radius: 20px; background: #05070A; }
    .clock { text-align: center; margin-top: 30px; }
    .time { font-size: 132px; font-weight: 800; line-height: 1; }
    .date { font-size: 32px; opacity: 0.9; margin-top: 10px; font-weight: 600; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; width: 100%; }
    .app { height: 92px; border-radius: 22px; background: rgba(255,255,255,0.25); border: 2px solid rgba(255,255,255,0.35); }
    .dock {
      width: 100%; height: 120px; border-radius: 34px; background: rgba(15,23,42,0.5);
      display: flex; align-items: center; justify-content: space-around; padding: 0 22px;
    }
    .dapp { width: 78px; height: 78px; border-radius: 20px; }
  </style></head><body>
    <div class="island"></div>
    <div class="clock"><div class="time">09:41</div><div class="date">Thursday, Dec 24</div></div>
    <div class="grid">
      <div class="app" style="background:#EF4444"></div>
      <div class="app" style="background:#3B82F6"></div>
      <div class="app" style="background:#10B981"></div>
      <div class="app" style="background:#F59E0B"></div>
      <div class="app" style="background:#8B5CF6"></div>
      <div class="app" style="background:#EC4899"></div>
      <div class="app" style="background:#06B6D4"></div>
      <div class="app" style="background:#F97316"></div>
    </div>
    <div class="dock">
      <div class="dapp" style="background:#22C55E"></div>
      <div class="dapp" style="background:#38BDF8"></div>
      <div class="dapp" style="background:#F43F5E"></div>
      <div class="dapp" style="background:#EAB308"></div>
    </div>
  </body></html>`,
);

// 7. Laptop / Gaming Screen Texture (1024x640)
await renderHtml(
  "fptshop-screen-laptop.png",
  1024,
  640,
  `<html><head><style>${commonStyle}
    body {
      width: 1024px; height: 640px;
      background: linear-gradient(135deg, #0B1120 0%, #1E293B 35%, #7F1D1D 72%, #CB1C22 100%);
      display: flex; flex-direction: column; justify-content: space-between; padding: 36px; color: #fff;
    }
    .cards { display: grid; grid-template-columns: 1.4fr 1fr; gap: 28px; flex: 1; margin-bottom: 24px; }
    .card {
      background: rgba(15,23,42,0.72); border: 2px solid rgba(255,255,255,0.18);
      border-radius: 22px; padding: 32px; display: flex; flex-direction: column; justify-content: center;
    }
    .big { font-size: 62px; font-weight: 900; letter-spacing: 2px; }
    .sm { font-size: 28px; color: #94A3B8; margin-top: 12px; }
    .bars { display: flex; gap: 16px; align-items: flex-end; height: 180px; margin-top: 24px; }
    .bar { flex: 1; border-radius: 10px; background: linear-gradient(180deg, #38BDF8, #2563EB); }
    .taskbar {
      height: 54px; border-radius: 16px; background: rgba(10,14,22,0.82);
      display: flex; align-items: center; justify-content: center; gap: 18px;
    }
    .tb { width: 32px; height: 32px; border-radius: 8px; background: #38BDF8; }
  </style></head><body>
    <div class="cards">
      <div class="card">
        <div class="big">FPT SHOP PRO</div>
        <div class="sm">AI Performance · Ultra-Thin Metal</div>
      </div>
      <div class="card">
        <div class="sm" style="margin-top:0;color:#fff;font-weight:700;">RTX BENCHMARK</div>
        <div class="bars">
          <div class="bar" style="height:55%"></div>
          <div class="bar" style="height:78%"></div>
          <div class="bar" style="height:95%;background:linear-gradient(180deg,#FB7185,#CB1C22)"></div>
          <div class="bar" style="height:86%"></div>
        </div>
      </div>
    </div>
    <div class="taskbar">
      <div class="tb" style="background:#38BDF8"></div>
      <div class="tb" style="background:#CB1C22"></div>
      <div class="tb" style="background:#22C55E"></div>
      <div class="tb" style="background:#F59E0B"></div>
      <div class="tb" style="background:#A855F7"></div>
    </div>
  </body></html>`,
);

// 8. Clean Showroom Porcelain Floor Tile Texture (1024x1024)
await renderHtml(
  "fptshop-floor-tile.png",
  1024,
  1024,
  `<html><head><style>${commonStyle}
    body {
      width: 1024px; height: 1024px; background: #EAECEF;
      background-image:
        linear-gradient(to right, rgba(160,168,178,0.45) 3px, transparent 3px),
        linear-gradient(to bottom, rgba(160,168,178,0.45) 3px, transparent 3px);
      background-size: 256px 256px;
    }
  </style></head><body></body></html>`,
);

await browser.close();
console.log("[fptshop-tex] all textures generated successfully");
