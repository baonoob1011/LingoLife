import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/tous-les-jours");
const logoDir = path.join(brandDir, "logo");
const texDir = path.join(brandDir, "textures");
const pubTexDir = path.resolve("src/fe/public/assets/brands/tous-les-jours/textures");

mkdirSync(texDir, { recursive: true });
mkdirSync(pubTexDir, { recursive: true });

const config = JSON.parse(readFileSync(path.join(brandDir, "brand.config.json"), "utf8"));
const whiteLogoUrl =
  "data:image/png;base64," + readFileSync(path.join(logoDir, "tlj-logo-white.png")).toString("base64");
const greenLogoUrl =
  "data:image/png;base64," + readFileSync(path.join(logoDir, "tlj-logo-green.png")).toString("base64");

// 1. Outdoor Menu & Opening Hours Board (French-Korean cream & dark green)
const outdoorMenuSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 768" width="512" height="768">
  <rect width="512" height="768" fill="#F4EFE6"/>
  <rect x="14" y="14" width="484" height="740" rx="10" fill="none" stroke="#154734" stroke-width="8"/>
  <rect x="24" y="24" width="464" height="122" fill="#154734"/>
  <text x="256" y="76" text-anchor="middle" fill="#FFFFFF" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="700" letter-spacing="3">ARTISAN BAKERY</text>
  <text x="256" y="116" text-anchor="middle" fill="#E6B87D" font-family="'Segoe UI', Arial, sans-serif" font-size="20" font-weight="700" letter-spacing="3">FRESHLY BAKED EVERY DAY</text>

  <text x="42" y="190" fill="#154734" font-family="'Segoe UI', Arial, sans-serif" font-size="21" font-weight="800" letter-spacing="2">FRESH BREAD &amp; PASTRIES</text>
  <line x1="42" y1="202" x2="470" y2="202" stroke="#C7B9A5" stroke-width="2"/>
  <g font-family="'Segoe UI', Arial, sans-serif" font-size="21" font-weight="600" fill="#23272A">
    ${config.menuHighlights
      .slice(0, 5)
      .map(
        (m, i) => `
      <text x="42" y="${238 + i * 38}">${m.name}</text>
      <text x="470" y="${238 + i * 38}" text-anchor="end" fill="#154734" font-weight="800">${m.price}</text>
    `,
      )
      .join("")}
  </g>

  <text x="42" y="446" fill="#154734" font-family="'Segoe UI', Arial, sans-serif" font-size="21" font-weight="800" letter-spacing="2">CAKES &amp; BIRTHDAY CAKES</text>
  <line x1="42" y1="458" x2="470" y2="458" stroke="#C7B9A5" stroke-width="2"/>
  <g font-family="'Segoe UI', Arial, sans-serif" font-size="21" font-weight="600" fill="#23272A">
    ${config.menuHighlights
      .slice(5, 9)
      .map(
        (m, i) => `
      <text x="42" y="${494 + i * 38}">${m.name}</text>
      <text x="470" y="${494 + i * 38}" text-anchor="end" fill="#154734" font-weight="800">${m.price}</text>
    `,
      )
      .join("")}
  </g>

  <rect x="34" y="644" width="444" height="92" rx="8" fill="#154734"/>
  <text x="256" y="680" text-anchor="middle" fill="#E6B87D" font-family="'Segoe UI', Arial, sans-serif" font-size="21" font-weight="800">OPENING HOURS · ${config.openingHours}</text>
  <text x="256" y="714" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="19" font-weight="600">ORDER HERE · TAKEAWAY AVAILABLE</text>
</svg>`;

// 2. Left Promotional Poster — Freshly Baked Bread
const promoBreadSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 768" width="512" height="768">
  <rect width="512" height="768" fill="#154734"/>
  <rect x="16" y="16" width="480" height="736" rx="10" fill="none" stroke="#E6B87D" stroke-width="6"/>
  <text x="256" y="88" text-anchor="middle" fill="#E6B87D" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="800" letter-spacing="4">ARTISAN BAKERY</text>
  <text x="256" y="144" text-anchor="middle" fill="#FFFFFF" font-family="Georgia, serif" font-size="44" font-weight="700">FRESHLY BAKED</text>
  <text x="256" y="192" text-anchor="middle" fill="#F4EFE6" font-family="Georgia, serif" font-size="38" font-weight="700">EVERY DAY</text>

  <!-- Warm illustrated croissant & baguette emblem -->
  <circle cx="256" cy="392" r="142" fill="#F4EFE6"/>
  <ellipse cx="256" cy="398" rx="92" ry="44" transform="rotate(-18 256 398)" fill="#C97D2E" stroke="#8C4B12" stroke-width="5"/>
  <path d="M186,412 Q256,330 326,380" fill="none" stroke="#F4C178" stroke-width="8" stroke-linecap="round"/>
  <path d="M210,420 Q256,356 304,394" fill="none" stroke="#8C4B12" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="212" cy="458" rx="46" ry="18" transform="rotate(-12 212 458)" fill="#D98F3B" stroke="#8C4B12" stroke-width="3"/>
  <ellipse cx="306" cy="336" rx="42" ry="16" transform="rotate(-24 306 336)" fill="#D98F3B" stroke="#8C4B12" stroke-width="3"/>

  <text x="256" y="594" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="28" font-weight="800">CROISSANTS · BAGUETTES</text>
  <text x="256" y="638" text-anchor="middle" fill="#E6B87D" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="700">CHOCOLATE BREAD · SANDWICHES</text>
  <rect x="76" y="672" width="360" height="52" rx="26" fill="#E6B87D"/>
  <text x="256" y="706" text-anchor="middle" fill="#154734" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="900">FRESH BREAD · TAKEAWAY</text>
</svg>`;

// 3. Right Promotional Poster — Cakes, Macarons & Birthday Cakes
const promoCakesSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 768" width="512" height="768">
  <rect width="512" height="768" fill="#F4EFE6"/>
  <rect x="16" y="16" width="480" height="736" rx="10" fill="none" stroke="#154734" stroke-width="8"/>
  <rect x="28" y="28" width="456" height="148" fill="#154734"/>
  <text x="256" y="88" text-anchor="middle" fill="#E6B87D" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="4">CAKES &amp; PASTRIES</text>
  <text x="256" y="142" text-anchor="middle" fill="#FFFFFF" font-family="Georgia, serif" font-size="40" font-weight="700">BIRTHDAY CAKES</text>

  <!-- Illustrated Strawberry Cloud Cake -->
  <circle cx="256" cy="378" r="136" fill="#FFFFFF" stroke="#E5DAC9" stroke-width="4"/>
  <rect x="168" y="348" width="176" height="96" rx="14" fill="#FFFDF9" stroke="#D9CBB8" stroke-width="4"/>
  <rect x="168" y="394" width="176" height="18" fill="#F6C5CE"/>
  <circle cx="204" cy="336" r="18" fill="#D92B3A"/>
  <circle cx="256" cy="328" r="21" fill="#E33544"/>
  <circle cx="308" cy="336" r="18" fill="#D92B3A"/>
  <ellipse cx="256" cy="448" rx="108" ry="16" fill="#C9A875"/>

  <text x="256" y="576" text-anchor="middle" fill="#154734" font-family="'Segoe UI', Arial, sans-serif" font-size="26" font-weight="900">STRAWBERRY · CHOCOLATE</text>
  <text x="256" y="616" text-anchor="middle" fill="#154734" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="800">CHEESECAKE · MACARONS</text>
  <rect x="66" y="654" width="380" height="62" rx="10" fill="#154734"/>
  <text x="256" y="694" text-anchor="middle" fill="#E6B87D" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="800">ORDER HERE · CUSTOM CAKES</text>
</svg>`;

// 4. Upper-floor Reflective Parisian-Korean Glass Window (sky + soft cream interior warmth, NEVER black!)
const upperWindowSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" stop-color="#9BC5DC"/>
      <stop offset="50%" stop-color="#7EA6BE"/>
      <stop offset="82%" stop-color="#5D7D8F"/>
      <stop offset="100%" stop-color="#4A6270"/>
    </linearGradient>
    <linearGradient id="warm" x1="0.5" y1="1" x2="0.5" y2="0.2">
      <stop offset="0%" stop-color="#FFE4B8" stop-opacity="0.40"/>
      <stop offset="100%" stop-color="#FFE4B8" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <rect width="512" height="512" fill="url(#warm)"/>
  <polygon points="36,0 182,0 44,512 -64,512" fill="#FFFFFF" opacity="0.26"/>
  <polygon points="244,0 314,0 176,512 106,512" fill="#FFFFFF" opacity="0.16"/>
  <!-- Soft cream drapery hint on sides -->
  <rect x="0" y="0" width="42" height="512" fill="#F4EFE6" opacity="0.30"/>
  <rect x="470" y="0" width="42" height="512" fill="#F4EFE6" opacity="0.30"/>
</svg>`;

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();

  // A. Illuminated Dark-Green Storefront Fascia embedding exact official white TOUS les JOURS logo
  await page.setViewportSize({ width: 2048, height: 384 });
  await page.setContent(`<!doctype html><html><body style="margin:0;padding:0;width:2048px;height:384px;background:#154734;box-sizing:border-box;border-top:14px solid #E6B87D;border-bottom:14px solid #E6B87D;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Segoe UI',Arial,sans-serif;">
    <img src="${whiteLogoUrl}" style="height:192px;width:auto;object-fit:contain;display:block;margin-bottom:14px;"/>
    <div style="color:#E6B87D;font-size:38px;font-weight:700;letter-spacing:10px;">${config.tagline}</div>
  </body></html>`);
  const fasciaBuf = await page.screenshot({ omitBackground: false });
  writeFileSync(path.join(texDir, "storefront-fascia.png"), fasciaBuf);
  writeFileSync(path.join(pubTexDir, "storefront-fascia.png"), fasciaBuf);
  console.log(`Rendered storefront-fascia.png (2048x384, ${(fasciaBuf.length / 1024).toFixed(1)} KB)`);

  // B. Branded Takeaway Box & Paper Shopping Bag texture embedding official green logo
  await page.setViewportSize({ width: 512, height: 512 });
  await page.setContent(`<!doctype html><html><body style="margin:0;padding:0;width:512px;height:512px;background:#F4EFE6;box-sizing:border-box;border:18px solid #154734;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Segoe UI',Arial,sans-serif;">
    <img src="${greenLogoUrl}" style="width:390px;height:auto;object-fit:contain;display:block;margin-bottom:20px;"/>
    <div style="color:#154734;font-size:24px;font-weight:800;letter-spacing:4px;">FRESHLY BAKED DAILY</div>
  </body></html>`);
  const boxBuf = await page.screenshot({ omitBackground: false });
  writeFileSync(path.join(texDir, "takeaway-box.png"), boxBuf);
  writeFileSync(path.join(pubTexDir, "takeaway-box.png"), boxBuf);
  console.log(`Rendered takeaway-box.png (512x512, ${(boxBuf.length / 1024).toFixed(1)} KB)`);

  // C. Render SVG posters & reflective upper window glass
  const jobs = [
    { svg: outdoorMenuSvg, w: 512, h: 768, name: "outdoor-menu.png" },
    { svg: promoBreadSvg, w: 512, h: 768, name: "promo-bread.png" },
    { svg: promoCakesSvg, w: 512, h: 768, name: "promo-cakes.png" },
    { svg: upperWindowSvg, w: 512, h: 512, name: "upper-window-glass.png" },
  ];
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
