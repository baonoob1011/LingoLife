import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/honda");
const logoDir = path.join(brandDir, "logo");
const texDir = path.join(brandDir, "textures");
const pubDir = path.resolve("src/fe/public/assets/brands/honda");
const pubLogoDir = path.join(pubDir, "logo");
const pubTexDir = path.join(pubDir, "textures");

for (const dir of [logoDir, texDir, pubLogoDir, pubTexDir]) {
  mkdirSync(dir, { recursive: true });
}

copyFileSync(
  path.join(brandDir, "brand.config.json"),
  path.join(pubDir, "brand.config.json"),
);

// Embed authentic unmodified Honda Wing & Wordmark SVGs directly as lossless data URIs
const wingSvg = readFileSync(path.join(logoDir, "honda-wing.svg"), "utf8");
const wordmarkSvg = readFileSync(path.join(logoDir, "honda-wordmark.svg"), "utf8");
const wingUri = `data:image/svg+xml;base64,${Buffer.from(wingSvg, "utf8").toString("base64")}`;
const wordmarkUri = `data:image/svg+xml;base64,${Buffer.from(wordmarkSvg, "utf8").toString("base64")}`;

// 1. Main Illuminated Honda HEAD Storefront Fascia Sign (2048x448)
//    Authentic Honda Vietnam HEAD red & white fascia with Wing logo, HEAD badge & official Vietnamese subtitle
const storefrontSignHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:2048px;height:448px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="width:2048px;height:448px;background:linear-gradient(180deg,#DA0000 0%,#CC0000 60%,#A80000 100%);display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box;">
    <div style="height:12px;background:#FFFFFF;"></div>
    <div style="flex:1;display:flex;align-items:center;justify-content:space-between;padding:0 64px;gap:36px;">
      <!-- Official Honda Wing Logo on crisp white illuminated badge -->
      <div style="background:#FFFFFF;border-radius:18px;padding:18px 34px;box-shadow:0 6px 20px rgba(0,0,0,0.32);display:flex;align-items:center;justify-content:center;">
        <img src="${wingUri}" style="height:224px;width:auto;display:block;" />
      </div>
      <!-- Center HEAD Identity + Official Vietnamese Subtitle -->
      <div style="flex:1;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:14px;">
        <div style="display:flex;align-items:center;gap:24px;">
          <div style="background:#FFFFFF;border-radius:10px;padding:12px 24px;display:flex;align-items:center;">
            <img src="${wordmarkUri}" style="height:56px;width:auto;display:block;" />
          </div>
          <div style="background:#1A1E24;color:#FFFFFF;font-size:66px;font-weight:900;letter-spacing:6px;padding:6px 28px;border-radius:10px;border:4px solid #FFFFFF;">HEAD</div>
          <div style="color:#FFFFFF;font-size:38px;font-weight:800;letter-spacing:3px;">MOTORCYCLE SHOWROOM</div>
        </div>
        <div style="color:#FFFFFF;font-size:34px;font-weight:800;letter-spacing:1.5px;text-shadow:0 2px 8px rgba(0,0,0,0.35);">
          CỬA HÀNG BÁN XE VÀ DỊCH VỤ DO HONDA ỦY NHIỆM
        </div>
        <div style="display:flex;align-items:center;gap:18px;color:#FFE4E6;font-size:24px;font-weight:700;letter-spacing:2px;">
          <span>NEW MOTORCYCLES</span><span>&bull;</span><span>HONDA SERVICE</span><span>&bull;</span><span>GENUINE SPARE PARTS</span><span>&bull;</span><span>TEST RIDE</span>
        </div>
      </div>
    </div>
    <div style="height:14px;background:#D4DBE2;"></div>
  </div>
</body></html>`;

// 2. Motorcycle Showroom Promotional Poster (512x768)
const showroomPosterHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:512px;height:768px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="width:512px;height:768px;background:#FFFFFF;border:10px solid #CC0000;box-sizing:border-box;display:flex;flex-direction:column;">
    <div style="background:#CC0000;padding:22px 24px;display:flex;align-items:center;justify-content:space-between;">
      <div style="background:#FFFFFF;border-radius:10px;padding:8px 16px;">
        <img src="${wingUri}" style="height:64px;width:auto;display:block;" />
      </div>
      <div style="text-align:right;color:#FFFFFF;">
        <div style="font-size:28px;font-weight:900;letter-spacing:3px;">HONDA HEAD</div>
        <div style="font-size:15px;font-weight:700;color:#FFE4E6;">NEW MOTORCYCLES</div>
      </div>
    </div>
    <div style="flex:1;padding:22px 26px;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="text-align:center;">
        <div style="color:#1A1E24;font-size:30px;font-weight:900;">SHOWROOM LINEUP</div>
        <div style="color:#CC0000;font-size:18px;font-weight:800;margin-top:4px;">SH &bull; AIR BLADE &bull; VISION &bull; WINNER X</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:18px;font-weight:800;color:#1A1E24;">
        <div style="background:#F8FAFC;border-left:5px solid #CC0000;padding:12px;">SH &amp; SH Mode</div>
        <div style="background:#F8FAFC;border-left:5px solid #CC0000;padding:12px;">Air Blade &amp; Vario</div>
        <div style="background:#F8FAFC;border-left:5px solid #CC0000;padding:12px;">Vision &amp; Lead</div>
        <div style="background:#F8FAFC;border-left:5px solid #CC0000;padding:12px;">Winner X &bull; Wave</div>
      </div>
      <div style="background:#1A1E24;color:#FFFFFF;border-radius:12px;padding:18px;display:flex;flex-direction:column;gap:8px;font-size:19px;font-weight:700;">
        <div>&#10003; Sales Consultation &amp; Test Ride</div>
        <div>&#10003; Installment Payment Options</div>
        <div>&#10003; Genuine Warranty Service</div>
      </div>
      <div style="background:#CC0000;color:#FFFFFF;text-align:center;padding:14px;border-radius:10px;font-size:22px;font-weight:900;letter-spacing:2px;">MOTORCYCLE SHOWROOM</div>
    </div>
  </div>
</body></html>`;

// 3. Honda Service Center Signage Board (512x768)
const serviceBoardHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:512px;height:768px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="width:512px;height:768px;background:#1A1E24;border:10px solid #CC0000;box-sizing:border-box;display:flex;flex-direction:column;">
    <div style="background:#FFFFFF;padding:20px 24px;display:flex;align-items:center;justify-content:space-between;">
      <img src="${wingUri}" style="height:64px;width:auto;display:block;" />
      <div style="text-align:right;">
        <div style="color:#CC0000;font-size:26px;font-weight:900;letter-spacing:2px;">HONDA SERVICE</div>
        <div style="color:#1A1E24;font-size:15px;font-weight:800;">AUTHORIZED SERVICE CENTER</div>
      </div>
    </div>
    <div style="flex:1;padding:22px 28px;display:flex;flex-direction:column;justify-content:space-between;color:#FFFFFF;">
      <div style="color:#FCA5A5;font-size:20px;font-weight:800;letter-spacing:2px;border-bottom:2px solid #334155;padding-bottom:8px;">MAINTENANCE &amp; REPAIR</div>
      <div style="display:flex;flex-direction:column;gap:14px;font-size:23px;font-weight:800;">
        <div><span style="color:#EF4444;">&#9654;</span> Motorcycle Maintenance</div>
        <div><span style="color:#EF4444;">&#9654;</span> Oil Change &amp; Brake Inspection</div>
        <div><span style="color:#EF4444;">&#9654;</span> Tire Replacement &amp; Repair</div>
        <div><span style="color:#EF4444;">&#9654;</span> Genuine Spare Parts</div>
        <div><span style="color:#EF4444;">&#9654;</span> Warranty Service</div>
      </div>
      <div style="background:#262C36;border:2px solid #CC0000;border-radius:12px;padding:14px 16px;text-align:center;">
        <div style="font-size:20px;font-weight:900;">SERVICE RECEPTION &bull; CHECKOUT</div>
        <div style="color:#CBD5E1;font-size:17px;font-weight:700;margin-top:4px;">CUSTOMER WAITING AREA INSIDE</div>
      </div>
      <div style="text-align:center;color:#E2E8F0;font-size:19px;font-weight:700;">OPENING HOURS &bull; 07:30 – 20:00</div>
    </div>
  </div>
</body></html>`;

// 4. Customer Reception, Parking & Opening Hours Panel (1024x512)
const receptionDecalHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:512px;overflow:hidden;font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif;">
  <div style="width:1024px;height:512px;background:#FFFFFF;border:12px solid #CC0000;box-sizing:border-box;display:flex;flex-direction:column;">
    <div style="background:#CC0000;padding:20px 36px;display:flex;align-items:center;justify-content:space-between;">
      <div style="background:#FFFFFF;border-radius:10px;padding:8px 20px;display:flex;align-items:center;gap:16px;">
        <img src="${wingUri}" style="height:56px;width:auto;display:block;" />
        <span style="color:#CC0000;font-size:32px;font-weight:900;letter-spacing:3px;">HEAD</span>
      </div>
      <div style="background:#1A1E24;color:#FFFFFF;font-size:26px;font-weight:900;letter-spacing:3px;padding:10px 26px;border-radius:10px;">CUSTOMER SERVICE</div>
    </div>
    <div style="flex:1;padding:26px 40px;display:flex;justify-content:space-between;align-items:center;gap:28px;">
      <div style="flex:1;display:flex;flex-direction:column;gap:12px;">
        <div style="color:#CC0000;font-size:32px;font-weight:900;">SERVICE RECEPTION &amp; SALES</div>
        <div style="color:#1A1E24;font-size:24px;font-weight:800;">&#10003; Sales Consultation &bull; Test Ride &bull; Installment</div>
        <div style="color:#1A1E24;font-size:24px;font-weight:800;">&#10003; Motorcycle Repair &bull; Oil Change &bull; Genuine Parts</div>
        <div style="color:#475569;font-size:22px;font-weight:700;">Customer Parking &amp; Waiting Area Available</div>
      </div>
      <div style="width:270px;background:#F8FAFC;border:3px solid #1A1E24;border-radius:14px;padding:18px;text-align:center;">
        <div style="color:#CC0000;font-size:22px;font-weight:900;">OPENING HOURS</div>
        <div style="color:#1A1E24;font-size:36px;font-weight:900;margin:8px 0;">07:30 – 20:00</div>
        <div style="color:#475569;font-size:20px;font-weight:700;">MON – SUN</div>
      </div>
    </div>
  </div>
</body></html>`;

// 5. Outdoor Motorcycle Product Information Stand (512x768)
const specStandHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:512px;height:768px;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="width:512px;height:768px;background:#FFFFFF;border:8px solid #1A1E24;box-sizing:border-box;display:flex;flex-direction:column;">
    <div style="background:#CC0000;color:#FFFFFF;padding:24px;text-align:center;">
      <div style="font-size:34px;font-weight:900;letter-spacing:3px;">NEW MODELS</div>
      <div style="font-size:20px;font-weight:700;color:#FFE4E6;margin-top:4px;">HONDA VIETNAM OFFICIAL</div>
    </div>
    <div style="flex:1;padding:26px;display:flex;flex-direction:column;justify-content:space-between;color:#1A1E24;">
      <div style="font-size:26px;font-weight:900;color:#CC0000;">SH 160i &bull; AIR BLADE &bull; VISION</div>
      <div style="display:flex;flex-direction:column;gap:14px;font-size:22px;font-weight:700;">
        <div>&bull; eSP+ 4-Valve Engine</div>
        <div>&bull; Honda SMART Key</div>
        <div>&bull; ABS Braking System</div>
        <div>&bull; Full LED Lighting</div>
      </div>
      <div style="background:#F1F5F9;border-left:6px solid #CC0000;padding:16px;font-size:20px;font-weight:800;">TEST RIDE &amp; INSTALLMENT PAYMENT AT RECEPTION</div>
    </div>
  </div>
</body></html>`;

// 6. Honda Genuine Parts & Engine Oil Atlas (1024x512, 4x2 tiles)
const partsAtlasHtml = `<!doctype html>
<html><body style="margin:0;padding:0;width:1024px;height:512px;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;background:#1A1E24;">
  <div style="display:grid;grid-template-columns:repeat(4,256px);grid-template-rows:repeat(2,256px);width:1024px;height:512px;">
    <div style="background:#FFFFFF;border:6px solid #CC0000;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="background:#CC0000;color:#FFF;font-size:18px;font-weight:900;padding:6px;border-radius:6px;">HONDA GENUINE</div>
      <div style="color:#1A1E24;font-size:34px;font-weight:900;">PRO OIL</div>
      <div style="color:#CC0000;font-size:18px;font-weight:800;">10W-30 SCOOTER</div>
    </div>
    <div style="background:#1A1E24;border:6px solid #CC0000;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="background:#CC0000;color:#FFF;font-size:18px;font-weight:900;padding:6px;border-radius:6px;">HONDA PARTS</div>
      <div style="color:#FFFFFF;font-size:32px;font-weight:900;">BRAKE PAD</div>
      <div style="color:#FCA5A5;font-size:18px;font-weight:800;">GENUINE OEM</div>
    </div>
    <div style="background:#F8FAFC;border:6px solid #1A1E24;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="background:#1A1E24;color:#FFF;font-size:18px;font-weight:900;padding:6px;border-radius:6px;">HONDA HEAD</div>
      <div style="color:#CC0000;font-size:32px;font-weight:900;">AIR FILTER</div>
      <div style="color:#475569;font-size:18px;font-weight:800;">MAINTENANCE</div>
    </div>
    <div style="background:#CC0000;border:6px solid #FFFFFF;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="background:#FFFFFF;color:#CC0000;font-size:18px;font-weight:900;padding:6px;border-radius:6px;">SAFETY GEAR</div>
      <div style="color:#FFFFFF;font-size:32px;font-weight:900;">HELMET</div>
      <div style="color:#FFE4E6;font-size:18px;font-weight:800;">HONDA OFFICIAL</div>
    </div>
    <div style="background:#FFFFFF;border:6px solid #1E293B;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="background:#CC0000;color:#FFF;font-size:18px;font-weight:900;padding:6px;border-radius:6px;">DRIVE BELT</div>
      <div style="color:#1A1E24;font-size:32px;font-weight:900;">V-BELT</div>
      <div style="color:#475569;font-size:18px;font-weight:800;">SCOOTER OEM</div>
    </div>
    <div style="background:#1E293B;border:6px solid #CBD5E1;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="background:#CC0000;color:#FFF;font-size:18px;font-weight:900;padding:6px;border-radius:6px;">SPARK PLUG</div>
      <div style="color:#FFFFFF;font-size:30px;font-weight:900;">IGNITION</div>
      <div style="color:#CBD5E1;font-size:18px;font-weight:800;">GENUINE PARTS</div>
    </div>
    <div style="background:#FFFFFF;border:6px solid #CC0000;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="background:#1A1E24;color:#FFF;font-size:18px;font-weight:900;padding:6px;border-radius:6px;">COOLANT</div>
      <div style="color:#CC0000;font-size:30px;font-weight:900;">RADIATOR</div>
      <div style="color:#475569;font-size:18px;font-weight:800;">HONDA FLUID</div>
    </div>
    <div style="background:#1A1E24;border:6px solid #FFFFFF;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
      <div style="background:#CC0000;color:#FFF;font-size:18px;font-weight:900;padding:6px;border-radius:6px;">BATTERY</div>
      <div style="color:#FFFFFF;font-size:32px;font-weight:900;">12V OEM</div>
      <div style="color:#FCA5A5;font-size:18px;font-weight:800;">WARRANTY</div>
    </div>
  </div>
</body></html>`;

const jobs = [
  { html: storefrontSignHtml, w: 2048, h: 448, out: [path.join(texDir, "storefront-sign.png"), path.join(pubTexDir, "storefront-sign.png")] },
  { html: showroomPosterHtml, w: 512, h: 768, out: [path.join(texDir, "showroom-poster.png"), path.join(pubTexDir, "showroom-poster.png")] },
  { html: serviceBoardHtml, w: 512, h: 768, out: [path.join(texDir, "service-board.png"), path.join(pubTexDir, "service-board.png")] },
  { html: receptionDecalHtml, w: 1024, h: 512, out: [path.join(texDir, "reception-decal.png"), path.join(pubTexDir, "reception-decal.png")] },
  { html: specStandHtml, w: 512, h: 768, out: [path.join(texDir, "bike-spec-stand.png"), path.join(pubTexDir, "bike-spec-stand.png")] },
  { html: partsAtlasHtml, w: 1024, h: 512, out: [path.join(texDir, "honda-parts-atlas.png"), path.join(pubTexDir, "honda-parts-atlas.png")] },
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  for (const job of jobs) {
    await page.setViewportSize({ width: job.w, height: job.h });
    await page.setContent(job.html, { waitUntil: "load" });
    const buf = await page.screenshot({ omitBackground: false });
    for (const target of job.out) {
      writeFileSync(target, buf);
    }
    console.log(`Rendered ${path.basename(job.out[0])} (${job.w}x${job.h}, ${(buf.length / 1024).toFixed(1)} KB)`);
  }
} finally {
  await browser.close();
}
