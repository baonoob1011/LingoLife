import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

export type CathedralTextureSet = {
  limestoneMap: CanvasTexture;
  limestoneBump: CanvasTexture;
  slateRoofMap: CanvasTexture;
  slateRoofBump: CanvasTexture;
  cobbleMap: CanvasTexture;
  cobbleBump: CanvasTexture;
  plazaStarMap: CanvasTexture;
  oakDoorMap: CanvasTexture;
  clockFaceMap: CanvasTexture;
  roseWindowMap: CanvasTexture;
  lancetWindowMap: CanvasTexture;
  noticeBoardMap: CanvasTexture;
  waterStreamMap: CanvasTexture;
  waterSurfaceMap: CanvasTexture;
  waterSurfaceBump: CanvasTexture;
  dispose: () => void;
};

function configureTiled(
  tex: CanvasTexture,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
): CanvasTexture {
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Carved European Ashlar Limestone blocks (diffuse + bump). */
function buildLimestoneTextures(): {
  map: CanvasTexture;
  bump: CanvasTexture;
} {
  const size = 512;
  const cColor = document.createElement("canvas");
  cColor.width = size;
  cColor.height = size;
  const ctx = cColor.getContext("2d")!;

  const cBump = document.createElement("canvas");
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext("2d")!;

  ctx.fillStyle = "#c8beaa";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#484848";
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;
  const tones = [
    "#ebe3d3",
    "#e5dcc9",
    "#e0d6c2",
    "#ede6d8",
    "#dfd4be",
    "#e8dfd0",
  ];

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? cw * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      const tone = tones[(r * 7 + (c + 2) * 3) % tones.length];
      ctx.fillStyle = tone;
      ctx.fillRect(x + 2.5, y + 2.5, cw - 5, rh - 5);

      // Subtle bevel highlight on top/left and warm shadow on bottom/right
      ctx.fillStyle = "rgba(255,252,245,0.28)";
      ctx.fillRect(x + 2.5, y + 2.5, cw - 5, 4);
      ctx.fillStyle = "rgba(92,78,60,0.14)";
      ctx.fillRect(x + 2.5, y + rh - 6, cw - 5, 4);

      bCtx.fillStyle = "#d8d8d8";
      bCtx.fillRect(x + 3, y + 3, cw - 6, rh - 6);
    }
  }

  // Fine mineral grain speckles
  for (let i = 0; i < 1600; i++) {
    const px = (i * 97) % size;
    const py = (i * 53 + Math.floor(i / 8) * 19) % size;
    ctx.fillStyle =
      i % 2 === 0 ? "rgba(120,104,84,0.08)" : "rgba(255,255,250,0.1)";
    ctx.fillRect(px, py, 2, 2);
  }

  return {
    map: configureTiled(new CanvasTexture(cColor), 3, 3, true),
    bump: configureTiled(new CanvasTexture(cBump), 3, 3, false),
  };
}

/** Scalloped European dark blue-slate cathedral roof shingles (diffuse + bump). */
function buildSlateRoofTextures(): {
  map: CanvasTexture;
  bump: CanvasTexture;
} {
  const size = 512;
  const cColor = document.createElement("canvas");
  cColor.width = size;
  cColor.height = size;
  const ctx = cColor.getContext("2d")!;

  const cBump = document.createElement("canvas");
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext("2d")!;

  ctx.fillStyle = "#222b36";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#303030";
  bCtx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;
  const shades = ["#33404f", "#3b4959", "#2e3947", "#405061", "#354352"];

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? cw * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      ctx.fillStyle = shades[(r * 5 + (c + 3) * 2) % shades.length];
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 2);
      ctx.lineTo(x + cw - 2, y + 2);
      ctx.lineTo(x + cw - 2, y + rh * 0.72);
      ctx.lineTo(x + cw / 2, y + rh - 1);
      ctx.lineTo(x + 2, y + rh * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(18,24,30,0.65)";
      ctx.lineWidth = 2;
      ctx.stroke();

      bCtx.fillStyle = "#cfcfcf";
      bCtx.fillRect(x + 3, y + 3, cw - 6, rh - 5);
    }
  }

  return {
    map: configureTiled(new CanvasTexture(cColor), 4, 4, true),
    bump: configureTiled(new CanvasTexture(cBump), 4, 4, false),
  };
}

/** European Courtyard Cobblestone paving (diffuse + bump). */
function buildCobblestoneTextures(): {
  map: CanvasTexture;
  bump: CanvasTexture;
} {
  const size = 512;
  const cColor = document.createElement("canvas");
  cColor.width = size;
  cColor.height = size;
  const ctx = cColor.getContext("2d")!;

  const cBump = document.createElement("canvas");
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext("2d")!;

  ctx.fillStyle = "#9e9688";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#3c3c3c";
  bCtx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 10;
  const rh = size / rows;
  const cw = size / cols;
  const stones = ["#dad1c1", "#cfc5b4", "#e2dacb", "#c8bfb0", "#d4cbb9"];

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? cw * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      ctx.fillStyle = stones[(r * 11 + (c + 4) * 3) % stones.length];
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, cw - 6, rh - 6, 6);
      ctx.fill();

      bCtx.fillStyle = "#d4d4d4";
      bCtx.beginPath();
      bCtx.roundRect(x + 3, y + 3, cw - 6, rh - 6, 6);
      bCtx.fill();
    }
  }

  return {
    map: configureTiled(new CanvasTexture(cColor), 5, 5, true),
    bump: configureTiled(new CanvasTexture(cBump), 5, 5, false),
  };
}

/** St. Peter's-style Radial Compass Star Mosaic for the Fountain Forecourt Plaza. */
function buildPlazaStarTexture(): CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;

  ctx.fillStyle = "#d8cfc0";
  ctx.fillRect(0, 0, size, size);

  ctx.beginPath();
  ctx.arc(c, c, 244, 0, Math.PI * 2);
  ctx.fillStyle = "#6c7378";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(c, c, 224, 0, Math.PI * 2);
  ctx.fillStyle = "#e6dfd2";
  ctx.fill();

  // 16-ray travertine & slate compass mosaic
  for (let i = 0; i < 16; i++) {
    const a1 = (i / 16) * Math.PI * 2;
    const a2 = ((i + 0.5) / 16) * Math.PI * 2;
    const a3 = ((i + 1) / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.lineTo(c + Math.cos(a1) * 140, c + Math.sin(a1) * 140);
    ctx.lineTo(c + Math.cos(a2) * 218, c + Math.sin(a2) * 218);
    ctx.lineTo(c + Math.cos(a3) * 140, c + Math.sin(a3) * 140);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? "#b89f6b" : "#80878c";
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(c, c, 128, 0, Math.PI * 2);
  ctx.fillStyle = "#e9e2d4";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#b89b56";
  ctx.stroke();

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Carved Dark-Oak Cathedral Double Doors with Gothic Tracery Panels & Brass Strap Hinges. */
function buildOakDoorTexture(): CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#482b1a";
  ctx.fillRect(0, 0, w, h);

  // Vertical wood planks
  for (let i = 0; i < 16; i++) {
    const x = i * (w / 16);
    ctx.fillStyle = i % 2 === 0 ? "#4e2f1d" : "#402516";
    ctx.fillRect(x, 0, w / 16 - 2, h);
  }

  // Carved Gothic recessed panels on both leaves
  ctx.strokeStyle = "#2b170c";
  ctx.lineWidth = 10;
  for (const lx of [28, 272]) {
    ctx.strokeRect(lx, 28, 212, 456);
    ctx.strokeStyle = "#7a5330";
    ctx.lineWidth = 4;
    ctx.strokeRect(lx + 16, 48, 180, 190);
    ctx.strokeRect(lx + 16, 268, 180, 190);
    ctx.strokeStyle = "#2b170c";
    ctx.lineWidth = 10;
  }

  // Ornate wrought-iron & brass strap hinges
  ctx.fillStyle = "#1b1f24";
  for (const hy of [110, 260, 410]) {
    ctx.fillRect(10, hy, 195, 16);
    ctx.fillRect(w - 205, hy, 195, 16);
    ctx.fillStyle = "#d9b452";
    for (const rx of [36, 95, 160, w - 160, w - 95, w - 36]) {
      ctx.beginPath();
      ctx.arc(rx, hy + 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#1b1f24";
  }

  // Center astragal seam
  ctx.fillStyle = "#1c120b";
  ctx.fillRect(w / 2 - 5, 0, 10, h);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Gilded European Cathedral Tower Clock Face with Roman Numerals & Gold Hands. */
function buildClockFaceTexture(): CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;

  ctx.fillStyle = "#121c2e";
  ctx.fillRect(0, 0, size, size);

  ctx.beginPath();
  ctx.arc(c, c, 236, 0, Math.PI * 2);
  ctx.fillStyle = "#152238";
  ctx.fill();
  ctx.lineWidth = 18;
  ctx.strokeStyle = "#e3bf59";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(c, c, 152, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#d4af4c";
  ctx.stroke();

  const romans = [
    "XII",
    "I",
    "II",
    "III",
    "IV",
    "V",
    "VI",
    "VII",
    "VIII",
    "IX",
    "X",
    "XI",
  ];
  ctx.fillStyle = "#f7df8b";
  ctx.font = "bold 40px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const rx = c + Math.cos(a) * 190;
    const ry = c + Math.sin(a) * 190;
    ctx.fillText(romans[i], rx, ry);
  }

  // Ornate gilded clock hands set to 10:10
  ctx.strokeStyle = "#ffe58f";
  ctx.lineCap = "round";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(c, c);
  ctx.lineTo(c - 86, c - 54);
  ctx.stroke();

  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(c, c);
  ctx.lineTo(c + 122, c - 78);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(c, c, 18, 0, Math.PI * 2);
  ctx.fillStyle = "#ffe58f";
  ctx.fill();

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** 16-Petal Jewel-Toned European Gothic Rose Window. */
function buildRoseWindowTexture(): CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;

  ctx.fillStyle = "#161a24";
  ctx.fillRect(0, 0, size, size);

  const outerGrad = ctx.createRadialGradient(c, c, 16, c, c, 238);
  outerGrad.addColorStop(0, "#fff0a6");
  outerGrad.addColorStop(0.24, "#e03b54");
  outerGrad.addColorStop(0.55, "#1f59b8");
  outerGrad.addColorStop(0.82, "#623299");
  outerGrad.addColorStop(1, "#18284a");
  ctx.beginPath();
  ctx.arc(c, c, 238, 0, Math.PI * 2);
  ctx.fillStyle = outerGrad;
  ctx.fill();

  const palette = [
    "#eb3d4f",
    "#2568d4",
    "#f7bd38",
    "#209e74",
    "#8240cc",
    "#e0642b",
  ];
  const petals = 16;

  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    const mx = c + Math.cos(a) * 174;
    const my = c + Math.sin(a) * 174;
    ctx.beginPath();
    ctx.arc(mx, my, 32, 0, Math.PI * 2);
    ctx.fillStyle = palette[i % palette.length];
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#221f1c";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(mx, my, 13, 0, Math.PI * 2);
    ctx.fillStyle = "#ffea99";
    ctx.fill();
  }

  for (let i = 0; i < petals; i++) {
    const a = ((i + 0.5) / petals) * Math.PI * 2;
    const mx = c + Math.cos(a) * 98;
    const my = c + Math.sin(a) * 98;
    ctx.beginPath();
    ctx.arc(mx, my, 21, 0, Math.PI * 2);
    ctx.fillStyle = palette[(i + 2) % palette.length];
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#221f1c";
    ctx.stroke();
  }

  ctx.strokeStyle = "#26221e";
  ctx.lineWidth = 8;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 44, c + Math.sin(a) * 44);
    ctx.lineTo(c + Math.cos(a) * 238, c + Math.sin(a) * 238);
    ctx.stroke();
  }

  for (const [rad, lw] of [
    [238, 16],
    [136, 9],
    [54, 9],
  ] as const) {
    ctx.beginPath();
    ctx.arc(c, c, rad, 0, Math.PI * 2);
    ctx.lineWidth = lw;
    ctx.strokeStyle = "#24201c";
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(c, c, 46, 0, Math.PI * 2);
  ctx.fillStyle = "#ffe074";
  ctx.fill();
  ctx.strokeStyle = "#a17018";
  ctx.lineWidth = 5;
  ctx.stroke();

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Pointed Gothic Stained-Glass Lancet Window. */
function buildLancetWindowTexture(): CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#1c1f29";
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#ffe078");
  grad.addColorStop(0.24, "#d43b54");
  grad.addColorStop(0.55, "#235ec2");
  grad.addColorStop(0.84, "#5d3299");
  grad.addColorStop(1, "#1e3a6e");
  ctx.fillStyle = grad;
  ctx.fillRect(10, 10, w - 20, h - 20);

  const panes = ["#3478e0", "#e0445c", "#f5be3d", "#29a87e", "#7444c4"];
  const cell = 32;
  for (let row = 0; row < h / cell; row++) {
    for (let col = 0; col < w / cell; col++) {
      ctx.fillStyle = panes[(row * 3 + col * 2) % panes.length];
      ctx.globalAlpha = 0.56;
      ctx.fillRect(col * cell + 4, row * cell + 4, cell - 8, cell - 8);
    }
  }
  ctx.globalAlpha = 1;

  ctx.beginPath();
  ctx.arc(w / 2, 104, 46, 0, Math.PI * 2);
  ctx.fillStyle = "#ffe68a";
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#22201d";
  ctx.stroke();

  ctx.strokeStyle = "#24211d";
  ctx.lineWidth = 9;
  for (const x of [w * 0.34, w * 0.66]) {
    ctx.beginPath();
    ctx.moveTo(x, 150);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (const y of [150, 240, 330, 420]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Authentic English Cathedral Welcome & Mass Schedule Notice Board. */
function buildNoticeBoardTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#172329";
  ctx.fillRect(0, 0, 768, 512);
  ctx.strokeStyle = "#ddb758";
  ctx.lineWidth = 12;
  ctx.strokeRect(18, 18, 732, 476);

  ctx.fillStyle = "#f6e09c";
  ctx.textAlign = "center";
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillText("ST. MAPLE CATHEDRAL", 384, 92);

  ctx.fillStyle = "#c9d4da";
  ctx.font = "600 24px Arial, sans-serif";
  ctx.fillText("HISTORIC EUROPEAN GOTHIC SANCTUARY", 384, 136);

  ctx.strokeStyle = "#ddb75888";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(96, 164);
  ctx.lineTo(672, 164);
  ctx.stroke();

  ctx.fillStyle = "#fff7e2";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText("DAILY HOURS  ·  07:00 AM – 09:00 PM", 384, 224);

  ctx.fillStyle = "#dce6eb";
  ctx.font = "27px Arial, sans-serif";
  ctx.fillText("Sunday Morning Service  ·  9:00 AM & 11:00 AM", 384, 282);
  ctx.fillText("Christmas Eve Candlelight Mass  ·  11:00 PM", 384, 332);
  ctx.fillText("Choir Carols & Guided Tours  ·  Welcome All", 384, 382);

  ctx.fillStyle = "#f2cf72";
  ctx.font = "italic 26px Georgia, serif";
  ctx.fillText("“Merry Christmas & Peace to All Who Enter.”", 384, 452);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Translucent aerated flowing water streak texture for UV-scrolled parabolic
 * fountain arcs and waterfall cascades (`offset.x` scrolls along tube length).
 */
function buildWaterStreamTexture(): CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  ctx.clearRect(0, 0, w, h);

  // Translucent aqua-crystal core sheet
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, "rgba(190, 240, 255, 0.34)");
  baseGrad.addColorStop(0.5, "rgba(225, 250, 255, 0.56)");
  baseGrad.addColorStop(1, "rgba(180, 235, 255, 0.34)");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Flowing high-velocity aerated white foam streaks wrapping seamlessly in X
  for (let i = 0; i < 64; i++) {
    const sx = (i * 73) % w;
    const sy = ((i * 41 + 17) % (h - 20)) + 10;
    const len = 64 + ((i * 29) % 120);
    const thick = 3 + (i % 6);
    const alpha = 0.25 + ((i * 19) % 55) / 100;

    for (const shift of [0, -w, w]) {
      const grad = ctx.createLinearGradient(
        sx + shift,
        sy,
        sx + shift + len,
        sy,
      );
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.28, `rgba(240,252,255,${alpha})`);
      grad.addColorStop(
        0.7,
        `rgba(255,255,255,${Math.min(0.92, alpha + 0.22)})`,
      );
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(sx + shift, sy - thick / 2, len, thick);
    }
  }

  // Sparkling micro-droplet bubbles suspended inside the rushing stream
  for (let i = 0; i < 140; i++) {
    const bx = (i * 109 + 13) % w;
    const by = (i * 67 + 29) % h;
    const br = 1.5 + (i % 4) * 1.1;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle =
      i % 3 === 0 ? "rgba(255,255,255,0.78)" : "rgba(195,245,255,0.52)";
    ctx.fill();
  }

  const tex = new CanvasTexture(canvas);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(2.2, 1.0);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Rippling fountain pool water surface (diffuse turquoise caustics + concentric
 * wave bump map) so basins shimmer and refract light like real circulating water.
 */
function buildWaterSurfaceTextures(): {
  map: CanvasTexture;
  bump: CanvasTexture;
} {
  const size = 512;
  const cColor = document.createElement("canvas");
  cColor.width = size;
  cColor.height = size;
  const ctx = cColor.getContext("2d")!;

  const cBump = document.createElement("canvas");
  cBump.width = size;
  cBump.height = size;
  const bCtx = cBump.getContext("2d")!;

  const c = size / 2;

  // Radial turquoise pool gradient (deeper aqua near center, crystal cyan at edges)
  const poolGrad = ctx.createRadialGradient(c, c, 24, c, c, c);
  poolGrad.addColorStop(0, "#1d7a9c");
  poolGrad.addColorStop(0.55, "#2f9ec0");
  poolGrad.addColorStop(0.86, "#5bc4de");
  poolGrad.addColorStop(1, "#8ee0f2");
  ctx.fillStyle = poolGrad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Concentric fountain ripple wave rings around the basin
  for (let r = 22; r < c - 6; r += 16) {
    const waveAlpha = 0.14 + (Math.sin(r * 0.25) * 0.5 + 0.5) * 0.18;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(225, 252, 255, ${waveAlpha})`;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    bCtx.beginPath();
    bCtx.arc(c, c, r, 0, Math.PI * 2);
    bCtx.strokeStyle = "rgba(240, 240, 240, 0.55)";
    bCtx.lineWidth = 4.5;
    bCtx.stroke();

    bCtx.beginPath();
    bCtx.arc(c, c, r + 5, 0, Math.PI * 2);
    bCtx.strokeStyle = "rgba(45, 45, 45, 0.45)";
    bCtx.lineWidth = 4.0;
    bCtx.stroke();
  }

  // Sunlit caustic web & splash-zone froth rings (inner rim splash + waterfall landing ring)
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const rad = 70 + ((i * 37) % 155);
    const x = c + Math.cos(a) * rad;
    const y = c + Math.sin(a) * rad;
    const rx = 16 + (i % 4) * 7;
    const ry = 9 + (i % 3) * 4;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(235, 253, 255, 0.26)";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }

  // Aerated white foam shimmer band at the waterfall splash landing radius
  for (const splashR of [106, 198]) {
    const foamGrad = ctx.createRadialGradient(
      c,
      c,
      splashR - 14,
      c,
      c,
      splashR + 14,
    );
    foamGrad.addColorStop(0, "rgba(255,255,255,0)");
    foamGrad.addColorStop(0.5, "rgba(235,252,255,0.34)");
    foamGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.beginPath();
    ctx.arc(c, c, splashR + 14, 0, Math.PI * 2);
    ctx.fillStyle = foamGrad;
    ctx.fill();
  }

  return {
    map: configureTiled(new CanvasTexture(cColor), 1, 1, true),
    bump: configureTiled(new CanvasTexture(cBump), 1, 1, false),
  };
}

export function createCathedralTextureSet(): CathedralTextureSet {
  const stone = buildLimestoneTextures();
  const slate = buildSlateRoofTextures();
  const cobble = buildCobblestoneTextures();
  const plazaStarMap = buildPlazaStarTexture();
  const oakDoorMap = buildOakDoorTexture();
  const clockFaceMap = buildClockFaceTexture();
  const roseWindowMap = buildRoseWindowTexture();
  const lancetWindowMap = buildLancetWindowTexture();
  const noticeBoardMap = buildNoticeBoardTexture();
  const waterStreamMap = buildWaterStreamTexture();
  const waterSurface = buildWaterSurfaceTextures();

  const all = [
    stone.map,
    stone.bump,
    slate.map,
    slate.bump,
    cobble.map,
    cobble.bump,
    plazaStarMap,
    oakDoorMap,
    clockFaceMap,
    roseWindowMap,
    lancetWindowMap,
    noticeBoardMap,
    waterStreamMap,
    waterSurface.map,
    waterSurface.bump,
  ];

  return {
    limestoneMap: stone.map,
    limestoneBump: stone.bump,
    slateRoofMap: slate.map,
    slateRoofBump: slate.bump,
    cobbleMap: cobble.map,
    cobbleBump: cobble.bump,
    plazaStarMap,
    oakDoorMap,
    clockFaceMap,
    roseWindowMap,
    lancetWindowMap,
    noticeBoardMap,
    waterStreamMap,
    waterSurfaceMap: waterSurface.map,
    waterSurfaceBump: waterSurface.bump,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}

function yieldNextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

/**
 * Time-sliced variant of {@link createCathedralTextureSet} that spreads the 15
 * procedural 2D CanvasTexture builds across animation frames so walking toward
 * St. Maple Cathedral never stalls the main thread for 250-500ms in one frame.
 */
export async function createCathedralTextureSetAsync(
  isCancelled?: () => boolean,
): Promise<CathedralTextureSet | null> {
  const created: CanvasTexture[] = [];
  const track = <T extends CanvasTexture>(tex: T): T => {
    created.push(tex);
    return tex;
  };
  const abortIfCancelled = (): boolean => {
    if (isCancelled?.()) {
      created.forEach((t) => t.dispose());
      return true;
    }
    return false;
  };

  const stone = buildLimestoneTextures();
  track(stone.map);
  track(stone.bump);
  await yieldNextFrame();
  if (abortIfCancelled()) return null;

  const slate = buildSlateRoofTextures();
  track(slate.map);
  track(slate.bump);
  await yieldNextFrame();
  if (abortIfCancelled()) return null;

  const cobble = buildCobblestoneTextures();
  track(cobble.map);
  track(cobble.bump);
  await yieldNextFrame();
  if (abortIfCancelled()) return null;

  const plazaStarMap = track(buildPlazaStarTexture());
  const oakDoorMap = track(buildOakDoorTexture());
  await yieldNextFrame();
  if (abortIfCancelled()) return null;

  const clockFaceMap = track(buildClockFaceTexture());
  const roseWindowMap = track(buildRoseWindowTexture());
  await yieldNextFrame();
  if (abortIfCancelled()) return null;

  const lancetWindowMap = track(buildLancetWindowTexture());
  const noticeBoardMap = track(buildNoticeBoardTexture());
  await yieldNextFrame();
  if (abortIfCancelled()) return null;

  const waterStreamMap = track(buildWaterStreamTexture());
  const waterSurface = buildWaterSurfaceTextures();
  track(waterSurface.map);
  track(waterSurface.bump);
  if (abortIfCancelled()) return null;

  return {
    limestoneMap: stone.map,
    limestoneBump: stone.bump,
    slateRoofMap: slate.map,
    slateRoofBump: slate.bump,
    cobbleMap: cobble.map,
    cobbleBump: cobble.bump,
    plazaStarMap,
    oakDoorMap,
    clockFaceMap,
    roseWindowMap,
    lancetWindowMap,
    noticeBoardMap,
    waterStreamMap,
    waterSurfaceMap: waterSurface.map,
    waterSurfaceBump: waterSurface.bump,
    dispose: () => created.forEach((t) => t.dispose()),
  };
}
