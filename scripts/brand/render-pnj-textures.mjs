import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const logoPath = path.join(repoRoot, "assets/brands/pnj/logo/pnj-official.png");
const outAssetDir = path.join(repoRoot, "assets/brands/pnj/textures");
const outPublicDir = path.join(repoRoot, "src/fe/public/assets/brands/pnj/textures");

fs.mkdirSync(outAssetDir, { recursive: true });
fs.mkdirSync(outPublicDir, { recursive: true });

const logoDataUri = `data:image/png;base64,${fs.readFileSync(logoPath).toString("base64")}`;

const templates = [
  {
    name: "storefront-sign.png",
    width: 2048,
    height: 512,
    html: `<!doctype html><html><body style="margin:0;width:2048px;height:512px;background:linear-gradient(180deg,#09284d 0%,#051b36 100%);display:flex;align-items:center;justify-content:center;font-family:'Georgia','Times New Roman',serif;position:relative;overflow:hidden;">
      <div style="position:absolute;inset:20px;border:4px solid #c9a14a;"></div>
      <div style="position:absolute;inset:32px;border:1.5px solid rgba(229,199,123,0.45);"></div>
      <div style="display:flex;align-items:center;gap:64px;z-index:2;">
        <div style="text-align:right;color:#e5c77b;letter-spacing:9px;font-size:28px;font-weight:600;text-transform:uppercase;line-height:1.5;">
          <div>GOLD</div>
          <div style="font-size:22px;color:#d6dde8;letter-spacing:6px;">JEWELRY</div>
        </div>
        <div style="width:2px;height:150px;background:linear-gradient(180deg,transparent,#c9a14a,transparent);"></div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:14px;">
          <div style="background:linear-gradient(180deg,#ffffff 0%,#f7f4ec 100%);padding:22px 62px;border-radius:10px;border:3px solid #c9a14a;box-shadow:0 8px 28px rgba(0,0,0,0.45),inset 0 0 12px rgba(201,161,74,0.18);">
            <img src="${logoDataUri}" style="height:178px;width:auto;display:block;" />
          </div>
          <div style="color:#f0d48a;font-size:38px;letter-spacing:16px;font-weight:700;padding-left:16px;text-shadow:0 2px 10px rgba(0,0,0,0.5);">FINE JEWELRY</div>
        </div>
        <div style="width:2px;height:150px;background:linear-gradient(180deg,transparent,#c9a14a,transparent);"></div>
        <div style="text-align:left;color:#e5c77b;letter-spacing:9px;font-size:28px;font-weight:600;text-transform:uppercase;line-height:1.5;">
          <div>DIAMOND</div>
          <div style="font-size:22px;color:#d6dde8;letter-spacing:6px;">COLLECTION</div>
        </div>
      </div>
    </body></html>`,
  },
  {
    name: "blade-sign.png",
    width: 512,
    height: 512,
    html: `<!doctype html><html><body style="margin:0;width:512px;height:512px;background:linear-gradient(180deg,#ffffff 0%,#f5f1e6 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Georgia','Times New Roman',serif;position:relative;box-sizing:border-box;">
      <div style="position:absolute;inset:16px;border:6px solid #003468;"></div>
      <div style="position:absolute;inset:28px;border:2px solid #c9a14a;"></div>
      <img src="${logoDataUri}" style="width:360px;height:auto;display:block;margin-bottom:26px;" />
      <div style="width:240px;height:2px;background:#c9a14a;margin-bottom:20px;"></div>
      <div style="color:#003468;font-size:28px;font-weight:700;letter-spacing:7px;padding-left:7px;">FINE JEWELRY</div>
    </body></html>`,
  },
  {
    name: "wall-logo.png",
    width: 1024,
    height: 512,
    html: `<!doctype html><html><body style="margin:0;width:1024px;height:512px;background:radial-gradient(circle at 50% 42%,#103868 0%,#061d3a 75%);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Georgia','Times New Roman',serif;position:relative;">
      <div style="position:absolute;inset:22px;border:3px solid #c9a14a;"></div>
      <div style="position:absolute;inset:32px;border:1px solid rgba(229,199,123,0.4);"></div>
      <div style="background:linear-gradient(180deg,#ffffff 0%,#f7f4ec 100%);padding:22px 54px;border-radius:10px;border:3px solid #c9a14a;box-shadow:0 10px 30px rgba(0,0,0,0.45);margin-bottom:24px;">
        <img src="${logoDataUri}" style="height:142px;width:auto;display:block;" />
      </div>
      <div style="color:#f0d48a;font-size:32px;font-weight:700;letter-spacing:10px;padding-left:10px;margin-bottom:12px;">FINE JEWELRY</div>
      <div style="color:#d6e0ee;font-size:20px;letter-spacing:5px;font-family:'Segoe UI',Arial,sans-serif;font-weight:600;">CUSTOMER CONSULTATION</div>
    </body></html>`,
  },
  {
    name: "gold-poster.png",
    width: 768,
    height: 1024,
    html: `<!doctype html><html><body style="margin:0;width:768px;height:1024px;background:linear-gradient(165deg,#0b2c54 0%,#061a34 55%,#132844 100%);display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:56px 48px;box-sizing:border-box;font-family:'Georgia','Times New Roman',serif;position:relative;color:#fff;">
      <div style="position:absolute;inset:22px;border:3px solid #c9a14a;"></div>
      <div style="position:absolute;inset:34px;border:1px solid rgba(229,199,123,0.45);"></div>
      <div style="background:#ffffff;padding:14px 36px;border-radius:8px;border:2px solid #c9a14a;z-index:2;">
        <img src="${logoDataUri}" style="height:76px;width:auto;display:block;" />
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;text-align:center;z-index:2;gap:20px;">
        <div style="width:260px;height:260px;border-radius:50%;border:4px solid #e5c77b;background:radial-gradient(circle at 38% 35%,rgba(229,199,123,0.38),rgba(201,161,74,0.08) 65%,transparent);display:flex;align-items:center;justify-content:center;box-shadow:0 0 48px rgba(201,161,74,0.28);">
          <div style="width:168px;height:168px;border-radius:50%;border:14px solid #e5c77b;box-shadow:inset 0 0 24px rgba(255,240,190,0.6),0 0 24px rgba(201,161,74,0.5);"></div>
        </div>
        <div style="color:#f0d48a;font-size:24px;letter-spacing:8px;font-family:'Segoe UI',Arial,sans-serif;font-weight:600;">SIGNATURE COLLECTION</div>
        <div style="font-size:66px;font-weight:700;letter-spacing:4px;line-height:1.08;color:#ffffff;">GOLD<br/>JEWELRY</div>
        <div style="width:160px;height:3px;background:#c9a14a;"></div>
        <div style="font-size:26px;color:#e5c77b;letter-spacing:3px;font-family:'Segoe UI',Arial,sans-serif;line-height:1.5;">
          NECKLACES &bull; RINGS<br/>BRACELETS &bull; EARRINGS
        </div>
      </div>
      <div style="color:#d6e0ee;font-size:24px;letter-spacing:7px;font-weight:600;z-index:2;">FINE JEWELRY</div>
    </body></html>`,
  },
  {
    name: "wedding-poster.png",
    width: 768,
    height: 1024,
    html: `<!doctype html><html><body style="margin:0;width:768px;height:1024px;background:linear-gradient(170deg,#faf7f0 0%,#eee7d8 52%,#082344 52.3%,#051933 100%);display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:56px 48px;box-sizing:border-box;font-family:'Georgia','Times New Roman',serif;position:relative;">
      <div style="position:absolute;inset:22px;border:3px solid #c9a14a;"></div>
      <div style="position:absolute;inset:34px;border:1px solid rgba(201,161,74,0.55);"></div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:26px;z-index:2;">
        <img src="${logoDataUri}" style="height:82px;width:auto;display:block;" />
        <div style="color:#003468;font-size:24px;letter-spacing:7px;font-family:'Segoe UI',Arial,sans-serif;font-weight:700;">DIAMOND COLLECTION</div>
        <div style="width:180px;height:180px;transform:rotate(45deg);border:4px solid #c9a14a;background:linear-gradient(135deg,#ffffff 0%,#dbe8f8 48%,#c2d6f0 100%);box-shadow:0 12px 32px rgba(0,52,104,0.22);margin-top:16px;display:flex;align-items:center;justify-content:center;">
          <div style="width:120px;height:120px;border:2px solid rgba(0,52,104,0.35);background:linear-gradient(135deg,#ffffff,#eef5ff);"></div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:18px;z-index:2;color:#ffffff;padding-bottom:10px;">
        <div style="font-size:56px;font-weight:700;letter-spacing:4px;line-height:1.12;color:#ffffff;">WEDDING<br/>COLLECTION</div>
        <div style="width:160px;height:3px;background:#c9a14a;"></div>
        <div style="font-size:28px;color:#f0d48a;letter-spacing:5px;font-family:'Segoe UI',Arial,sans-serif;font-weight:600;">ENGAGEMENT RINGS</div>
        <div style="font-size:22px;color:#d6e0ee;letter-spacing:4px;font-family:'Segoe UI',Arial,sans-serif;">DIAMONDS &bull; PEARLS &bull; BRIDAL SETS</div>
      </div>
    </body></html>`,
  },
  {
    name: "service-board.png",
    width: 1024,
    height: 256,
    html: `<!doctype html><html><body style="margin:0;width:1024px;height:256px;background:linear-gradient(180deg,#082344 0%,#051830 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Segoe UI',Arial,sans-serif;position:relative;color:#ffffff;gap:14px;">
      <div style="position:absolute;inset:10px;border:2px solid #c9a14a;"></div>
      <div style="font-family:'Georgia',serif;color:#f0d48a;font-size:32px;letter-spacing:8px;font-weight:700;">FINE JEWELRY &bull; CUSTOMER CONSULTATION</div>
      <div style="font-size:21px;letter-spacing:4px;color:#e6eef8;font-weight:600;">GOLD JEWELRY &nbsp;|&nbsp; DIAMOND COLLECTION &nbsp;|&nbsp; WEDDING COLLECTION &nbsp;|&nbsp; ENGAGEMENT RINGS</div>
      <div style="font-size:19px;letter-spacing:5px;color:#c9a14a;font-weight:600;">OPEN DAILY &nbsp; 09:00 – 21:00</div>
    </body></html>`,
  },
  {
    name: "marble-vein.png",
    width: 1024,
    height: 1024,
    html: `<!doctype html><html><body style="margin:0;width:1024px;height:1024px;background:#f5f3ee;position:relative;overflow:hidden;">
      <svg width="1024" height="1024" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#faf8f4"/>
            <stop offset="50%" stop-color="#f2efe8"/>
            <stop offset="100%" stop-color="#f7f4ee"/>
          </linearGradient>
        </defs>
        <rect width="1024" height="1024" fill="url(#bg)"/>
        <path d="M-20,180 C180,220 340,120 560,290 C720,410 860,340 1050,420" stroke="#d9d4c9" stroke-width="5" fill="none" opacity="0.7"/>
        <path d="M-10,540 C210,480 420,620 640,510 C820,420 910,560 1050,510" stroke="#d5cfc2" stroke-width="4" fill="none" opacity="0.65"/>
        <path d="M120,-20 C240,190 190,410 380,620 C510,760 660,840 760,1040" stroke="#ded7c8" stroke-width="6" fill="none" opacity="0.55"/>
        <path d="M620,-20 C580,160 720,310 610,520 C510,710 680,860 920,1040" stroke="#e2d5b8" stroke-width="3" fill="none" opacity="0.5"/>
        <path d="M-20,820 C220,760 390,900 620,820 C790,760 920,850 1050,790" stroke="#d8d3c7" stroke-width="3.5" fill="none" opacity="0.6"/>
      </svg>
    </body></html>`,
  },
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const t of templates) {
    const page = await browser.newPage({ viewport: { width: t.width, height: t.height } });
    await page.setContent(t.html, { waitUntil: "load" });
    const out1 = path.join(outAssetDir, t.name);
    const out2 = path.join(outPublicDir, t.name);
    await page.screenshot({ path: out1 });
    fs.copyFileSync(out1, out2);
    await page.close();
    console.log("Rendered:", t.name, `${t.width}x${t.height}`);
  }
} finally {
  await browser.close();
}
