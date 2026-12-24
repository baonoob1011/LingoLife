import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/starbucks");
const logoDir = path.join(brandDir, "logo");
const texDir = path.join(brandDir, "textures");
const pubDir = path.resolve("src/fe/public/assets/brands/starbucks");
const pubLogoDir = path.join(pubDir, "logo");
const pubTexDir = path.join(pubDir, "textures");

mkdirSync(logoDir, { recursive: true });
mkdirSync(texDir, { recursive: true });
mkdirSync(pubLogoDir, { recursive: true });
mkdirSync(pubTexDir, { recursive: true });

// Prefer authorized official siren.svg if dropped in by user; otherwise fall back cleanly to fallback-emblem.svg
const officialSvgPath = path.join(logoDir, "siren.svg");
const fallbackSvgPath = path.join(logoDir, "fallback-emblem.svg");
const activeLogoSvg = existsSync(officialSvgPath)
  ? readFileSync(officialSvgPath, "utf8")
  : readFileSync(fallbackSvgPath, "utf8");

copyFileSync(fallbackSvgPath, path.join(pubLogoDir, "fallback-emblem.svg"));
if (existsSync(officialSvgPath)) {
  copyFileSync(officialSvgPath, path.join(pubLogoDir, "siren.svg"));
} else {
  copyFileSync(fallbackSvgPath, path.join(pubLogoDir, "siren.svg"));
}

const storefrontSignSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 320" width="2048" height="320">
  <rect width="2048" height="320" fill="#1E3932"/>
  <rect x="14" y="14" width="2020" height="292" rx="10" fill="none" stroke="#00754A" stroke-width="14"/>
  <text x="1024" y="204" text-anchor="middle" fill="#FFFFFF"
    font-family="'Segoe UI', 'Helvetica Neue', Arial, sans-serif"
    font-size="146" font-weight="800" letter-spacing="18">STARBUCKS COFFEE</text>
</svg>`;

const outdoorMenuSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 768" width="512" height="768">
  <rect width="512" height="768" fill="#1E3932"/>
  <rect x="14" y="14" width="484" height="740" rx="8" fill="none" stroke="#00754A" stroke-width="10"/>
  <rect x="24" y="24" width="464" height="106" fill="#00754A"/>
  <text x="256" y="76" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="38" font-weight="800" letter-spacing="4">STARBUCKS</text>
  <text x="256" y="112" text-anchor="middle" fill="#D4F0E2" font-family="'Segoe UI', Arial, sans-serif" font-size="20" font-weight="600" letter-spacing="4">TALL · GRANDE · VENTI</text>
  <g font-family="'Segoe UI', Arial, sans-serif" font-size="26" font-weight="600">
    <text x="46" y="186" fill="#8CE0B8" font-size="22" font-weight="800">HOT &amp; COLD COFFEE</text>
    <text x="46" y="232" fill="#F7F3EA">Caffè Latte</text><text x="466" y="232" text-anchor="end" fill="#FFE1A4">$4.75</text>
    <text x="46" y="276" fill="#F7F3EA">Caffè Americano</text><text x="466" y="276" text-anchor="end" fill="#FFE1A4">$3.75</text>
    <text x="46" y="320" fill="#F7F3EA">Caramel Macchiato</text><text x="466" y="320" text-anchor="end" fill="#FFE1A4">$5.25</text>
    <text x="46" y="364" fill="#F7F3EA">Cold Brew</text><text x="466" y="364" text-anchor="end" fill="#FFE1A4">$4.25</text>
    <text x="46" y="426" fill="#8CE0B8" font-size="22" font-weight="800">FRAPPUCCINO &amp; TEA</text>
    <text x="46" y="472" fill="#F7F3EA">Caramel Frappuccino</text><text x="466" y="472" text-anchor="end" fill="#FFE1A4">$5.75</text>
    <text x="46" y="516" fill="#F7F3EA">Matcha Latte</text><text x="466" y="516" text-anchor="end" fill="#FFE1A4">$5.25</text>
    <text x="46" y="560" fill="#F7F3EA">Butter Croissant</text><text x="466" y="560" text-anchor="end" fill="#FFE1A4">$3.75</text>
  </g>
  <line x1="46" y1="612" x2="466" y2="612" stroke="#00754A" stroke-width="4"/>
  <text x="256" y="664" text-anchor="middle" fill="#8CE0B8" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="700">OPEN DAILY · 7:00 – 22:00</text>
  <text x="256" y="706" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="600">FREE WI-FI · ORDER INSIDE</text>
</svg>`;

const promoPosterSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 768" width="512" height="768">
  <rect width="512" height="768" fill="#F7F3EA"/>
  <rect x="14" y="14" width="484" height="740" rx="8" fill="none" stroke="#00754A" stroke-width="10"/>
  <rect x="24" y="24" width="464" height="190" fill="#1E3932"/>
  <text x="256" y="96" text-anchor="middle" fill="#8CE0B8" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="700" letter-spacing="4">SEASONAL FAVORITE</text>
  <text x="256" y="148" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="38" font-weight="800">ICED CARAMEL</text>
  <text x="256" y="192" text-anchor="middle" fill="#FFE1A4" font-family="'Segoe UI', Arial, sans-serif" font-size="36" font-weight="800">MACCHIATO</text>
  <circle cx="256" cy="410" r="126" fill="#00754A"/>
  <path d="M210 356 H302 L292 486 C290 498 280 506 268 506 H244 C232 506 222 498 220 486 Z" fill="#FFFFFF"/>
  <rect x="200" y="340" width="112" height="18" rx="9" fill="#D4F0E2"/>
  <rect x="215" y="408" width="82" height="44" fill="#C68B53" opacity="0.9"/>
  <circle cx="256" cy="430" r="14" fill="#00754A"/>
  <text x="256" y="614" text-anchor="middle" fill="#1E3932" font-family="'Segoe UI', Arial, sans-serif" font-size="28" font-weight="800">FRESHLY BREWED DAILY</text>
  <text x="256" y="662" text-anchor="middle" fill="#00754A" font-family="'Segoe UI', Arial, sans-serif" font-size="24" font-weight="700">TALL · GRANDE · VENTI</text>
  <text x="256" y="708" text-anchor="middle" fill="#1E3932" font-family="'Segoe UI', Arial, sans-serif" font-size="20" font-weight="600">FREE WI-FI · ENJOY YOUR COFFEE</text>
</svg>`;

// Realistic reflective architectural upper-floor window glass (sky reflection + subtle interior warmth, NEVER black!)
const upperWindowSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" stop-color="#87B8D8"/>
      <stop offset="48%" stop-color="#6A9AB8"/>
      <stop offset="78%" stop-color="#4A6D82"/>
      <stop offset="100%" stop-color="#3A5260"/>
    </linearGradient>
    <linearGradient id="warm" x1="0.5" y1="1" x2="0.5" y2="0.3">
      <stop offset="0%" stop-color="#FFD89B" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#FFD89B" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <rect width="512" height="512" fill="url(#warm)"/>
  <!-- Diagonal daylight sky reflection sheen -->
  <polygon points="40,0 185,0 45,512 -60,512" fill="#FFFFFF" opacity="0.22"/>
  <polygon points="240,0 310,0 170,512 100,512" fill="#FFFFFF" opacity="0.14"/>
  <!-- Subtle interior venetian blind horizontal lines -->
  <g stroke="#1E3932" stroke-opacity="0.16" stroke-width="4">
    <line x1="0" y1="48" x2="512" y2="48"/>
    <line x1="0" y1="84" x2="512" y2="84"/>
    <line x1="0" y1="120" x2="512" y2="120"/>
    <line x1="0" y1="156" x2="512" y2="156"/>
  </g>
</svg>`;

const jobs = [
  { svg: activeLogoSvg, w: 1024, h: 1024, out: [path.join(logoDir, "siren-1024.png"), path.join(pubLogoDir, "siren-1024.png")], transparent: true },
  { svg: storefrontSignSvg, w: 2048, h: 320, out: [path.join(texDir, "storefront-sign.png"), path.join(pubTexDir, "storefront-sign.png")], transparent: false },
  { svg: outdoorMenuSvg, w: 512, h: 768, out: [path.join(texDir, "outdoor-menu.png"), path.join(pubTexDir, "outdoor-menu.png")], transparent: false },
  { svg: promoPosterSvg, w: 512, h: 768, out: [path.join(texDir, "promo-poster.png"), path.join(pubTexDir, "promo-poster.png")], transparent: false },
  { svg: upperWindowSvg, w: 512, h: 512, out: [path.join(texDir, "upper-window-glass.png"), path.join(pubTexDir, "upper-window-glass.png")], transparent: false },
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  for (const job of jobs) {
    await page.setViewportSize({ width: job.w, height: job.h });
    await page.setContent(
      `<!doctype html><html><head><style>html,body{margin:0;padding:0;width:100%;height:100%;background:transparent;overflow:hidden;}svg{display:block;width:100vw;height:100vh;}</style></head><body>${job.svg}</body></html>`,
    );
    const buf = await page.screenshot({ omitBackground: job.transparent });
    for (const target of job.out) {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(target, buf);
    }
    console.log(`Rendered ${path.basename(job.out[0])} (${job.w}x${job.h}, ${(buf.length / 1024).toFixed(1)} KB)`);
  }
} finally {
  await browser.close();
}
