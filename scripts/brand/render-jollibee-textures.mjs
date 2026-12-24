import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/jollibee");
const logoDir = path.join(brandDir, "logo");
const texDir = path.join(brandDir, "textures");
const pubDir = path.resolve("src/fe/public/assets/brands/jollibee");
const pubLogoDir = path.join(pubDir, "logo");
const pubTexDir = path.join(pubDir, "textures");

mkdirSync(logoDir, { recursive: true });
mkdirSync(texDir, { recursive: true });
mkdirSync(pubLogoDir, { recursive: true });
mkdirSync(pubTexDir, { recursive: true });

const config = JSON.parse(readFileSync(path.join(brandDir, "brand.config.json"), "utf8"));
const origLogoPath = path.join(logoDir, "jollibee-logo.png");
copyFileSync(origLogoPath, path.join(pubLogoDir, "jollibee-logo.png"));
const logoDataUrl = "data:image/png;base64," + readFileSync(origLogoPath).toString("base64");

// 1. Storefront Illuminated Fascia Sign (Jollibee Red + Yellow + White)
const fasciaSignSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 384" width="2048" height="384">
  <rect width="2048" height="384" fill="#E31837"/>
  <rect x="0" y="0" width="2048" height="22" fill="#FFC72C"/>
  <rect x="0" y="362" width="2048" height="22" fill="#FFC72C"/>
  <polygon points="0,22 140,22 80,362 0,362" fill="#B8102A"/>
  <polygon points="1968,22 2048,22 2048,362 1908,362" fill="#B8102A"/>
  <text x="1024" y="218" text-anchor="middle" fill="#FFFFFF"
    font-family="'Segoe UI', 'Arial Rounded MT Bold', Arial, sans-serif"
    font-size="168" font-weight="900" letter-spacing="14">JOLLIBEE</text>
  <text x="1024" y="314" text-anchor="middle" fill="#FFE699"
    font-family="'Segoe UI', Arial, sans-serif"
    font-size="48" font-weight="800" letter-spacing="8">${config.tagline}</text>
</svg>`;

// 2. Left Promotional Food Poster — Chickenjoy & Family Bucket Meal
const promoChickenjoySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 768" width="512" height="768">
  <defs>
    <linearGradient id="bgR" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E31837"/>
      <stop offset="100%" stop-color="#A50E24"/>
    </linearGradient>
  </defs>
  <rect width="512" height="768" fill="url(#bgR)"/>
  <rect x="14" y="14" width="484" height="740" rx="14" fill="none" stroke="#FFC72C" stroke-width="10"/>
  <rect x="34" y="34" width="444" height="70" rx="12" fill="#FFC72C"/>
  <text x="256" y="82" text-anchor="middle" fill="#B8102A" font-family="'Segoe UI', Arial, sans-serif" font-size="36" font-weight="900">BEST SELLER · VIETNAM</text>
  <text x="256" y="166" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="52" font-weight="900">CHICKENJOY</text>
  <text x="256" y="208" text-anchor="middle" fill="#FFE699" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="700">CRISPYLICIOUS · JUICYLICIOUS</text>

  <!-- Stylized Crispy Fried Chicken Bucket + Fries + Drink -->
  <circle cx="256" cy="400" r="148" fill="#FFC72C" opacity="0.20"/>
  <!-- Golden drumsticks sticking out of bucket -->
  <ellipse cx="204" cy="322" rx="46" ry="30" transform="rotate(-22 204 322)" fill="#D97B1C" stroke="#8C4308" stroke-width="4"/>
  <ellipse cx="262" cy="306" rx="48" ry="32" transform="rotate(6 262 306)" fill="#E68A24" stroke="#8C4308" stroke-width="4"/>
  <ellipse cx="314" cy="326" rx="44" ry="28" transform="rotate(24 314 326)" fill="#CC6E14" stroke="#8C4308" stroke-width="4"/>
  <!-- Red & white bucket -->
  <polygon points="154,344 358,344 330,516 182,516" fill="#FFFFFF" stroke="#B8102A" stroke-width="6"/>
  <polygon points="164,394 348,394 338,464 174,464" fill="#E31837"/>
  <text x="256" y="442" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="28" font-weight="900">CHICKENJOY</text>
  <!-- Fries box & Drink cup -->
  <rect x="74" y="424" width="76" height="92" rx="8" fill="#FFC72C"/>
  <rect x="82" y="388" width="12" height="44" rx="4" fill="#FFE066"/>
  <rect x="98" y="378" width="12" height="54" rx="4" fill="#FFD133"/>
  <rect x="114" y="384" width="12" height="48" rx="4" fill="#FFE066"/>
  <rect x="130" y="392" width="12" height="40" rx="4" fill="#FFD133"/>
  <polygon points="366,406 434,406 424,516 376,516" fill="#FFFFFF" stroke="#E31837" stroke-width="4"/>
  <rect x="360" y="394" width="80" height="14" rx="5" fill="#FFC72C"/>
  <rect x="396" y="352" width="8" height="44" fill="#E31837"/>

  <rect x="44" y="556" width="424" height="164" rx="14" fill="#FFFFFF"/>
  <text x="256" y="606" text-anchor="middle" fill="#E31837" font-family="'Segoe UI', Arial, sans-serif" font-size="32" font-weight="900">2PC COMBO · ${config.promotions[0].price}</text>
  <text x="256" y="652" text-anchor="middle" fill="#1F2329" font-family="'Segoe UI', Arial, sans-serif" font-size="26" font-weight="800">FAMILY BUCKET (6PC) · ${config.promotions[5].price}</text>
  <text x="256" y="694" text-anchor="middle" fill="#6B7280" font-family="'Segoe UI', Arial, sans-serif" font-size="20" font-weight="700">SERVED WITH GRAVY, FRIES &amp; DRINK</text>
</svg>`;

// 3. Right Promotional Food Poster — Jolly Spaghetti, Yumburger & Peach Mango Pie
const promoSpaghettiSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 768" width="512" height="768">
  <rect width="512" height="768" fill="#FFF8EE"/>
  <rect x="14" y="14" width="484" height="740" rx="14" fill="none" stroke="#E31837" stroke-width="10"/>
  <rect x="24" y="24" width="464" height="132" rx="8" fill="#E31837"/>
  <text x="256" y="82" text-anchor="middle" fill="#FFC72C" font-family="'Segoe UI', Arial, sans-serif" font-size="34" font-weight="900">JOLLY FAVORITES</text>
  <text x="256" y="128" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="26" font-weight="700">SPAGHETTI · YUMBURGER · PIE</text>

  <!-- Row 1: Jolly Spaghetti -->
  <rect x="38" y="182" width="436" height="162" rx="14" fill="#FFFFFF" stroke="#F3D6A8" stroke-width="4"/>
  <ellipse cx="122" cy="272" rx="64" ry="38" fill="#E31837"/>
  <ellipse cx="122" cy="264" rx="54" ry="28" fill="#FFC72C"/>
  <ellipse cx="122" cy="258" rx="42" ry="20" fill="#C92A2A"/>
  <circle cx="106" cy="256" r="8" fill="#FFF3B0"/>
  <circle cx="134" cy="260" r="8" fill="#FFF3B0"/>
  <text x="210" y="238" fill="#E31837" font-family="'Segoe UI', Arial, sans-serif" font-size="28" font-weight="900">JOLLY SPAGHETTI</text>
  <text x="210" y="274" fill="#374151" font-family="'Segoe UI', Arial, sans-serif" font-size="19" font-weight="600">Sweet-style sauce &amp; cheese</text>
  <text x="210" y="318" fill="#B8102A" font-family="'Segoe UI', Arial, sans-serif" font-size="32" font-weight="900">${config.promotions[1].price}</text>

  <!-- Row 2: Yumburger -->
  <rect x="38" y="366" width="436" height="162" rx="14" fill="#FFFFFF" stroke="#F3D6A8" stroke-width="4"/>
  <path d="M68,452 C68,412 176,412 176,452 Z" fill="#E59A38"/>
  <rect x="64" y="452" width="116" height="12" rx="6" fill="#2E9E44"/>
  <rect x="66" y="464" width="112" height="16" rx="6" fill="#6B3418"/>
  <rect x="68" y="480" width="108" height="16" rx="8" fill="#D98A2B"/>
  <text x="210" y="422" fill="#E31837" font-family="'Segoe UI', Arial, sans-serif" font-size="28" font-weight="900">YUMBURGER MEAL</text>
  <text x="210" y="458" fill="#374151" font-family="'Segoe UI', Arial, sans-serif" font-size="19" font-weight="600">100% beef patty + fries</text>
  <text x="210" y="502" fill="#B8102A" font-family="'Segoe UI', Arial, sans-serif" font-size="32" font-weight="900">${config.promotions[2].price}</text>

  <!-- Row 3: Peach Mango Pie -->
  <rect x="38" y="550" width="436" height="162" rx="14" fill="#FFC72C"/>
  <rect x="66" y="600" width="112" height="62" rx="14" fill="#D9821E" stroke="#8C4308" stroke-width="4"/>
  <line x1="88" y1="614" x2="100" y2="646" stroke="#FFE082" stroke-width="5"/>
  <line x1="114" y1="614" x2="126" y2="646" stroke="#FFE082" stroke-width="5"/>
  <line x1="140" y1="614" x2="152" y2="646" stroke="#FFE082" stroke-width="5"/>
  <text x="210" y="606" fill="#B8102A" font-family="'Segoe UI', Arial, sans-serif" font-size="26" font-weight="900">PEACH MANGO PIE</text>
  <text x="210" y="642" fill="#1F2329" font-family="'Segoe UI', Arial, sans-serif" font-size="19" font-weight="700">Crispy golden fruit pocket</text>
  <text x="210" y="688" fill="#E31837" font-family="'Segoe UI', Arial, sans-serif" font-size="32" font-weight="900">${config.promotions[4].price}</text>
</svg>`;

// 4. Outdoor Digital Menu & Opening Hours Display
const outdoorMenuSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 768" width="512" height="768">
  <rect width="512" height="768" fill="#1A1D22"/>
  <rect x="12" y="12" width="488" height="744" rx="12" fill="none" stroke="#E31837" stroke-width="10"/>
  <rect x="24" y="24" width="464" height="114" rx="6" fill="#E31837"/>
  <text x="256" y="76" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="40" font-weight="900" letter-spacing="4">JOLLIBEE MENU</text>
  <text x="256" y="116" text-anchor="middle" fill="#FFC72C" font-family="'Segoe UI', Arial, sans-serif" font-size="21" font-weight="800">OPEN DAILY · ${config.openingHours}</text>

  <g font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="700">
    ${config.promotions
      .map(
        (item, idx) => `
      <text x="44" y="${198 + idx * 62}" fill="#FFFFFF">${item.name}</text>
      <text x="468" y="${198 + idx * 62}" text-anchor="end" fill="#FFC72C">${item.price}</text>
      <line x1="44" y1="${214 + idx * 62}" x2="468" y2="${214 + idx * 62}" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="2"/>
    `,
      )
      .join("")}
  </g>

  <rect x="36" y="646" width="440" height="84" rx="10" fill="#FFC72C"/>
  <text x="256" y="684" text-anchor="middle" fill="#B8102A" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="900">DINE-IN · TAKEAWAY · FREE WI-FI</text>
  <text x="256" y="716" text-anchor="middle" fill="#1A1D22" font-family="'Segoe UI', Arial, sans-serif" font-size="19" font-weight="800">PRESS E AT ENTRANCE TO ORDER</text>
</svg>`;

// 5. Indoor Window Digital Menu Board (visible behind glass windows above counter)
const windowMenuSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 384" width="1024" height="384">
  <rect width="1024" height="384" fill="#181B20"/>
  <rect x="10" y="10" width="1004" height="364" rx="10" fill="none" stroke="#E31837" stroke-width="8"/>
  <rect x="20" y="20" width="984" height="68" fill="#E31837"/>
  <text x="512" y="66" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="36" font-weight="900" letter-spacing="6">ORDER HERE · JOLLIBEE COMBOS</text>
  <g font-family="'Segoe UI', Arial, sans-serif" font-size="26" font-weight="700">
    <text x="48" y="148" fill="#FFC72C">CHICKENJOY</text>
    <text x="48" y="196" fill="#FFFFFF">2pc Chickenjoy Meal ....... $6.99</text>
    <text x="48" y="244" fill="#FFFFFF">6pc Family Bucket ........ $16.99</text>
    <text x="48" y="292" fill="#FFFFFF">Jolly Spaghetti ............ $4.50</text>
    <text x="48" y="340" fill="#FFFFFF">Crispy French Fries ........ $2.49</text>

    <text x="548" y="148" fill="#FFC72C">BURGERS &amp; SIDES</text>
    <text x="548" y="196" fill="#FFFFFF">Yumburger Combo ........... $5.49</text>
    <text x="548" y="244" fill="#FFFFFF">Peach Mango Pie ........... $1.99</text>
    <text x="548" y="292" fill="#FFFFFF">Soft Drink (Large) ........ $1.75</text>
    <text x="548" y="340" fill="#6EE79E">PICK UP AT COUNTER</text>
  </g>
</svg>`;

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();

  // A. Downsample official 2400x2346 transparent Jollibee logo cleanly to 1024x1001 for GPU efficiency (zero redraw!)
  await page.setViewportSize({ width: 1024, height: 1001 });
  await page.setContent(
    `<!doctype html><html><body style="margin:0;padding:0;background:transparent;overflow:hidden;"><img src="${logoDataUrl}" style="display:block;width:1024px;height:1001px;object-fit:contain;"/></body></html>`,
  );
  const logoBuf = await page.screenshot({ omitBackground: true });
  writeFileSync(path.join(logoDir, "jollibee-logo-1024.png"), logoBuf);
  writeFileSync(path.join(pubLogoDir, "jollibee-logo-1024.png"), logoBuf);
  console.log(`Rendered jollibee-logo-1024.png (1024x1001, ${(logoBuf.length / 1024).toFixed(1)} KB)`);

  // B. Official Jollibee Mascot Welcome Standee (uses the exact official logo PNG — never a fake bee!)
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.setContent(`<!doctype html><html><body style="margin:0;padding:0;width:768px;height:1024px;background:#E31837;font-family:'Segoe UI',Arial,sans-serif;box-sizing:border-box;border:16px solid #FFC72C;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:28px 24px;">
    <div style="background:#FFC72C;color:#B8102A;font-size:38px;font-weight:900;padding:12px 34px;border-radius:16px;letter-spacing:2px;">WELCOME!</div>
    <div style="background:#FFFFFF;border-radius:36px;padding:26px;box-shadow:0 12px 24px rgba(0,0,0,0.22);display:flex;align-items:center;justify-content:center;">
      <img src="${logoDataUrl}" style="width:540px;height:528px;object-fit:contain;display:block;"/>
    </div>
    <div style="text-align:center;">
      <div style="color:#FFFFFF;font-size:40px;font-weight:900;letter-spacing:2px;">JOY IN EVERY BITE</div>
      <div style="color:#FFE699;font-size:26px;font-weight:700;margin-top:8px;">OPEN DAILY · ${config.openingHours}</div>
    </div>
  </body></html>`);
  const standeeBuf = await page.screenshot({ omitBackground: false });
  writeFileSync(path.join(texDir, "mascot-standee.png"), standeeBuf);
  writeFileSync(path.join(pubTexDir, "mascot-standee.png"), standeeBuf);
  console.log(`Rendered mascot-standee.png (768x1024, ${(standeeBuf.length / 1024).toFixed(1)} KB)`);

  // C. Render SVG signage & posters
  const svgJobs = [
    { svg: fasciaSignSvg, w: 2048, h: 384, name: "storefront-fascia.png" },
    { svg: promoChickenjoySvg, w: 512, h: 768, name: "promo-chickenjoy.png" },
    { svg: promoSpaghettiSvg, w: 512, h: 768, name: "promo-spaghetti-burger.png" },
    { svg: outdoorMenuSvg, w: 512, h: 768, name: "outdoor-digital-menu.png" },
    { svg: windowMenuSvg, w: 1024, h: 384, name: "window-menu-board.png" },
  ];
  for (const job of svgJobs) {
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
