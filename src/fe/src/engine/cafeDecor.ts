import { CanvasTexture, SRGBColorSpace } from "three";
import type { CafeCatalogData } from "../contracts/cafeCatalog";
import { CAFE_BRAND } from "./cafeBrand";

export type CafeMood = {
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunColor: string;
  sunIntensity: number;
  windowColor: string;
  windowGlow: number;
  pendantColor: string;
  pendantIntensity: number;
  beamOpacity: number;
  fogColor: string;
};

export function cafeMood(time: string): CafeMood {
  const t = time.toLowerCase();
  if (t.includes("night")) {
    return {
      hemiSky: "#4c6282",
      hemiGround: "#3b2618",
      hemiIntensity: 0.62,
      sunColor: "#8ca8e8",
      sunIntensity: 0.22,
      windowColor: "#ffffff",
      windowGlow: 0.42,
      pendantColor: "#ffbe6b",
      pendantIntensity: 13,
      beamOpacity: 0,
      fogColor: "#1a1512",
    };
  }
  if (t.includes("sunset") || t.includes("evening")) {
    return {
      hemiSky: "#f7c296",
      hemiGround: "#694228",
      hemiIntensity: 0.88,
      sunColor: "#ff9d57",
      sunIntensity: 1.35,
      windowColor: "#ffffff",
      windowGlow: 0.72,
      pendantColor: "#ffc470",
      pendantIntensity: 10.5,
      beamOpacity: 0.085,
      fogColor: "#2a1e16",
    };
  }
  if (t.includes("noon") || t.includes("afternoon")) {
    return {
      hemiSky: "#faf3e6",
      hemiGround: "#7e5a3e",
      hemiIntensity: 1.02,
      sunColor: "#fff1d0",
      sunIntensity: 1.25,
      windowColor: "#ffffff",
      windowGlow: 0.85,
      pendantColor: "#ffd28a",
      pendantIntensity: 6.5,
      beamOpacity: 0.055,
      fogColor: "#2e251e",
    };
  }
  return {
    hemiSky: "#fae8d0",
    hemiGround: "#755137",
    hemiIntensity: 0.96,
    sunColor: "#ffd99c",
    sunIntensity: 1.3,
    windowColor: "#ffffff",
    windowGlow: 0.8,
    pendantColor: "#ffc875",
    pendantIntensity: 8.5,
    beamOpacity: 0.075,
    fogColor: "#2c2219",
  };
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  return { canvas, ctx };
}

function toTexture(canvas: HTMLCanvasElement) {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createMenuTexture(catalog: CafeCatalogData | null) {
  const { canvas, ctx } = makeCanvas(1024, 512);
  ctx.fillStyle = CAFE_BRAND.colors.darkGreen;
  ctx.fillRect(0, 0, 1024, 512);
  ctx.strokeStyle = CAFE_BRAND.colors.primary;
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 1000, 488);

  // Header bar
  ctx.fillStyle = CAFE_BRAND.colors.primary;
  ctx.fillRect(22, 22, 980, 62);
  ctx.fillStyle = CAFE_BRAND.colors.white;
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(catalog?.storeName ?? "MENU DATA UNAVAILABLE", 44, 62);
  ctx.textAlign = "right";
  ctx.font = "600 18px system-ui, sans-serif";
  ctx.fillStyle = "#d9f2e6";
  const sizes =
    catalog?.items
      .flatMap((item) => item.variants.map((variant) => variant.name))
      .filter((name, index, all) => all.indexOf(name) === index) ?? [];
  ctx.fillText(sizes.join(" · ").toUpperCase(), 978, 60);

  if (!catalog || catalog.items.length === 0) {
    ctx.textAlign = "center";
    ctx.fillStyle = CAFE_BRAND.colors.cream;
    ctx.font = "bold 24px system-ui, sans-serif";
    ctx.fillText("MENU DATA UNAVAILABLE", 512, 270);
    return toTexture(canvas);
  }

  const categories = Array.from(
    catalog.items
      .reduce((grouped, item) => {
        const code = item.categoryCode ?? "OTHER";
        const entry = grouped.get(code) ?? {
          name: item.categoryName ?? code,
          items: [],
        };
        entry.items.push(item);
        grouped.set(code, entry);
        return grouped;
      }, new Map<string, { name: string; items: typeof catalog.items }>())
      .values(),
  );
  const columns = [
    categories.slice(0, Math.ceil(categories.length / 2)),
    categories.slice(Math.ceil(categories.length / 2)),
  ];
  for (const [columnIndex, column] of columns.entries()) {
    const x = columnIndex === 0 ? 40 : 530;
    const width = columnIndex === 0 ? 450 : 454;
    let y = 114;
    for (const category of column) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#8ce0b8";
      ctx.font = "bold 16px system-ui, sans-serif";
      ctx.fillText(category.name.toUpperCase(), x, y);
      y += 8;
      ctx.fillStyle = "#ffffff28";
      ctx.fillRect(x, y, width, 2);
      y += 21;
      for (const item of category.items) {
        ctx.textAlign = "left";
        ctx.fillStyle = item.available ? CAFE_BRAND.colors.cream : "#b4aaa0";
        ctx.font = "600 14px system-ui, sans-serif";
        ctx.fillText(item.name.slice(0, 34), x, y);
        ctx.textAlign = "right";
        ctx.fillStyle = item.available ? "#ffe1a4" : "#b4aaa0";
        ctx.font = "bold 14px system-ui, sans-serif";
        const price = new Intl.NumberFormat(catalog.locale, {
          style: "currency",
          currency: catalog.currency,
        }).format(item.basePrice);
        ctx.fillText(item.available ? price : "UNAVAILABLE", x + width, y);
        y += 20;
      }
      y += 8;
    }
  }
  if (catalog.items.some((item) => item.priceStatus === "SIMULATED")) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe1a4";
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillText("SIMULATED IN-GAME PRICES", 512, 492);
  }

  return toTexture(canvas);
}

export function createPosTexture(catalog: CafeCatalogData | null) {
  const { canvas, ctx } = makeCanvas(256, 160);
  ctx.fillStyle = "#111e1a";
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = CAFE_BRAND.colors.primary;
  ctx.fillRect(10, 10, 236, 30);
  ctx.fillStyle = CAFE_BRAND.colors.white;
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText(catalog?.storeName.toUpperCase() ?? "MENU UNAVAILABLE", 18, 30);

  const tiles = (catalog?.items ?? []).slice(0, 4).map((item) => [
    item.name.toUpperCase(),
    new Intl.NumberFormat(catalog?.locale ?? "en-US", {
      style: "currency",
      currency: catalog?.currency ?? "USD",
    }).format(item.basePrice),
    item.available ? CAFE_BRAND.colors.primary : "#555555",
  ]);
  tiles.forEach(([label, price, color], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 14 + col * 116;
    const y = 50 + row * 48;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 108, 40);
    ctx.fillStyle = "#fff9ee";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.fillText(label.slice(0, 13), x + 10, y + 18);
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillText(price, x + 10, y + 33);
  });

  return toTexture(canvas);
}

export function createChalkboardTexture() {
  const { canvas, ctx } = makeCanvas(256, 320);
  ctx.fillStyle = CAFE_BRAND.colors.darkGreen;
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = CAFE_BRAND.colors.primary;
  ctx.lineWidth = 7;
  ctx.strokeRect(12, 12, 232, 296);

  ctx.textAlign = "center";
  ctx.fillStyle = "#8ce0b8";
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillText("TODAY'S CAFE NOTE", 128, 56);

  ctx.fillStyle = CAFE_BRAND.colors.white;
  ctx.font = "bold 26px system-ui, sans-serif";
  ctx.fillText("JUNIPER", 128, 102);
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.fillText("COFFEE", 128, 132);

  ctx.strokeStyle = "#00754A";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(44, 154);
  ctx.lineTo(212, 154);
  ctx.stroke();

  ctx.fillStyle = "#cfe5dc";
  ctx.font = "15px system-ui, sans-serif";
  ctx.fillText("CURRENT CAFE MENU", 128, 190);
  ctx.fillStyle = "#ffe1a4";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText("ASK STAFF FOR DETAILS", 128, 220);
  ctx.fillStyle = "#fff7e8";
  ctx.font = "14px system-ui, sans-serif";
  ctx.fillText("MENU AND OPTIONS MAY VARY", 128, 264);
  ctx.fillStyle = "#8ce0b8";
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.fillText("SEE THE CURRENT MENU", 128, 288);

  return toTexture(canvas);
}

/**
 * Loads the single shared high-resolution brand emblem texture from local brand assets
 * (no procedural Canvas approximation of trademarked logos).
 */
export function createReserveMedallionTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = CAFE_BRAND.colors.darkGreen;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.fillStyle = CAFE_BRAND.colors.cream;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = CAFE_BRAND.colors.primary;
  ctx.stroke();
  return toTexture(canvas);
}

export function createArtTexture(variant: 0 | 1) {
  const { canvas, ctx } = makeCanvas(256, 320);
  ctx.fillStyle =
    variant === 0 ? CAFE_BRAND.colors.darkGreen : CAFE_BRAND.colors.cream;
  ctx.fillRect(0, 0, 256, 320);

  ctx.strokeStyle = CAFE_BRAND.colors.primary;
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 232, 296);

  if (variant === 0) {
    ctx.fillStyle = CAFE_BRAND.colors.primary;
    ctx.beginPath();
    ctx.arc(128, 126, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(112, 140, 22, 42, -0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ccead9";
    ctx.beginPath();
    ctx.ellipse(146, 132, 20, 38, 0.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(CAFE_BRAND.displayName.toUpperCase(), 128, 240);
    ctx.fillStyle = "#8ce0b8";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.fillText("FRESHLY BREWED DAILY", 128, 268);
  } else {
    ctx.fillStyle = CAFE_BRAND.colors.darkGreen;
    ctx.fillRect(36, 44, 184, 168);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(128, 138, 40, 0, Math.PI);
    ctx.fill();
    ctx.fillRect(88, 108, 80, 32);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(174, 130, 14, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();

    ctx.fillStyle = CAFE_BRAND.colors.primary;
    ctx.beginPath();
    ctx.arc(128, 132, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#8ce0b8";
    ctx.lineWidth = 4;
    for (const x of [112, 128, 144]) {
      ctx.beginPath();
      ctx.moveTo(x, 94);
      ctx.quadraticCurveTo(x - 6, 80, x + 4, 66);
      ctx.stroke();
    }

    ctx.fillStyle = CAFE_BRAND.colors.darkGreen;
    ctx.font = "bold 17px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ENJOY YOUR COFFEE", 128, 248);
    ctx.fillStyle = CAFE_BRAND.colors.primary;
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.fillText("HOT · ICED · BLENDED", 128, 272);
  }

  return toTexture(canvas);
}

export function createSignTexture(
  title: string,
  subtitle = "",
  bg = "#172d28",
  fg = "#fff5e2",
  accent = "#e2b262",
  width = 320,
  height = 128,
) {
  const { canvas, ctx } = makeCanvas(width, height);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(5, Math.round(height * 0.045));
  ctx.strokeRect(8, 8, width - 16, height - 16);

  ctx.textAlign = "center";
  ctx.fillStyle = fg;
  const maxTextW = width - 36;
  let titleSize = Math.round(height * (subtitle ? 0.28 : 0.34));
  ctx.font = `bold ${titleSize}px Georgia, serif`;
  const titleW = ctx.measureText(title).width;
  if (titleW > maxTextW && titleW > 0) {
    titleSize = Math.max(14, Math.floor((titleSize * maxTextW) / titleW));
    ctx.font = `bold ${titleSize}px Georgia, serif`;
  }
  ctx.fillText(title, width / 2, subtitle ? height * 0.48 : height * 0.58);

  if (subtitle) {
    ctx.fillStyle = accent;
    let subSize = Math.round(height * 0.155);
    ctx.font = `600 ${subSize}px system-ui, sans-serif`;
    const subW = ctx.measureText(subtitle).width;
    if (subW > maxTextW && subW > 0) {
      subSize = Math.max(10, Math.floor((subSize * maxTextW) / subW));
      ctx.font = `600 ${subSize}px system-ui, sans-serif`;
    }
    ctx.fillText(subtitle, width / 2, height * 0.78);
  }
  return toTexture(canvas);
}

export function createWindowGlassTexture(time: string) {
  const { canvas, ctx } = makeCanvas(512, 384);
  const t = time.toLowerCase();
  const isNight = t.includes("night");
  const isSunset = t.includes("sunset") || t.includes("evening");
  const isNoon = t.includes("noon") || t.includes("afternoon");

  // 1. Soft atmospheric backlit gradient (warm luxury cafe glass, no flat pasted photo)
  const bg = ctx.createLinearGradient(0, 0, 0, 384);
  if (isNight) {
    bg.addColorStop(0, "#101b2d");
    bg.addColorStop(0.55, "#1b2c45");
    bg.addColorStop(1, "#2a3548");
  } else if (isSunset) {
    bg.addColorStop(0, "#9b7fa6");
    bg.addColorStop(0.42, "#e89d72");
    bg.addColorStop(0.78, "#ffd093");
    bg.addColorStop(1, "#ffe7bf");
  } else if (isNoon) {
    bg.addColorStop(0, "#cde4f5");
    bg.addColorStop(0.45, "#eef5f8");
    bg.addColorStop(1, "#faf4e6");
  } else {
    // Morning: sunlit champagne gold & pale sky mist
    bg.addColorStop(0, "#c8dfeb");
    bg.addColorStop(0.42, "#f3ebd9");
    bg.addColorStop(0.76, "#fff0cc");
    bg.addColorStop(1, "#f7e3bd");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 384);

  // 2. Soft out-of-focus ambient light dapples / bokeh (night streetlamps or morning sun glow)
  if (isNight) {
    const bokeh: [number, number, number, string][] = [
      [88, 180, 44, "rgba(255, 198, 102, 0.34)"],
      [154, 214, 28, "rgba(255, 168, 86, 0.28)"],
      [258, 168, 52, "rgba(255, 214, 128, 0.32)"],
      [348, 226, 36, "rgba(255, 182, 92, 0.30)"],
      [428, 174, 48, "rgba(255, 224, 150, 0.28)"],
      [195, 118, 22, "rgba(255, 238, 195, 0.22)"],
      [392, 116, 26, "rgba(255, 206, 122, 0.24)"],
    ];
    for (const [bx, by, br, color] of bokeh) {
      const rg = ctx.createRadialGradient(bx, by, 2, bx, by, br);
      rg.addColorStop(0, color);
      rg.addColorStop(1, "rgba(255, 198, 102, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Soft sun halo + diagonal sunlight sheen across glass
    const halo = ctx.createRadialGradient(
      isSunset ? 130 : 370,
      isSunset ? 175 : 88,
      16,
      isSunset ? 130 : 370,
      isSunset ? 175 : 88,
      260,
    );
    halo.addColorStop(
      0,
      isSunset ? "rgba(255, 212, 146, 0.65)" : "rgba(255, 250, 232, 0.72)",
    );
    halo.addColorStop(1, "rgba(255, 245, 220, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 512, 384);

    // Subtle soft sunlit diagonal light streaks
    ctx.save();
    ctx.globalAlpha = isNoon ? 0.16 : 0.22;
    ctx.fillStyle = "#fff8e8";
    for (const sx of [60, 195, 340]) {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 68, 0);
      ctx.lineTo(sx - 58, 384);
      ctx.lineTo(sx - 126, 384);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Architectural vertical fluted / reeded glass micro-ribs
  for (let x = 0; x < 512; x += 10) {
    ctx.fillStyle = isNight
      ? "rgba(255, 245, 225, 0.035)"
      : "rgba(255, 255, 255, 0.13)";
    ctx.fillRect(x, 0, 3, 384);
    ctx.fillStyle = isNight
      ? "rgba(8, 14, 24, 0.12)"
      : "rgba(92, 68, 44, 0.045)";
    ctx.fillRect(x + 5, 0, 2, 384);
  }

  // 4. Frosted privacy band along lower 26% of the glass
  const frostY = 284;
  const frost = ctx.createLinearGradient(0, frostY, 0, 384);
  if (isNight) {
    frost.addColorStop(0, "rgba(42, 62, 76, 0.56)");
    frost.addColorStop(1, "rgba(26, 40, 52, 0.74)");
  } else {
    frost.addColorStop(0, "rgba(250, 243, 230, 0.62)");
    frost.addColorStop(1, "rgba(239, 228, 208, 0.80)");
  }
  ctx.fillStyle = frost;
  ctx.fillRect(0, frostY, 512, 384 - frostY);

  // Delicate brushed-brass etched double pinstripes along frosted glass edge
  ctx.fillStyle = isNight
    ? "rgba(218, 174, 98, 0.55)"
    : "rgba(182, 138, 68, 0.62)";
  ctx.fillRect(0, frostY, 512, 2);
  ctx.fillRect(0, frostY + 7, 512, 1.5);

  // 5. Soft recessed vignette around interior window reveal edges
  const topShadow = ctx.createLinearGradient(0, 0, 0, 48);
  topShadow.addColorStop(0, "rgba(26, 18, 12, 0.34)");
  topShadow.addColorStop(1, "rgba(26, 18, 12, 0)");
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, 512, 48);

  return toTexture(canvas);
}

export function createBrushedSteelTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#d8dee3");
  grad.addColorStop(0.5, "#bfc7ce");
  grad.addColorStop(1, "#cfd6dc");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? "#ffffff22" : "#5e67701c";
    ctx.fillRect(0, y, 256, 1);
  }
  return toTexture(canvas);
}

export function createWovenRugTexture() {
  const { canvas, ctx } = makeCanvas(512, 256);
  ctx.fillStyle = "#985038";
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = "#1f473c";
  ctx.lineWidth = 28;
  ctx.strokeRect(14, 14, 484, 228);

  ctx.strokeStyle = "#e3c492";
  ctx.lineWidth = 6;
  ctx.strokeRect(34, 34, 444, 188);

  ctx.strokeStyle = "#e3c49255";
  ctx.lineWidth = 3;
  for (let x = 96; x <= 416; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 82);
    ctx.lineTo(x + 30, 128);
    ctx.lineTo(x, 174);
    ctx.lineTo(x - 30, 128);
    ctx.closePath();
    ctx.stroke();
  }

  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? "#ffffff10" : "#00000012";
    ctx.fillRect(0, y, 512, 2);
  }
  return toTexture(canvas);
}

export function createContactShadowTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, "rgba(24, 15, 9, 0.42)");
  grad.addColorStop(0.55, "rgba(24, 15, 9, 0.16)");
  grad.addColorStop(1, "rgba(24, 15, 9, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = toTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

export const CAFE_PATRONS = [
  {
    id: 112,
    x: -4.28,
    z: -8.27,
    yaw: 0,
    laptop: true,
    tableX: -4.22,
    tableZ: -8.12,
  },
  {
    id: 115,
    x: 4.48,
    z: -5.27,
    yaw: 0,
    laptop: false,
    tableX: 4.42,
    tableZ: -5.12,
  },
] as const;
