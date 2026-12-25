import { memo, useEffect, useMemo } from "react";
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Shape,
  TorusGeometry,
  Vector2,
  type Material,
} from "three";
import type { CathedralTextureSet } from "./cathedralTextures";
import { LaVictoireStatue } from "./LaVictoireStatue";

/* ============================================================================
   CARRARA MARBLE, VERDIGRIS STONE RUNOFF, NEOCLASSICAL FRIEZE & RELIEF PLAQUE
   ============================================================================ */

function createCarraraMarbleTexture(): CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, "#faf6ee");
  base.addColorStop(0.5, "#efe8da");
  base.addColorStop(1, "#f6f1e6");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  let s = 44719;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 30; i++) {
    ctx.strokeStyle =
      i % 3 === 0 ? "rgba(156, 148, 136, 0.24)" : "rgba(186, 178, 164, 0.16)";
    ctx.lineWidth = 1.0 + rand() * 3.0;
    ctx.beginPath();
    let x = rand() * size;
    let y = rand() * size;
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      const nx = x + (rand() - 0.3) * 140;
      const ny = y + (rand() - 0.3) * 140;
      ctx.quadraticCurveTo(
        (x + nx) * 0.5 + (rand() - 0.5) * 38,
        (y + ny) * 0.5 + (rand() - 0.5) * 38,
        nx,
        ny,
      );
      x = nx;
      y = ny;
    }
    ctx.stroke();
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Ivory limestone / marble collar drum stained softly with authentic turquoise
 * verdigris rain-runoff right beneath the aged bronze statue base!
 */
function createVerdigrisMarbleCollarTexture(): CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;

  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, "#cde0d7"); // subtle green-tinted rain-washed bronze patina at top edge
  base.addColorStop(0.28, "#e2ece6");
  base.addColorStop(0.65, "#f0eadf");
  base.addColorStop(1, "#e8e0d2");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  let s = 18881;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  // Soft vertical copper-carbonate rain streaks trickling down the marble collar
  for (let i = 0; i < 42; i++) {
    const x = rand() * w;
    const streakH = 38 + rand() * 140;
    const streakW = 5 + rand() * 18;
    const g = ctx.createLinearGradient(x, 0, x, streakH);
    g.addColorStop(0, "rgba(86, 146, 125, 0.32)");
    g.addColorStop(0.6, "rgba(116, 166, 148, 0.12)");
    g.addColorStop(1, "rgba(116, 166, 148, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - streakW * 0.5, 0, streakW, streakH);
  }

  const tex = new CanvasTexture(c);
  tex.wrapS = RepeatWrapping;
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Carved Neoclassical Acanthus Palmette / Anthemion & Egg-and-Dart relief frieze
 * (matched albedo + bump textures wrapping the upper pedestal frieze band).
 */
function createNeoclassicalFriezeTextures(): {
  map: CanvasTexture;
  bumpMap: CanvasTexture;
} {
  const w = 1024;
  const h = 256;

  const drawFrieze = (isBump: boolean) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;

    ctx.fillStyle = isBump ? "#606060" : "#e5ddd0";
    ctx.fillRect(0, 0, w, h);

    // Upper & lower carved architectural astragal molding bars + egg-and-dart band
    ctx.fillStyle = isBump ? "#d4d4d4" : "#f5efe4";
    ctx.fillRect(0, 12, w, 18);
    ctx.fillRect(0, h - 30, w, 18);
    ctx.fillStyle = isBump ? "#383838" : "#bfb4a3";
    ctx.fillRect(0, 30, w, 8);
    ctx.fillRect(0, h - 38, w, 8);

    // Repeating carved egg-and-dart beading along top edge
    const eggStep = 32;
    for (let x = 16; x < w; x += eggStep) {
      ctx.fillStyle = isBump ? "#e2e2e2" : "#f7f2e8";
      ctx.beginPath();
      ctx.ellipse(x, 48, 9, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isBump ? "#2c2c2c" : "#aca08e";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Repeating Neoclassical Anthemion / Acanthus Palmette relief motifs
    const motifCount = 8;
    const motifW = w / motifCount;
    for (let m = 0; m < motifCount; m++) {
      const cx = (m + 0.5) * motifW;
      const baseY = h - 48;

      // Twin S-scroll volutes framing each palmette
      for (const side of [-1, 1]) {
        ctx.strokeStyle = isBump ? "#dedede" : "#f6f0e4";
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx + side * 6, baseY);
        ctx.bezierCurveTo(
          cx + side * 42,
          baseY + 4,
          cx + side * 56,
          baseY - 46,
          cx + side * 34,
          baseY - 64,
        );
        ctx.stroke();

        // Spiral scroll eye
        ctx.beginPath();
        ctx.arc(cx + side * 38, baseY - 42, 12, 0, Math.PI * 2);
        ctx.strokeStyle = isBump ? "#cccccc" : "#ebe2d3";
        ctx.lineWidth = 5;
        ctx.stroke();
      }

      // 7-frond sculpted acanthus palmette fan rising between scrolls
      for (let f = -3; f <= 3; f++) {
        const ang = -Math.PI / 2 + f * 0.25;
        const len = 104 - Math.abs(f) * 14;
        const tx = cx + Math.cos(ang) * len;
        const ty = baseY - 12 + Math.sin(ang) * len;
        ctx.strokeStyle = isBump ? "#303030" : "#b5a996";
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(cx, baseY - 8);
        ctx.quadraticCurveTo(
          cx + Math.cos(ang) * len * 0.55 + f * 4,
          baseY - 14 + Math.sin(ang) * len * 0.55,
          tx,
          ty,
        );
        ctx.stroke();

        ctx.strokeStyle = isBump ? "#ececec" : "#fbf7ef";
        ctx.lineWidth = 8.5;
        ctx.stroke();
      }

      // Carved rosette boss between palmettes
      const rx = m * motifW;
      ctx.fillStyle = isBump ? "#e4e4e4" : "#f7f2e7";
      ctx.beginPath();
      ctx.arc(rx, 132, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isBump ? "#323232" : "#b0a491";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    const tex = new CanvasTexture(c);
    tex.wrapS = RepeatWrapping;
    tex.anisotropy = 8;
    if (!isBump) tex.colorSpace = SRGBColorSpace;
    return tex;
  };

  return {
    map: drawFrieze(false),
    bumpMap: drawFrieze(true),
  };
}

/**
 * Flush dark aged-bronze dedication plaque with beaded classical molding border,
 * corner rivets & crisp embossed relief lettering (`map` + matching `bumpMap`):
 *   LA VICTOIRE
 *   MONUMENT OF HARMONY & LIGHT
 *   Jardin Royal · St. Maple · Est. MDCCCLXXXVIII
 */
function createMonumentPlaqueTextures(): {
  map: CanvasTexture;
  bumpMap: CanvasTexture;
} {
  const w = 1024;
  const h = 512;

  const renderPlaque = (isBump: boolean) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;

    if (isBump) {
      ctx.fillStyle = "#565656";
      ctx.fillRect(0, 0, w, h);
    } else {
      // Rich antique cast-bronze tablet patina with subtle verdigris corners
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#352c1f");
      bg.addColorStop(0.5, "#2b2319");
      bg.addColorStop(1, "#262b24");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle patina weathering near edges
      const edgeGlow = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        120,
        w * 0.5,
        h * 0.5,
        w * 0.58,
      );
      edgeGlow.addColorStop(0, "rgba(182, 146, 82, 0.08)");
      edgeGlow.addColorStop(1, "rgba(42, 74, 62, 0.26)");
      ctx.fillStyle = edgeGlow;
      ctx.fillRect(0, 0, w, h);
    }

    // Outer raised beveled bronze frame + inner hairline molding
    ctx.strokeStyle = isBump ? "#dcdcdc" : "#b99552";
    ctx.lineWidth = 18;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    ctx.strokeStyle = isBump ? "#c0c0c0" : "#8b6d39";
    ctx.lineWidth = 5;
    ctx.strokeRect(42, 42, w - 84, h - 84);

    // Beaded neoclassical molding dots along perimeter border
    const beadColor = isBump ? "#f2f2f2" : "#d9b772";
    ctx.fillStyle = beadColor;
    for (let x = 54; x <= w - 54; x += 22) {
      ctx.beginPath();
      ctx.arc(x, 30, 4.2, 0, Math.PI * 2);
      ctx.arc(x, h - 30, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let y = 54; y <= h - 54; y += 22) {
      ctx.beginPath();
      ctx.arc(30, y, 4.2, 0, Math.PI * 2);
      ctx.arc(w - 30, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4 Cast-bronze corner rosette studs
    for (const [rx, ry] of [
      [74, 74],
      [w - 74, 74],
      [74, h - 74],
      [w - 74, h - 74],
    ]) {
      ctx.fillStyle = isBump ? "#efefef" : "#c8a45e";
      ctx.beginPath();
      ctx.arc(rx, ry, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // Raised gold-bronze sculpted typography
    ctx.textAlign = "center";
    if (!isBump) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 3;
    }

    ctx.fillStyle = isBump ? "#f4f4f4" : "#e9cc8a";
    ctx.font = "bold 76px Georgia, 'Times New Roman', serif";
    ctx.fillText("LA VICTOIRE", w / 2, 186);

    ctx.fillStyle = isBump ? "#dedede" : "#d5b470";
    ctx.font = "600 34px Georgia, 'Times New Roman', serif";
    ctx.fillText("MONUMENT OF HARMONY & LIGHT", w / 2, 260);

    // Classic engraved horizontal divider with central diamond boss
    ctx.strokeStyle = isBump ? "#d4d4d4" : "#b89552";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(210, 308);
    ctx.lineTo(w - 210, 308);
    ctx.stroke();

    ctx.fillStyle = isBump ? "#e8e8e8" : "#dfc07d";
    ctx.beginPath();
    ctx.moveTo(w / 2, 298);
    ctx.lineTo(w / 2 + 12, 308);
    ctx.lineTo(w / 2, 318);
    ctx.lineTo(w / 2 - 12, 308);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isBump ? "#cccccc" : "#c9b384";
    ctx.font = "italic 30px Georgia, 'Times New Roman', serif";
    ctx.fillText("Jardin Royal · St. Maple · Est. MDCCCLXXXVIII", w / 2, 382);

    const tex = new CanvasTexture(c);
    tex.anisotropy = 8;
    if (!isBump) tex.colorSpace = SRGBColorSpace;
    return tex;
  };

  return {
    map: renderPlaque(false),
    bumpMap: renderPlaque(true),
  };
}

/* ============================================================================
   EXEDRA CORINTHIAN COLUMNS & CURVED ENTABLATURE GEOMETRIES
   ============================================================================ */

/** True fluted Classical Corinthian column shaft (16 subtle concave flutes along height). */
function createFlutedColumnGeometry(
  rTop: number,
  rBot: number,
  height: number,
): BufferGeometry {
  const segY = 8;
  const segR = 32;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segY; i++) {
    const t = i / segY;
    const y = (t - 0.5) * height;
    const baseR = rBot + (rTop - rBot) * t;
    const fluteStrength = Math.sin(t * Math.PI) > 0.22 ? 0.012 : 0;
    for (let j = 0; j <= segR; j++) {
      const u = j / segR;
      const phi = u * Math.PI * 2;
      const r = baseR - Math.abs(Math.sin(phi * 8)) * fluteStrength;
      positions.push(Math.sin(phi) * r, y, Math.cos(phi) * r);
      uvs.push(u * 2, t * 3);
    }
  }

  const stride = segR + 1;
  for (let i = 0; i < segY; i++) {
    for (let j = 0; j < segR; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Curved elliptical Neoclassical Exedra architrave / plinth / cornice / balustrade rail sweeping behind the Monument. */
function createExedraArcGeometry(
  innerRx: number,
  innerRz: number,
  outerRx: number,
  outerRz: number,
  height: number,
  startAng = -0.14,
  endAng = Math.PI + 0.14,
): ExtrudeGeometry {
  const steps = 42;
  const shape = new Shape();
  for (let i = 0; i <= steps; i++) {
    const a = startAng + (i / steps) * (endAng - startAng);
    const x = Math.cos(a) * outerRx;
    const y = -Math.sin(a) * outerRz;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const a = startAng + (i / steps) * (endAng - startAng);
    const x = Math.cos(a) * innerRx;
    const y = -Math.sin(a) * innerRz;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Museum-Grade Parisian Neoclassical Monument & Semicircular Corinthian Exedra
 * (`La Victoire de Jardin Royal`, ~10.6m total landmark height):
 * - **High-Poly Sculpted Aged-Bronze *La Victoire* Statue** (`laVictoireSculpt.ts`):
 *   True Neoclassical human proportions, contrapposto forward stride with bare
 *   sculpted feet & emerging left knee, deeply draped double-walled Greek peplos
 *   & bloused *kolpos* overfold, classical sculpted face & wavy hair beneath a
 *   9-ray sunburst diadem, raised left arm holding a tall neoclassical herald
 *   trumpet, right arm cradling a 48-leaf laurel wreath & curved bugle, and
 *   monumental 3-tier individually sculpted feathered angel wings (124 3D feathers)
 *   shaded with vertex-baked Aged Cast Bronze & Verdigris Patina PBR!
 * - **Neoclassical Ivory Limestone & Carrara Marble Pedestal**: Carved acanthus
 *   palmette & egg-and-dart upper frieze with Corinthian corner scroll brackets,
 *   verdigris-stained marble statue collar drum, and embossed beaded cast-bronze
 *   dedication plaque (`LA VICTOIRE – MONUMENT OF HARMONY & LIGHT`).
 * - **Palace-Grade Curved Corinthian Colonnade Exedra & 4 Parisian Candelabra**.
 */
export const RoyalParkMonument = memo(function RoyalParkMonument({
  position,
  night,
  textures,
}: {
  position: [number, number, number];
  night: boolean;
  textures: CathedralTextureSet;
}) {
  const shared = useMemo(() => {
    const geos: BufferGeometry[] = [];
    const mats: Material[] = [];
    const texs: CanvasTexture[] = [];
    const regGeo = <T extends BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const regMat = <T extends Material>(m: T): T => {
      mats.push(m);
      return m;
    };
    const regTex = (t: CanvasTexture): CanvasTexture => {
      texs.push(t);
      return t;
    };

    // Semicircular Corinthian Exedra Architectural Geometries
    const exedraStepGeo = regGeo(
      createExedraArcGeometry(5.15, 2.75, 7.22, 4.58, 0.2),
    );
    const exedraBaseGeo = regGeo(
      createExedraArcGeometry(5.52, 3.08, 6.96, 4.36, 0.44),
    );
    const exedraBenchGeo = regGeo(
      createExedraArcGeometry(
        5.3,
        2.92,
        5.84,
        3.42,
        0.42,
        0.16,
        Math.PI - 0.16,
      ),
    );
    const exedraDwarfWallGeo = regGeo(
      createExedraArcGeometry(
        6.26,
        3.72,
        6.68,
        4.12,
        0.82,
        0.04,
        Math.PI - 0.04,
      ),
    );
    const exedraArchitraveGeo = regGeo(
      createExedraArcGeometry(5.68, 3.22, 6.88, 4.28, 0.34),
    );
    const exedraFriezeGeo = regGeo(
      createExedraArcGeometry(5.76, 3.3, 6.8, 4.2, 0.28),
    );
    const exedraCorniceGeo = regGeo(
      createExedraArcGeometry(5.48, 3.04, 7.12, 4.48, 0.18),
    );
    const exedraBalRailGeo = regGeo(
      createExedraArcGeometry(5.94, 3.46, 6.62, 4.04, 0.11),
    );
    const colGeo = regGeo(createFlutedColumnGeometry(0.19, 0.23, 3.72));
    const balSpindleGeo = regGeo(new CylinderGeometry(0.042, 0.056, 0.52, 8));
    const stoneFinialGeo = regGeo(
      new LatheGeometry(
        [
          new Vector2(0.01, 0),
          new Vector2(0.18, 0),
          new Vector2(0.12, 0.1),
          new Vector2(0.17, 0.24),
          new Vector2(0.14, 0.42),
          new Vector2(0.06, 0.56),
          new Vector2(0.005, 0.64),
        ],
        14,
      ),
    );

    // Corner Parisian Candelabra Lantern Geometries
    const lanternGlassGeo = regGeo(new CylinderGeometry(0.125, 0.092, 0.28, 6));
    const lanternCapGeo = regGeo(new ConeGeometry(0.185, 0.15, 6));
    const lanternRibGeo = regGeo(new BoxGeometry(0.02, 0.28, 0.02));
    const lampScrollGeo = regGeo(
      new TorusGeometry(0.16, 0.022, 6, 14, Math.PI),
    );
    const laurelWreathGeo = regGeo(new TorusGeometry(0.24, 0.042, 8, 24));
    const festoonGeo = regGeo(new TorusGeometry(0.56, 0.048, 8, 18, Math.PI));

    // Pedestal Materials — Ivory Marble, Verdigris Collar, Carved Frieze & Aged Relief Plaque
    const carraraTex = regTex(createCarraraMarbleTexture());
    const verdigrisCollarTex = regTex(createVerdigrisMarbleCollarTexture());
    const friezeTex = createNeoclassicalFriezeTextures();
    regTex(friezeTex.map);
    regTex(friezeTex.bumpMap);
    const plaqueTex = createMonumentPlaqueTextures();
    regTex(plaqueTex.map);
    regTex(plaqueTex.bumpMap);

    const marbleWhiteMat = regMat(
      new MeshStandardMaterial({
        map: carraraTex,
        color: "#fbf8f2",
        roughness: 0.48,
        metalness: 0.04,
      }),
    );
    const verdigrisMarbleMat = regMat(
      new MeshStandardMaterial({
        map: verdigrisCollarTex,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.02,
        roughness: 0.58,
      }),
    );
    const friezeMarbleMat = regMat(
      new MeshStandardMaterial({
        map: friezeTex.map,
        bumpMap: friezeTex.bumpMap,
        bumpScale: 0.048,
        color: "#f6efe3",
        roughness: 0.62,
      }),
    );
    const archMarbleMat = regMat(
      new MeshStandardMaterial({
        map: carraraTex,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.024,
        color: "#f3ece0",
        roughness: 0.62,
      }),
    );
    const limestoneMat = regMat(
      new MeshStandardMaterial({
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.035,
        roughness: 0.8,
      }),
    );
    const antiqueBronzeMat = regMat(
      new MeshStandardMaterial({
        color: "#43392b",
        roughness: 0.44,
        metalness: 0.74,
      }),
    );
    const goldAccentMat = regMat(
      new MeshStandardMaterial({
        color: "#c8a45c",
        emissive: "#4a330a",
        emissiveIntensity: night ? 0.3 : 0.08,
        roughness: 0.34,
        metalness: 0.84,
      }),
    );
    const ironMat = regMat(
      new MeshStandardMaterial({
        color: "#1b2621",
        roughness: 0.42,
        metalness: 0.76,
      }),
    );
    const lanternGlowMat = regMat(
      new MeshStandardMaterial({
        color: "#fff5d4",
        emissive: "#ffc04d",
        emissiveIntensity: night ? 3.8 : 1.0,
        roughness: 0.16,
      }),
    );
    const plaqueMat = regMat(
      new MeshStandardMaterial({
        map: plaqueTex.map,
        bumpMap: plaqueTex.bumpMap,
        bumpScale: 0.028,
        roughness: 0.38,
        metalness: 0.64,
      }),
    );

    return {
      geos,
      mats,
      texs,
      exedraStepGeo,
      exedraBaseGeo,
      exedraBenchGeo,
      exedraDwarfWallGeo,
      exedraArchitraveGeo,
      exedraFriezeGeo,
      exedraCorniceGeo,
      exedraBalRailGeo,
      colGeo,
      balSpindleGeo,
      stoneFinialGeo,
      lanternGlassGeo,
      lanternCapGeo,
      lanternRibGeo,
      lampScrollGeo,
      laurelWreathGeo,
      festoonGeo,
      marbleWhiteMat,
      verdigrisMarbleMat,
      friezeMarbleMat,
      archMarbleMat,
      limestoneMat,
      antiqueBronzeMat,
      goldAccentMat,
      ironMat,
      lanternGlowMat,
      plaqueMat,
    };
  }, [textures, night]);

  useEffect(
    () => () => {
      shared.geos.forEach((g) => g.dispose());
      shared.mats.forEach((m) => m.dispose());
      shared.texs.forEach((t) => t.dispose());
    },
    [shared],
  );

  // 7 Fluted Corinthian Columns sweeping in a stately semicircular Exedra arc behind the Monument
  const exedraColumns = useMemo(() => {
    const count = 7;
    const rx = 6.26;
    const rz = 3.72;
    return Array.from({ length: count }, (_, i) => {
      const ang = (i / (count - 1)) * Math.PI;
      return {
        x: Math.cos(ang) * rx,
        z: Math.sin(ang) * rz,
        ang,
      };
    });
  }, []);

  // 28 Rooftop Stone Balustrade Spindles along the curved Exedra cornice
  const rooftopBalusters = useMemo(() => {
    const list: [number, number][] = [];
    const rx = 6.28;
    const rz = 3.75;
    for (let i = 1; i < 30; i++) {
      const ang = (i / 30) * Math.PI;
      const nearestCol = Math.round((ang / Math.PI) * 6) * (Math.PI / 6);
      if (Math.abs(ang - nearestCol) < 0.065) continue;
      list.push([Math.cos(ang) * rx, Math.sin(ang) * rz]);
    }
    return list;
  }, []);

  // 4 Classical Parisian Corner Candelabra Lamp Standards framing the Monument Steps
  const cornerLampSpots = useMemo<[number, number][]>(
    () => [
      [-2.82, -2.28],
      [2.82, -2.28],
      [-2.92, 2.08],
      [2.92, 2.08],
    ],
    [],
  );

  return (
    <group name="RoyalParkMonument" position={position}>
      {/* Front Plaza-Bounce & Sculptural Key Lighting (eliminates backlit dark-silhouette face in daytime + warm drama at night!) */}
      <pointLight
        position={[1.7, 7.4, -4.3]}
        color={night ? "#ffe09a" : "#fff1d4"}
        intensity={night ? 48 : 30}
        distance={18}
        decay={2}
      />
      <pointLight
        position={[-2.1, 8.8, -3.5]}
        color={night ? "#ffd482" : "#e2f0ff"}
        intensity={night ? 32 : 16}
        distance={16}
        decay={2}
      />
      {night && (
        <>
          <pointLight
            position={[0, 5.2, -3.1]}
            color="#ffe4a8"
            intensity={36}
            distance={20}
            decay={2}
          />
          <pointLight
            position={[0, 4.0, 2.4]}
            color="#ffcf82"
            intensity={22}
            distance={16}
            decay={2}
          />
        </>
      )}

      {/* =====================================================================
          1. PALACE-GRADE SEMICIRCULAR CORINTHIAN EXEDRA COLONNADE & BALUSTRADE
         ===================================================================== */}
      <group position={[0, 0, -0.4]}>
        <mesh
          geometry={shared.exedraStepGeo}
          material={shared.limestoneMat}
          receiveShadow
        />
        <mesh
          position={[0, 0.16, 0]}
          geometry={shared.exedraBaseGeo}
          material={shared.archMarbleMat}
          castShadow
          receiveShadow
        />
        <mesh
          position={[0, 0.56, 0]}
          geometry={shared.exedraDwarfWallGeo}
          material={shared.limestoneMat}
          castShadow
          receiveShadow
        />
        <mesh
          position={[0, 0.2, 0]}
          geometry={shared.exedraBenchGeo}
          material={shared.marbleWhiteMat}
          castShadow
          receiveShadow
        />

        {exedraColumns.map((col, ci) => (
          <group key={`excol-${ci}`} position={[col.x, 0.6, col.z]}>
            <mesh position={[0, 0.14, 0]} material={shared.archMarbleMat}>
              <boxGeometry args={[0.62, 0.28, 0.62]} />
            </mesh>
            <mesh position={[0, 0.3, 0]} material={shared.marbleWhiteMat}>
              <cylinderGeometry args={[0.26, 0.29, 0.08, 16]} />
            </mesh>
            <mesh
              position={[0, 2.18, 0]}
              geometry={shared.colGeo}
              material={shared.marbleWhiteMat}
              castShadow
            />
            <mesh position={[0, 4.08, 0]} material={shared.archMarbleMat}>
              <cylinderGeometry args={[0.32, 0.21, 0.26, 14]} />
            </mesh>
            <mesh position={[0, 4.26, 0]} material={shared.archMarbleMat}>
              <boxGeometry args={[0.66, 0.16, 0.66]} />
            </mesh>
            <mesh position={[0, 5.4, 0]} material={shared.archMarbleMat}>
              <boxGeometry args={[0.52, 0.68, 0.52]} />
            </mesh>
            <mesh
              position={[0, 5.74, 0]}
              geometry={shared.stoneFinialGeo}
              material={shared.marbleWhiteMat}
              castShadow
            />
          </group>
        ))}

        <mesh
          position={[0, 4.86, 0]}
          geometry={shared.exedraArchitraveGeo}
          material={shared.archMarbleMat}
          castShadow
        />
        <mesh
          position={[0, 5.2, 0]}
          geometry={shared.exedraFriezeGeo}
          material={shared.limestoneMat}
          castShadow
        />
        <mesh
          position={[0, 5.48, 0]}
          geometry={shared.exedraCorniceGeo}
          material={shared.marbleWhiteMat}
          castShadow
        />
        <mesh
          position={[0, 6.18, 0]}
          geometry={shared.exedraBalRailGeo}
          material={shared.marbleWhiteMat}
          castShadow
        />
        {rooftopBalusters.map(([bx, bz], bi) => (
          <mesh
            key={`ebal-${bi}`}
            position={[bx, 5.92, bz]}
            geometry={shared.balSpindleGeo}
            material={shared.archMarbleMat}
          />
        ))}
      </group>

      {/* =====================================================================
          2. NEOCLASSICAL IVORY MARBLE PEDESTAL WITH CARVED ACANTHUS FRIEZE,
             VERDIGRIS COLLAR & EMBOSSED AGED-BRONZE DEDICATION PLAQUE
         ===================================================================== */}
      {/* 3 Broad Octagonal Carved Stone Approach Steps */}
      <mesh
        position={[0, 0.1, 0]}
        rotation={[0, Math.PI / 8, 0]}
        material={shared.limestoneMat}
        receiveShadow
        castShadow
      >
        <cylinderGeometry args={[3.72, 3.84, 0.2, 8]} />
      </mesh>
      <mesh
        position={[0, 0.28, 0]}
        rotation={[0, Math.PI / 8, 0]}
        material={shared.archMarbleMat}
        receiveShadow
        castShadow
      >
        <cylinderGeometry args={[3.22, 3.34, 0.18, 8]} />
      </mesh>
      <mesh
        position={[0, 0.46, 0]}
        rotation={[0, Math.PI / 8, 0]}
        material={shared.marbleWhiteMat}
        receiveShadow
        castShadow
      >
        <cylinderGeometry args={[2.76, 2.86, 0.18, 8]} />
      </mesh>

      {/* Stepped Square Ashlar Limestone Foundation Plinth (y = 0.55 -> 1.48m) */}
      <mesh
        position={[0, 0.94, 0]}
        material={shared.limestoneMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[2.72, 0.78, 2.72]} />
      </mesh>
      <mesh
        position={[0, 1.4, 0]}
        material={shared.marbleWhiteMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[2.42, 0.18, 2.42]} />
      </mesh>
      {[
        [-1.12, -1.12],
        [1.12, -1.12],
        [-1.12, 1.12],
        [1.12, 1.12],
      ].map(([bx, bz], bi) => (
        <mesh
          key={`but-${bi}`}
          position={[bx, 1.54, bz]}
          material={shared.archMarbleMat}
          castShadow
        >
          <boxGeometry args={[0.48, 0.34, 0.48]} />
        </mesh>
      ))}

      {/* Ivory Carrara Marble Monument Die Core + 4 Recessed Corner Pilasters (y = 1.48 -> 3.36m) */}
      <mesh
        position={[0, 2.42, 0]}
        material={shared.archMarbleMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[2.06, 1.88, 2.06]} />
      </mesh>
      {[
        [-0.98, -0.98],
        [0.98, -0.98],
        [-0.98, 0.98],
        [0.98, 0.98],
      ].map(([px, pz], pi) => (
        <group key={`pil-${pi}`} position={[px, 2.42, pz]}>
          <mesh material={shared.marbleWhiteMat} castShadow>
            <boxGeometry args={[0.28, 1.88, 0.28]} />
          </mesh>
          {/* Sculpted Corinthian corner scroll capital bracket crowning each pilaster */}
          <mesh position={[0, 1.12, 0]} material={shared.friezeMarbleMat}>
            <boxGeometry args={[0.36, 0.38, 0.36]} />
          </mesh>
          <mesh position={[0, -0.89, 0]} material={shared.marbleWhiteMat}>
            <boxGeometry args={[0.34, 0.12, 0.34]} />
          </mesh>
        </group>
      ))}

      {/* Carved Neoclassical Acanthus Palmette & Egg-and-Dart Upper Relief Frieze Band (y = 3.36 -> 3.74m) */}
      <mesh
        position={[0, 3.55, 0]}
        material={shared.friezeMarbleMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[2.16, 0.38, 2.16]} />
      </mesh>

      {/* FLAT North-Facing Cast-Bronze Relief Dedication Plaque with Beaded Frame */}
      <group position={[0, 2.44, -1.05]}>
        <mesh material={shared.antiqueBronzeMat} castShadow>
          <boxGeometry args={[1.56, 0.84, 0.08]} />
        </mesh>
        <mesh
          position={[0, 0, -0.044]}
          rotation={[0, Math.PI, 0]}
          material={shared.plaqueMat}
        >
          <planeGeometry args={[1.48, 0.76]} />
        </mesh>
      </group>

      {/* Flush Aged-Bronze Laurel Medallions & Draped Festoon Garlands on East, West & South Faces */}
      {[
        { pos: [1.05, 2.44, 0] as const, rotY: Math.PI / 2 },
        { pos: [-1.05, 2.44, 0] as const, rotY: -Math.PI / 2 },
        { pos: [0, 2.44, 1.05] as const, rotY: 0 },
      ].map((m, mi) => (
        <group key={`med-${mi}`} position={m.pos} rotation={[0, m.rotY, 0]}>
          <mesh
            rotation={[Math.PI / 2, 0, 0]}
            material={shared.antiqueBronzeMat}
          >
            <cylinderGeometry args={[0.36, 0.38, 0.05, 20]} />
          </mesh>
          <mesh
            position={[0, 0, 0.028]}
            geometry={shared.laurelWreathGeo}
            material={shared.goldAccentMat}
            scale={1.38}
          />
          <mesh
            position={[0, -0.22, 0.03]}
            rotation={[0, 0, Math.PI]}
            geometry={shared.festoonGeo}
            material={shared.goldAccentMat}
          />
        </group>
      ))}

      {/* Stepped Overhanging Classical Cornice + Verdigris-Stained Ivory Marble Statue Plinth Collar */}
      <mesh position={[0, 3.82, 0]} material={shared.marbleWhiteMat} castShadow>
        <boxGeometry args={[2.46, 0.16, 2.46]} />
      </mesh>
      <mesh position={[0, 3.98, 0]} material={shared.archMarbleMat} castShadow>
        <boxGeometry args={[2.76, 0.18, 2.76]} />
      </mesh>
      <mesh position={[0, 4.13, 0]} material={shared.marbleWhiteMat} castShadow>
        <boxGeometry args={[2.32, 0.14, 2.32]} />
      </mesh>
      {/* Circular Ivory Marble Statue Drum with Rain-Washed Verdigris Bronze Patina Runoff */}
      <mesh
        position={[0, 4.34, 0]}
        material={shared.verdigrisMarbleMat}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[1.14, 1.24, 0.3, 32]} />
      </mesh>

      {/* 4 Classical Marble & Parisian Cast-Iron Double-Lantern Candelabra Standards */}
      {cornerLampSpots.map(([lx, lz], li) => (
        <group key={`mlamp-${li}`} position={[lx, 0, lz]}>
          <mesh
            position={[0, 0.48, 0]}
            material={shared.limestoneMat}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.76, 0.96, 0.76]} />
          </mesh>
          <mesh position={[0, 1.0, 0]} material={shared.marbleWhiteMat}>
            <boxGeometry args={[0.88, 0.1, 0.88]} />
          </mesh>
          <mesh position={[0, 1.16, 0]} material={shared.ironMat}>
            <cylinderGeometry args={[0.12, 0.18, 0.24, 8]} />
          </mesh>
          <mesh position={[0, 1.98, 0]} material={shared.ironMat} castShadow>
            <cylinderGeometry args={[0.045, 0.08, 1.48, 8]} />
          </mesh>
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh
                position={[side * 0.16, 2.58, 0]}
                geometry={shared.lampScrollGeo}
                material={shared.ironMat}
              />
              <group position={[side * 0.32, 2.74, 0]}>
                <mesh
                  geometry={shared.lanternGlassGeo}
                  material={shared.lanternGlowMat}
                />
                {[0, 1, 2, 3].map((ri) => {
                  const a = (ri / 4) * Math.PI * 2 + Math.PI / 4;
                  return (
                    <mesh
                      key={ri}
                      position={[Math.cos(a) * 0.105, 0, Math.sin(a) * 0.105]}
                      geometry={shared.lanternRibGeo}
                      material={shared.ironMat}
                    />
                  );
                })}
                <mesh
                  position={[0, 0.19, 0]}
                  geometry={shared.lanternCapGeo}
                  material={shared.ironMat}
                />
                <mesh position={[0, 0.28, 0]} material={shared.goldAccentMat}>
                  <sphereGeometry args={[0.032, 6, 5]} />
                </mesh>
              </group>
            </group>
          ))}
          <mesh position={[0, 2.78, 0]} material={shared.goldAccentMat}>
            <sphereGeometry args={[0.068, 8, 6]} />
          </mesh>
        </group>
      ))}

      {/* =====================================================================
          3. AGED-BRONZE "LA VICTOIRE" SCULPTURE
             (Supports drop-in `/assets/3d/props/la_victoire.glb` or sunlit procedural sculpt!)
         ===================================================================== */}
      <LaVictoireStatue night={night} />
    </group>
  );
});
