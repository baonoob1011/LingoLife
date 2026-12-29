import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

export type ParkTextureSet = {
  grassMap: CanvasTexture;
  grassBump: CanvasTexture;
  gravelMap: CanvasTexture;
  gravelBump: CanvasTexture;
  barkMap: CanvasTexture;
  barkBump: CanvasTexture;
  oakLeafMap: CanvasTexture;
  blossomLeafMap: CanvasTexture;
  willowFrondMap: CanvasTexture;
  cypressFoliageMap: CanvasTexture;
  flowerTuftMap: CanvasTexture;
  treeShadowMap: CanvasTexture;
  orangerieSignMap: CanvasTexture;
  dispose: () => void;
};

function makeSeededRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function configureTiled(
  tex: CanvasTexture,
  rx: number,
  ry: number,
  isColor: boolean,
): CanvasTexture {
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 8;
  if (isColor) tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Natural dappled European manicured park turf (diffuse + micro-blade bump). */
function buildParkGrassTextures(): { map: CanvasTexture; bump: CanvasTexture } {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  const b = document.createElement("canvas");
  b.width = size;
  b.height = size;
  const bCtx = b.getContext("2d")!;

  ctx.fillStyle = "#487c39";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#7a7a7a";
  bCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(10421);

  // Subtle organic sunlit moss & clover mottling patches
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 54;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const warm = i % 2 === 0;
    grad.addColorStop(
      0,
      warm ? "rgba(104, 152, 66, 0.24)" : "rgba(44, 88, 38, 0.26)",
    );
    grad.addColorStop(1, "rgba(72, 124, 57, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Thousands of fine directional grass blades for true organic turf feel
  const shades = [
    "#3a6b2f",
    "#4c843c",
    "#5b9445",
    "#68a14c",
    "#3f7333",
    "#73aa52",
  ];
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 5 + rand() * 11;
    const ang = -Math.PI / 2 + (rand() - 0.5) * 0.9;
    ctx.strokeStyle = shades[i % shades.length];
    ctx.lineWidth = 1 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();

    const lum = Math.floor(110 + rand() * 115);
    bCtx.strokeStyle = `rgb(${lum},${lum},${lum})`;
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bCtx.stroke();
  }

  // Tiny scattered white park clover daisies
  for (let i = 0; i < 36; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = "rgba(248, 250, 232, 0.72)";
    ctx.beginPath();
    ctx.arc(x, y, 1.8 + rand() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureTiled(new CanvasTexture(c), 9, 9, true),
    bump: configureTiled(new CanvasTexture(b), 9, 9, false),
  };
}

/** Parisian / Jardin du Luxembourg crushed cream-limestone gravel promenade. */
function buildParisianGravelTextures(): {
  map: CanvasTexture;
  bump: CanvasTexture;
} {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  const b = document.createElement("canvas");
  b.width = size;
  b.height = size;
  const bCtx = b.getContext("2d")!;

  ctx.fillStyle = "#dfd4be";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(20833);
  const pebbles = [
    "#efe7d6",
    "#d2c5ac",
    "#e5dcc8",
    "#c2b499",
    "#f5efe0",
    "#b8aa8f",
  ];
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 1.2 + rand() * 2.8;
    const ry = 1.0 + rand() * 2.2;
    ctx.fillStyle = pebbles[i % pebbles.length];
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    const lum = Math.floor(85 + rand() * 140);
    bCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
    bCtx.fillRect(x, y, rx, ry);
  }

  return {
    map: configureTiled(new CanvasTexture(c), 7, 7, true),
    bump: configureTiled(new CanvasTexture(b), 7, 7, false),
  };
}

/** Deeply furrowed organic European oak & willow tree bark (diffuse + relief bump). */
function buildTreeBarkTextures(): { map: CanvasTexture; bump: CanvasTexture } {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  const b = document.createElement("canvas");
  b.width = size;
  b.height = size;
  const bCtx = b.getContext("2d")!;

  ctx.fillStyle = "#4d3828";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#555555";
  bCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(31777);
  const tones = [
    "#3a281b",
    "#59412e",
    "#664c37",
    "#463223",
    "#2e1f14",
    "#55422f",
  ];
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const w = 4 + rand() * 16;
    ctx.fillStyle = tones[i % tones.length];
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= size; y += 32) {
      ctx.lineTo(x + Math.sin(y * 0.025 + i) * 6, y);
    }
    for (let y = size; y >= 0; y -= 32) {
      ctx.lineTo(x + w + Math.sin(y * 0.025 + i + 1) * 5, y);
    }
    ctx.closePath();
    ctx.fill();

    const lum = i % 3 === 0 ? 36 : 190;
    bCtx.fillStyle = `rgba(${lum},${lum},${lum},0.65)`;
    bCtx.fillRect(x, 0, w * 0.65, size);
  }
  ctx.globalAlpha = 1;

  // Subtle green park-moss flecks on shaded crevices
  for (let i = 0; i < 38; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = "rgba(72, 102, 52, 0.28)";
    ctx.beginPath();
    ctx.ellipse(x, y, 8 + rand() * 14, 18 + rand() * 28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureTiled(new CanvasTexture(c), 2, 3, true),
    bump: configureTiled(new CanvasTexture(b), 2, 3, false),
  };
}

/** Alpha-cutout 512×512 lush European Oak / Linden leaf cluster sprig with depth & vein shading. */
function buildOakLeafClusterTexture(): CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  const rand = makeSeededRand(40219);
  const cx = size / 2;
  const cy = size / 2;

  // Fine branching interior woody twigs
  ctx.strokeStyle = "#422d1c";
  ctx.lineCap = "round";
  ctx.lineWidth = 6.5;
  for (let t = 0; t < 6; t++) {
    const a = (t / 6) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(
      cx + Math.cos(a + 0.2) * 76,
      cy + Math.sin(a + 0.2) * 76,
      cx + Math.cos(a) * 142,
      cy + Math.sin(a) * 142,
    );
    ctx.stroke();
  }

  // 58 layered botanical leaves from dark core ambient-occlusion to sunlit outer tips
  const baseGreens = [
    ["#1c411d", "#2c5d28"],
    ["#255324", "#3c7532"],
    ["#2f662b", "#4f8c3d"],
    ["#3b7832", "#62a148"],
    ["#4b8b3c", "#79b856"],
    ["#5d9d46", "#8ec865"],
  ];
  for (let i = 0; i < 58; i++) {
    const ring = i / 58;
    const ang = i * 2.39996 + (rand() - 0.5) * 0.26;
    const dist = 20 + Math.sqrt(ring) * 176;
    const lx = cx + Math.cos(ang) * dist;
    const ly = cy + Math.sin(ang) * dist;
    const rx = 34 + rand() * 24;
    const ry = 20 + rand() * 14;
    const rot = ang + (rand() - 0.5) * 0.82;
    const pair =
      baseGreens[
        Math.min(baseGreens.length - 1, Math.floor(ring * baseGreens.length))
      ];

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);

    // Subtle soft drop shadow on lower leaves for rich botanical depth
    ctx.shadowColor = "rgba(12, 28, 12, 0.35)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;

    const grad = ctx.createLinearGradient(-rx, 0, rx, 0);
    grad.addColorStop(0, pair[0]);
    grad.addColorStop(0.6, pair[1]);
    grad.addColorStop(1, pair[1]);
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    ctx.bezierCurveTo(-rx * 0.45, -ry * 1.28, rx * 0.35, -ry * 1.12, rx, 0);
    ctx.bezierCurveTo(rx * 0.35, ry * 1.12, -rx * 0.45, ry * 1.28, -rx, 0);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = "transparent";
    // Crisp central midrib & delicate angled lateral leaf veins
    ctx.strokeStyle = "rgba(196, 234, 146, 0.38)";
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.82, 0);
    ctx.lineTo(rx * 0.78, 0);
    ctx.stroke();

    ctx.lineWidth = 1.1;
    for (let v = -2; v <= 2; v++) {
      const vx = v * rx * 0.24;
      ctx.beginPath();
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + rx * 0.18, -ry * 0.52);
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + rx * 0.18, ry * 0.52);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * High-resolution 512×512 painterly botanical Sakura / Cherry Blossom spray:
 * - Forked reddish-brown Prunus twigs & young bronze-green serrated leaves
 * - Unopened crimson-rose cherry buds in tiny green-red calyxes
 * - Layered 5-petal heart-notched (emarginate) translucent sakura blossoms with
 *   radial rose-to-pearl gradients, delicate petal veins & 14 fine radial stamens
 *   tipped with golden pollen anthers (NO flat clipart circles!).
 */
function buildBlossomClusterTexture(): CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  const rand = makeSeededRand(55109);
  const cx = size / 2;
  const cy = size / 2;

  // 1. Delicate forked reddish-brown cherry twigs with subtle bark highlight
  ctx.lineCap = "round";
  for (let t = 0; t < 7; t++) {
    const a = (t / 7) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const len = 128 + rand() * 58;
    const mx = cx + Math.cos(a + 0.16) * (len * 0.55);
    const my = cy + Math.sin(a + 0.16) * (len * 0.55);
    const ex = cx + Math.cos(a) * len;
    const ey = cy + Math.sin(a) * len;

    ctx.strokeStyle = "#4a2c26";
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();

    // Forked side twiglet
    const fa = a + (t % 2 === 0 ? 0.45 : -0.45);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + Math.cos(fa) * 62, my + Math.sin(fa) * 62);
    ctx.stroke();
  }

  // 2. Young spring serrated sakura leaves (warm bronze-tipped emerald)
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996 + 0.4;
    const d = 56 + rand() * 145;
    const lx = cx + Math.cos(a) * d;
    const ly = cy + Math.sin(a) * d;
    const lr = 24 + rand() * 14;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a + (rand() - 0.5) * 0.6);
    const lg = ctx.createLinearGradient(-lr, 0, lr, 0);
    lg.addColorStop(0, "#355e2c");
    lg.addColorStop(0.7, "#528a3e");
    lg.addColorStop(1, "#7b8c42");
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(-lr, 0);
    ctx.quadraticCurveTo(-lr * 0.1, -lr * 0.48, lr, 0);
    ctx.quadraticCurveTo(-lr * 0.1, lr * 0.48, -lr, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(180, 214, 130, 0.42)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-lr * 0.8, 0);
    ctx.lineTo(lr * 0.78, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Helper: Draw a painterly heart-notched 5-petal sakura blossom with veins & hair-thin stamens
  const drawSakuraBlossom = (
    bx: number,
    by: number,
    r: number,
    rot: number,
    layer: number, // 0 = deep shaded back, 1 = mid blush, 2 = luminous sunlit front
  ) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rot);

    // Subtle soft ambient occlusion under each blossom for 3D cluster depth
    ctx.shadowColor =
      layer === 0 ? "rgba(78, 28, 46, 0.38)" : "rgba(118, 48, 72, 0.28)";
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 3;

    const throatCol =
      layer === 0 ? "#c85b82" : layer === 1 ? "#dc6d94" : "#e3779e";
    const midCol =
      layer === 0 ? "#e8a0ba" : layer === 1 ? "#f9c6d8" : "#fde1eb";
    const tipCol =
      layer === 0 ? "#f5d3e0" : layer === 1 ? "#fff2f6" : "#ffffff";

    // 5 individually shaded, notched (emarginate) sakura petals
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      ctx.save();
      ctx.rotate(pa);

      const pGrad = ctx.createRadialGradient(
        r * 0.08,
        0,
        r * 0.05,
        r * 0.48,
        0,
        r * 0.96,
      );
      pGrad.addColorStop(0, throatCol);
      pGrad.addColorStop(0.32, midCol);
      pGrad.addColorStop(0.84, tipCol);
      pGrad.addColorStop(1, "rgba(255, 248, 251, 0.95)");
      ctx.fillStyle = pGrad;

      // Authentic heart-notched sakura petal silhouette (narrow base -> plump lobes -> V-notch tip)
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(
        r * 0.25,
        -r * 0.42,
        r * 0.82,
        -r * 0.56,
        r * 1.02,
        -r * 0.16,
      );
      // Iconic tiny apical sakura V-notch!
      ctx.lineTo(r * 0.88, 0);
      ctx.lineTo(r * 1.02, r * 0.16);
      ctx.bezierCurveTo(r * 0.82, r * 0.56, r * 0.25, r * 0.42, 0, 0);
      ctx.closePath();
      ctx.fill();

      // Delicate rose petal veins radiating softly from the nectar throat
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = "rgba(208, 92, 134, 0.22)";
      ctx.lineWidth = 1.1;
      for (const vy of [-0.15, 0, 0.15]) {
        ctx.beginPath();
        ctx.moveTo(r * 0.12, 0);
        ctx.quadraticCurveTo(r * 0.46, r * vy * 0.9, r * 0.78, r * vy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Botanical crimson-olive center cup + 14 delicate hair-thin stamens & golden pollen anthers
    ctx.shadowColor = "transparent";
    const centerGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.22);
    centerGrad.addColorStop(0, "#7d2c42");
    centerGrad.addColorStop(0.55, "#b94a6c");
    centerGrad.addColorStop(1, "rgba(220, 108, 146, 0)");
    ctx.fillStyle = centerGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();

    const stamenCount = 14;
    for (let s = 0; s < stamenCount; s++) {
      const sa = (s / stamenCount) * Math.PI * 2 + (s % 2) * 0.14;
      const sl = r * (0.24 + (s % 3) * 0.065);
      const sx = Math.cos(sa) * sl;
      const sy = Math.sin(sa) * sl;

      ctx.strokeStyle = "rgba(255, 240, 244, 0.88)";
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      ctx.fillStyle = s % 2 === 0 ? "#f4c34f" : "#e5a33c";
      ctx.beginPath();
      ctx.ellipse(sx, sy, r * 0.052, r * 0.036, sa, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  // Helper: Draw plump closed crimson-pink cherry bud seated inside tiny calyx cup
  const drawCherryBud = (bx: number, by: number, r: number, rot: number) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rot);
    // Tiny pedicel stalk
    ctx.strokeStyle = "#6c4838";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-r * 1.4, 0);
    ctx.lineTo(-r * 0.35, 0);
    ctx.stroke();

    // Rosy teardrop bud
    const bg = ctx.createLinearGradient(-r * 0.4, 0, r * 1.1, 0);
    bg.addColorStop(0, "#c84673");
    bg.addColorStop(0.55, "#ee8aaa");
    bg.addColorStop(1, "#fde0ea");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.35);
    ctx.quadraticCurveTo(r * 0.65, -r * 0.65, r * 1.08, 0);
    ctx.quadraticCurveTo(r * 0.65, r * 0.65, -r * 0.3, r * 0.35);
    ctx.closePath();
    ctx.fill();

    // Crimson-green calyx sepals hugging base of bud
    ctx.fillStyle = "#5c3d35";
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, 0, r * 0.34, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // 3. Paint 44 layered sakura blossoms from back shadowed depth -> sunlit outer front!
  for (let i = 0; i < 44; i++) {
    const ring = i / 44;
    const ang = i * 2.39996 + (rand() - 0.5) * 0.18;
    const dist = 16 + Math.sqrt(ring) * 172;
    const bx = cx + Math.cos(ang) * dist;
    const by = cy + Math.sin(ang) * dist;
    const flowerR = 23 + rand() * 15;
    const layer = i < 14 ? 0 : i < 30 ? 1 : 2;
    drawSakuraBlossom(bx, by, flowerR, rand() * Math.PI * 2, layer);
  }

  // 4. Add 16 unopened crimson-pink cherry buds peeking around outer sprig tips
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + rand() * 0.35;
    const dist = 148 + rand() * 58;
    drawCherryBud(
      cx + Math.cos(ang) * dist,
      cy + Math.sin(ang) * dist,
      10 + rand() * 5,
      ang,
    );
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Alpha-cutout cascading Weeping Willow hanging leaf curtain (256x512). */
function buildWillowFrondTexture(): CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);

  const rand = makeSeededRand(66341);
  const greens = ["#467836", "#588f41", "#6da64c", "#7eb557", "#3a692d"];

  // 14 graceful hanging willow vines drooping from top to wispy tips at bottom
  for (let s = 0; s < 14; s++) {
    const x0 = 26 + (s / 13) * (w - 52) + (rand() - 0.5) * 14;
    const len = h * (0.58 + rand() * 0.38);
    const sway = (rand() - 0.5) * 28;

    ctx.strokeStyle = "#4d6b34";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.quadraticCurveTo(x0 + sway * 0.6, len * 0.5, x0 + sway, len);
    ctx.stroke();

    const leaves = Math.floor(len / 14);
    for (let k = 0; k < leaves; k++) {
      const t = k / leaves;
      const lx = x0 + sway * t * t;
      const ly = t * len;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(lx + side * 4, ly);
        ctx.rotate(side * (0.45 + rand() * 0.25));
        ctx.fillStyle = greens[(s + k) % greens.length];
        ctx.beginPath();
        ctx.ellipse(side * 10, 6, 13, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Alpha-cutout organic Tuscan Italian Cypress foliage spray. */
function buildCypressFoliageTexture(): CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  const rand = makeSeededRand(77213);
  const cx = size / 2;
  const cy = size / 2;
  const tones = ["#1c4223", "#24522b", "#2d6132", "#37703b", "#18381d"];

  for (let i = 0; i < 62; i++) {
    const ring = i / 62;
    const a = i * 2.39996;
    const r = 10 + Math.sqrt(ring) * 86;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2 + (rand() - 0.5) * 1.1);
    ctx.fillStyle = tones[i % tones.length];
    ctx.beginPath();
    ctx.ellipse(0, 0, 20 + rand() * 10, 6 + rand() * 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * High-resolution 512×512 painterly garden flower tuft (lush arched shaded
 * foliage + concentric multi-layered cupped rose/peony blooms in shaded
 * alabaster-white so per-instance color tints richly without cartoon flatness!).
 */
function buildFlowerTuftTexture(): CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  const rand = makeSeededRand(88912);

  // 1. Lush arching botanical stems & shaded garden leaves rising from soil base
  ctx.lineCap = "round";
  for (let i = 0; i < 24; i++) {
    const spread = (i / 23 - 0.5) * 350;
    const topY = 108 + rand() * 175;
    const ctrlX = 256 + spread * 0.62;
    const endX = 256 + spread;
    ctx.strokeStyle = i % 2 === 0 ? "#245925" : "#3a7833";
    ctx.lineWidth = 7 + rand() * 4.5;
    ctx.beginPath();
    ctx.moveTo(256 + spread * 0.22, 502);
    ctx.quadraticCurveTo(ctrlX, 330, endX, topY);
    ctx.stroke();

    // Add paired broad garden leaves along lower/mid stems
    const ly = 260 + rand() * 170;
    const lx = 256 + spread * 0.55;
    const lAng =
      Math.atan2(topY - 502, spread * 0.78) + (i % 2 === 0 ? 0.45 : -0.45);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(lAng);
    const leafGrad = ctx.createLinearGradient(-38, 0, 38, 0);
    leafGrad.addColorStop(0, "#1f4e22");
    leafGrad.addColorStop(0.65, "#3d7d36");
    leafGrad.addColorStop(1, "#5c9d49");
    ctx.fillStyle = leafGrad;
    ctx.beginPath();
    ctx.moveTo(-36, 0);
    ctx.quadraticCurveTo(0, -24, 38, 0);
    ctx.quadraticCurveTo(0, 24, -36, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 2. 14 Multi-layered cupped spiral garden rose/peony blooms with realistic inner cup depth
  for (let i = 0; i < 14; i++) {
    const bx = 76 + (i / 13) * 360 + (rand() - 0.5) * 34;
    const by = 82 + rand() * 165;
    const r = 30 + rand() * 18;

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rand() * Math.PI * 2);

    // Outer open petal ring (bright sunlit outer edges, softly shaded cup base)
    for (let ring = 0; ring < 3; ring++) {
      const petals = ring === 0 ? 6 : ring === 1 ? 5 : 4;
      const ringR = r * (ring === 0 ? 1.0 : ring === 1 ? 0.68 : 0.38);
      const rotOff = ring * 0.55;
      for (let p = 0; p < petals; p++) {
        const pa = (p / petals) * Math.PI * 2 + rotOff;
        ctx.save();
        ctx.rotate(pa);
        ctx.shadowColor = "rgba(42, 34, 46, 0.26)";
        ctx.shadowBlur = 5;
        ctx.shadowOffsetY = 2;

        const pg = ctx.createRadialGradient(
          ringR * 0.12,
          0,
          ringR * 0.05,
          ringR * 0.45,
          0,
          ringR * 0.95,
        );
        if (ring === 0) {
          pg.addColorStop(0, "#bcb2b8");
          pg.addColorStop(0.55, "#f0eaee");
          pg.addColorStop(1, "#ffffff");
        } else if (ring === 1) {
          pg.addColorStop(0, "#a69aa2");
          pg.addColorStop(0.6, "#e6dfe4");
          pg.addColorStop(1, "#fbf8fa");
        } else {
          pg.addColorStop(0, "#8d8089");
          pg.addColorStop(0.7, "#d8cfd5");
          pg.addColorStop(1, "#f4eef2");
        }
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(
          ringR * 0.25,
          -ringR * 0.68,
          ringR * 0.98,
          -ringR * 0.62,
          ringR * 0.96,
          0,
        );
        ctx.bezierCurveTo(
          ringR * 0.98,
          ringR * 0.62,
          ringR * 0.25,
          ringR * 0.68,
          0,
          0,
        );
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Subtle warm golden stamen heart peeking from deep inside the bloom cup
    ctx.fillStyle = "#ebd07a";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Soft organic radial ground-contact shadow & dark mulch ring anchoring trees naturally into turf. */
function buildTreeGroundShadowTexture(): CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const mid = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Soft wide dappled canopy ambient-occlusion shadow fading seamlessly into grass
  const aoGrad = ctx.createRadialGradient(mid, mid, 8, mid, mid, mid - 4);
  aoGrad.addColorStop(0, "rgba(24, 22, 16, 0.52)");
  aoGrad.addColorStop(0.28, "rgba(32, 30, 20, 0.34)");
  aoGrad.addColorStop(0.62, "rgba(20, 38, 18, 0.16)");
  aoGrad.addColorStop(1, "rgba(20, 38, 18, 0)");
  ctx.fillStyle = aoGrad;
  ctx.beginPath();
  ctx.arc(mid, mid, mid - 4, 0, Math.PI * 2);
  ctx.fill();

  // Warm dark-bark soil/mulch bed right around the flared root base
  const mulchGrad = ctx.createRadialGradient(mid, mid, 4, mid, mid, 36);
  mulchGrad.addColorStop(0, "rgba(62, 44, 28, 0.78)");
  mulchGrad.addColorStop(0.75, "rgba(56, 40, 26, 0.45)");
  mulchGrad.addColorStop(1, "rgba(56, 40, 26, 0)");
  ctx.fillStyle = mulchGrad;
  ctx.beginPath();
  ctx.arc(mid, mid, 36, 0, Math.PI * 2);
  ctx.fill();

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Classical engraved marble & gilded sign plaque for the Crystal Orangerie Conservatory. */
function buildOrangerieSignTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 176;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#143228";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#e3c062";
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
  ctx.strokeStyle = "#e3c06277";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  ctx.fillStyle = "#fae4a5";
  ctx.textAlign = "center";
  ctx.font = "bold 48px Georgia, serif";
  ctx.fillText("ORANGERIE ROYALE", canvas.width / 2, 94, 700);

  ctx.fillStyle = "#cfe3d7";
  ctx.font = "600 22px Arial, sans-serif";
  ctx.fillText(
    "BOTANICAL GLASS CONSERVATORY  ·  EST. 1888",
    canvas.width / 2,
    138,
    700,
  );

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createParkTextureSet(): ParkTextureSet {
  const grass = buildParkGrassTextures();
  const gravel = buildParisianGravelTextures();
  const bark = buildTreeBarkTextures();
  const oakLeafMap = buildOakLeafClusterTexture();
  const blossomLeafMap = buildBlossomClusterTexture();
  const willowFrondMap = buildWillowFrondTexture();
  const cypressFoliageMap = buildCypressFoliageTexture();
  const flowerTuftMap = buildFlowerTuftTexture();
  const treeShadowMap = buildTreeGroundShadowTexture();
  const orangerieSignMap = buildOrangerieSignTexture();

  const all = [
    grass.map,
    grass.bump,
    gravel.map,
    gravel.bump,
    bark.map,
    bark.bump,
    oakLeafMap,
    blossomLeafMap,
    willowFrondMap,
    cypressFoliageMap,
    flowerTuftMap,
    treeShadowMap,
    orangerieSignMap,
  ];

  return {
    grassMap: grass.map,
    grassBump: grass.bump,
    gravelMap: gravel.map,
    gravelBump: gravel.bump,
    barkMap: bark.map,
    barkBump: bark.bump,
    oakLeafMap,
    blossomLeafMap,
    willowFrondMap,
    cypressFoliageMap,
    flowerTuftMap,
    treeShadowMap,
    orangerieSignMap,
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
 * Time-sliced variant of {@link createParkTextureSet} that spreads the 13
 * procedural 2D CanvasTexture builds across animation frames to prevent
 * main-thread hitches when approaching Jardin Royal Park.
 */
export async function createParkTextureSetAsync(
  isCancelled?: () => boolean,
): Promise<ParkTextureSet | null> {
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

  const grass = buildParkGrassTextures();
  track(grass.map);
  track(grass.bump);
  await yieldNextFrame();
  if (abortIfCancelled()) return null;

  const gravel = buildParisianGravelTextures();
  track(gravel.map);
  track(gravel.bump);
  await yieldNextFrame();
  if (abortIfCancelled()) return null;

  const bark = buildTreeBarkTextures();
  track(bark.map);
  track(bark.bump);
  await yieldNextFrame();
  if (abortIfCancelled()) return null;

  const oakLeafMap = track(buildOakLeafClusterTexture());
  const blossomLeafMap = track(buildBlossomClusterTexture());
  await yieldNextFrame();
  if (abortIfCancelled()) return null;

  const willowFrondMap = track(buildWillowFrondTexture());
  const cypressFoliageMap = track(buildCypressFoliageTexture());
  await yieldNextFrame();
  if (abortIfCancelled()) return null;

  const flowerTuftMap = track(buildFlowerTuftTexture());
  const treeShadowMap = track(buildTreeGroundShadowTexture());
  const orangerieSignMap = track(buildOrangerieSignTexture());
  if (abortIfCancelled()) return null;

  return {
    grassMap: grass.map,
    grassBump: grass.bump,
    gravelMap: gravel.map,
    gravelBump: gravel.bump,
    barkMap: bark.map,
    barkBump: bark.bump,
    oakLeafMap,
    blossomLeafMap,
    willowFrondMap,
    cypressFoliageMap,
    flowerTuftMap,
    treeShadowMap,
    orangerieSignMap,
    dispose: () => created.forEach((t) => t.dispose()),
  };
}
