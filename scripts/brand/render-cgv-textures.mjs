import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/cgv");
const logoDir = path.join(brandDir, "logo");
const posterDir = path.join(brandDir, "posters");
const texDir = path.join(brandDir, "textures");

const pubDir = path.resolve("src/fe/public/assets/brands/cgv");
const pubLogoDir = path.join(pubDir, "logo");
const pubTexDir = path.join(pubDir, "textures");

for (const d of [logoDir, texDir, pubLogoDir, pubTexDir]) {
  mkdirSync(d, { recursive: true });
}

const cgvSvgPath = path.join(logoDir, "cgv.svg");
const cgvCinemasSvgPath = path.join(logoDir, "cgv-cinemas.svg");

// Copy master SVGs to public runtime directory (no hotlinking!)
copyFileSync(cgvSvgPath, path.join(pubLogoDir, "cgv.svg"));
copyFileSync(cgvCinemasSvgPath, path.join(pubLogoDir, "cgv-cinemas.svg"));

function toDataUri(filePath, mime) {
  const b64 = readFileSync(filePath).toString("base64");
  return `data:${mime};base64,${b64}`;
}

const cgvLogoUri = toDataUri(cgvSvgPath, "image/svg+xml");
const cgvWordmarkUri = toDataUri(cgvCinemasSvgPath, "image/svg+xml");
const spritePosterUri = toDataUri(
  path.join(posterDir, "sprite-fright.jpg"),
  "image/jpeg",
);
const sintelPosterUri = toDataUri(
  path.join(posterDir, "sintel.jpg"),
  "image/jpeg",
);
const tosPosterUri = toDataUri(
  path.join(posterDir, "tears-of-steel.png"),
  "image/png",
);

const cgvLogoHtml = `
<div style="width:1024px;height:452px;display:flex;align-items:center;justify-content:center;background:transparent;">
  <img src="${cgvLogoUri}" style="width:960px;height:auto;display:block;" />
</div>`;

const cgvWordmarkHtml = `
<div style="width:1536px;height:394px;display:flex;align-items:center;justify-content:center;background:transparent;">
  <img src="${cgvWordmarkUri}" style="width:1460px;height:auto;display:block;" />
</div>`;

// Main storefront architectural illuminated sign (exact authentic SVG embedded, never redrawn)
const storefrontSignHtml = `
<div style="width:2048px;height:512px;background:linear-gradient(180deg,#18191e 0%,#101114 100%);position:relative;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;box-sizing:border-box;border:10px solid #24262d;">
  <div style="position:absolute;top:0;left:0;right:0;height:14px;background:#EE2E24;"></div>
  <div style="position:absolute;bottom:0;left:0;right:0;height:10px;background:#EE2E24;"></div>
  <div style="position:absolute;left:42px;top:42px;bottom:42px;width:10px;background:#EE2E24;"></div>
  <div style="position:absolute;right:42px;top:42px;bottom:42px;width:10px;background:#EE2E24;"></div>
  <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:22px;padding-top:8px;">
    <img src="${cgvWordmarkUri}" style="height:265px;width:auto;display:block;filter:drop-shadow(0 0 22px rgba(238,46,36,0.45));" />
    <div style="display:flex;align-items:center;gap:28px;color:#F5F3EE;font-size:34px;font-weight:700;letter-spacing:10px;opacity:0.92;">
      <span>CULTUREPLEX</span>
      <span style="color:#EE2E24;">•</span>
      <span>BOX OFFICE</span>
      <span style="color:#EE2E24;">•</span>
      <span>NOW SHOWING</span>
    </div>
  </div>
</div>`;

function buildPosterHtml(imgUri, badge, badgeBg, title, meta) {
  return `
<div style="width:512px;height:768px;background:#0e0f12;position:relative;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;display:flex;flex-direction:column;">
  <div style="height:64px;background:${badgeBg};display:flex;align-items:center;justify-content:space-between;padding:0 22px;box-sizing:border-box;">
    <span style="color:#FFFFFF;font-size:26px;font-weight:800;letter-spacing:4px;">${badge}</span>
    <span style="color:#FFE5E0;font-size:18px;font-weight:700;letter-spacing:2px;">CGV</span>
  </div>
  <div style="flex:1;position:relative;overflow:hidden;background:#0a0b0e;">
    <img src="${imgUri}" style="width:100%;height:100%;object-fit:cover;object-position:center top;display:block;" />
    <div style="position:absolute;left:0;right:0;bottom:0;height:140px;background:linear-gradient(180deg,rgba(14,15,18,0) 0%,rgba(14,15,18,0.92) 78%,#0e0f12 100%);"></div>
  </div>
  <div style="height:106px;background:#121318;border-top:4px solid #EE2E24;padding:12px 20px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;gap:6px;">
    <div style="color:#FFFFFF;font-size:28px;font-weight:800;letter-spacing:1.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${title}</div>
    <div style="color:#D8DBE2;font-size:19px;font-weight:600;letter-spacing:2px;">${meta}</div>
  </div>
</div>`;
}

const posterSpriteHtml = buildPosterHtml(
  spritePosterUri,
  "NOW SHOWING",
  "#EE2E24",
  "SPRITE FRIGHT",
  "16:00 · STANDARD · HALL 01",
);

const posterSintelHtml = buildPosterHtml(
  sintelPosterUri,
  "NOW SHOWING",
  "#EE2E24",
  "SINTEL",
  "18:30 · PREMIUM · HALL 02",
);

const posterTosHtml = buildPosterHtml(
  tosPosterUri,
  "COMING SOON",
  "#1D2028",
  "TEARS OF STEEL",
  "21:00 · GRAND · HALL 03",
);

// Upper-floor horizontal cinema promotional banner (Tears of Steel + authentic CGV logo)
const upperBannerHtml = `
<div style="width:1024px;height:512px;background:#111216;position:relative;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;display:flex;">
  <div style="width:390px;height:512px;position:relative;overflow:hidden;flex-shrink:0;">
    <img src="${tosPosterUri}" style="width:100%;height:100%;object-fit:cover;object-position:center 20%;display:block;" />
    <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(17,18,22,0) 60%,#111216 100%);"></div>
  </div>
  <div style="flex:1;padding:34px 40px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(135deg,#111216 0%,#1d1f26 100%);border-right:12px solid #EE2E24;">
    <div style="display:flex;align-items:center;justify-content:space-between;">
      <span style="background:#EE2E24;color:#FFFFFF;font-size:22px;font-weight:800;letter-spacing:4px;padding:8px 18px;border-radius:4px;">GRAND SCREENING</span>
      <img src="${cgvLogoUri}" style="height:56px;width:auto;display:block;" />
    </div>
    <div>
      <div style="color:#F26F21;font-size:22px;font-weight:700;letter-spacing:5px;margin-bottom:8px;">NOW IN DOLBY &amp; GRAND HALL</div>
      <div style="color:#FFFFFF;font-size:58px;font-weight:900;letter-spacing:2px;line-height:1.05;">TEARS OF STEEL</div>
      <div style="color:#C8CDD6;font-size:24px;font-weight:600;margin-top:12px;letter-spacing:2px;">DAILY SHOWTIME 21:00 · TICKETS $9</div>
    </div>
    <div style="display:flex;gap:18px;color:#F5F3EE;font-size:20px;font-weight:700;letter-spacing:3px;border-top:2px solid #2F333D;padding-top:16px;">
      <span>BOX OFFICE</span>
      <span style="color:#EE2E24;">|</span>
      <span>POPCORN &amp; COLA</span>
      <span style="color:#EE2E24;">|</span>
      <span>RESERVED SEATS</span>
    </div>
  </div>
</div>`;

// Entrance information & opening hours signage
const entranceInfoHtml = `
<div style="width:512px;height:512px;background:#141519;border:10px solid #EE2E24;box-sizing:border-box;padding:32px;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;display:flex;flex-direction:column;justify-content:space-between;color:#F5F3EE;">
  <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #2A2D36;padding-bottom:18px;">
    <img src="${cgvLogoUri}" style="height:58px;width:auto;display:block;" />
    <span style="background:#EE2E24;color:#FFFFFF;font-size:20px;font-weight:800;letter-spacing:3px;padding:6px 14px;border-radius:4px;">ENTRANCE</span>
  </div>
  <div style="display:flex;flex-direction:column;gap:14px;">
    <div style="font-size:28px;font-weight:800;letter-spacing:3px;color:#FFFFFF;">BOX OFFICE &amp; TICKETS</div>
    <div style="font-size:21px;font-weight:600;color:#C8CDD6;letter-spacing:1.5px;">STANDARD · PREMIUM · GRAND</div>
    <div style="font-size:24px;font-weight:800;color:#F26F21;letter-spacing:2px;">TICKETS $9 · COMBO INCLUDED</div>
  </div>
  <div style="background:#1E2027;border-left:6px solid #EE2E24;padding:16px 20px;">
    <div style="font-size:18px;font-weight:700;color:#9EA4B0;letter-spacing:3px;">OPENING HOURS</div>
    <div style="font-size:28px;font-weight:800;color:#FFFFFF;letter-spacing:2px;margin-top:4px;">08:30 – 23:30 DAILY</div>
  </div>
</div>`;

// Modern reflective upper-floor cinema glass (smoked architectural glass + sky reflection + warm red lounge hint — NEVER flat black!)
const upperWindowSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="glass" x1="0" y1="0" x2="0.25" y2="1">
      <stop offset="0%" stop-color="#6A8CA8"/>
      <stop offset="45%" stop-color="#445C73"/>
      <stop offset="80%" stop-color="#293645"/>
      <stop offset="100%" stop-color="#1E2530"/>
    </linearGradient>
    <linearGradient id="lounge" x1="0.5" y1="1" x2="0.5" y2="0.25">
      <stop offset="0%" stop-color="#EE2E24" stop-opacity="0.24"/>
      <stop offset="50%" stop-color="#FF9B6A" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#glass)"/>
  <rect width="512" height="512" fill="url(#lounge)"/>
  <polygon points="30,0 175,0 35,512 -70,512" fill="#FFFFFF" opacity="0.24"/>
  <polygon points="225,0 295,0 155,512 85,512" fill="#FFFFFF" opacity="0.14"/>
  <rect x="0" y="246" width="512" height="14" fill="#181A20" opacity="0.55"/>
  <rect x="249" y="0" width="14" height="512" fill="#181A20" opacity="0.45"/>
</svg>`;

// Industrial dark brick texture (signature CGV Cultureplex loft brick)
const brickRows = [];
for (let r = 0; r < 16; r++) {
  const y = r * 32;
  const offset = (r % 2) * 32;
  for (let c = -1; c < 9; c++) {
    const x = c * 64 + offset;
    const shade = (r * 7 + c * 13) % 4;
    const colors = ["#3E2C29", "#48332F", "#362725", "#513934"];
    brickRows.push(
      `<rect x="${x + 2}" y="${y + 2}" width="60" height="28" rx="2" fill="${colors[(shade + 4) % 4]}"/>`,
    );
  }
}
const industrialBrickSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" fill="#1E1A1A"/>
  ${brickRows.join("")}
</svg>`;

// Dark gray architectural concrete panel texture
const darkConcreteSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="conc" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#353840"/>
      <stop offset="50%" stop-color="#2D3038"/>
      <stop offset="100%" stop-color="#262830"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#conc)"/>
  <g stroke="#1D1F25" stroke-width="4" opacity="0.7">
    <line x1="0" y1="128" x2="512" y2="128"/>
    <line x1="0" y1="256" x2="512" y2="256"/>
    <line x1="0" y1="384" x2="512" y2="384"/>
    <line x1="256" y1="0" x2="256" y2="512"/>
  </g>
  <g fill="#1A1C22" opacity="0.55">
    <circle cx="24" cy="24" r="4"/><circle cx="232" cy="24" r="4"/>
    <circle cx="280" cy="24" r="4"/><circle cx="488" cy="24" r="4"/>
    <circle cx="24" cy="152" r="4"/><circle cx="232" cy="152" r="4"/>
    <circle cx="280" cy="152" r="4"/><circle cx="488" cy="152" r="4"/>
    <circle cx="24" cy="280" r="4"/><circle cx="232" cy="280" r="4"/>
    <circle cx="280" cy="280" r="4"/><circle cx="488" cy="280" r="4"/>
    <circle cx="24" cy="408" r="4"/><circle cx="232" cy="408" r="4"/>
    <circle cx="280" cy="408" r="4"/><circle cx="488" cy="408" r="4"/>
  </g>
</svg>`;

const jobs = [
  {
    html: cgvLogoHtml,
    w: 1024,
    h: 452,
    transparent: true,
    out: [
      path.join(logoDir, "cgv-1024.png"),
      path.join(pubLogoDir, "cgv-1024.png"),
    ],
  },
  {
    html: cgvWordmarkHtml,
    w: 1536,
    h: 394,
    transparent: true,
    out: [
      path.join(logoDir, "cgv-cinemas-1024.png"),
      path.join(pubLogoDir, "cgv-cinemas-1024.png"),
    ],
  },
  {
    html: storefrontSignHtml,
    w: 2048,
    h: 512,
    transparent: false,
    out: [
      path.join(texDir, "storefront-sign.png"),
      path.join(pubTexDir, "storefront-sign.png"),
    ],
  },
  {
    html: posterSpriteHtml,
    w: 512,
    h: 768,
    transparent: false,
    out: [
      path.join(texDir, "poster-sprite-fright.png"),
      path.join(pubTexDir, "poster-sprite-fright.png"),
      path.join(texDir, "exterior-poster-frame.png"),
      path.join(pubTexDir, "exterior-poster-frame.png"),
    ],
  },
  {
    html: posterSintelHtml,
    w: 512,
    h: 768,
    transparent: false,
    out: [
      path.join(texDir, "poster-sintel.png"),
      path.join(pubTexDir, "poster-sintel.png"),
    ],
  },
  {
    html: posterTosHtml,
    w: 512,
    h: 768,
    transparent: false,
    out: [
      path.join(texDir, "poster-tears-of-steel.png"),
      path.join(pubTexDir, "poster-tears-of-steel.png"),
    ],
  },
  {
    html: upperBannerHtml,
    w: 1024,
    h: 512,
    transparent: false,
    out: [
      path.join(texDir, "upper-banner.png"),
      path.join(pubTexDir, "upper-banner.png"),
    ],
  },
  {
    html: entranceInfoHtml,
    w: 512,
    h: 512,
    transparent: false,
    out: [
      path.join(texDir, "entrance-info.png"),
      path.join(pubTexDir, "entrance-info.png"),
    ],
  },
  {
    html: upperWindowSvg,
    w: 512,
    h: 512,
    transparent: false,
    out: [
      path.join(texDir, "upper-window-glass.png"),
      path.join(pubTexDir, "upper-window-glass.png"),
    ],
  },
  {
    html: industrialBrickSvg,
    w: 512,
    h: 512,
    transparent: false,
    out: [
      path.join(texDir, "industrial-brick.png"),
      path.join(pubTexDir, "industrial-brick.png"),
    ],
  },
  {
    html: darkConcreteSvg,
    w: 512,
    h: 512,
    transparent: false,
    out: [
      path.join(texDir, "dark-concrete.png"),
      path.join(pubTexDir, "dark-concrete.png"),
    ],
  },
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  for (const job of jobs) {
    await page.setViewportSize({ width: job.w, height: job.h });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;padding:0;background:transparent;overflow:hidden;">${job.html}</body></html>`,
      { waitUntil: "load" },
    );
    const png = await page.screenshot({
      omitBackground: job.transparent,
      type: "png",
    });
    for (const target of job.out) {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(target, png);
    }
    console.log(
      `Rendered ${path.basename(job.out[0])} (${job.w}x${job.h}, ${(png.length / 1024).toFixed(1)}KB)`,
    );
  }
} finally {
  await browser.close();
}
