import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  EquirectangularReflectionMapping,
  LatheGeometry,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from "three";

/* ============================================================================
   AGED CAST BRONZE & VERDIGRIS PATINA PBR TEXTURES + CURVATURE BAKING
   ============================================================================ */

export interface AgedBronzePBRTextures {
  albedoMap: CanvasTexture;

  bumpMap: CanvasTexture;

  roughnessMap: CanvasTexture;

  envMap: CanvasTexture;

  dispose: () => void;
}

/**
 * Generates an outdoor Parisian equirectangular IBL reflection map with warm
 * sunlit sky above and bright Carrara-marble plaza bounce light below so
 * metallic bronze faces, breasts, arms & wing undersides reflect luminous warm
 * bronze instead of crushing to black when viewed against a bright sky!
 */
export function createParisianBronzeEnvMap(night: boolean): CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;

  // Vertical sky -> horizon -> sunlit limestone plaza ground bounce gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (night) {
    grad.addColorStop(0.0, "#101b33");
    grad.addColorStop(0.42, "#243552");
    grad.addColorStop(0.54, "#7a5b32"); // warm monument horizon glow
    grad.addColorStop(0.74, "#d9a556"); // golden uplight bounce on downward-facing planes!
    grad.addColorStop(1.0, "#8c6530");
  } else {
    grad.addColorStop(0.0, "#6fa8e4"); // Parisian cerulean zenith
    grad.addColorStop(0.32, "#b5d6f4"); // sunlit sky dome
    grad.addColorStop(0.49, "#fff6e2"); // luminous horizon haze
    grad.addColorStop(0.56, "#efe2c8"); // bright marble plaza bounce
    grad.addColorStop(0.82, "#d8c7a6"); // warm stone bounce illuminating face/chin from below!
    grad.addColorStop(1.0, "#9ea88e"); // sunlit park lawn bounce
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft studio-grade key & rim reflection highlights for dramatic museum bronze luster
  const addHighlight = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    inner: string,
    outer: string,
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    rg.addColorStop(0, inner);
    rg.addColorStop(1, outer);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  if (night) {
    addHighlight(
      w * 0.28,
      h * 0.68,
      110,
      58,
      "rgba(255, 224, 150, 0.85)",
      "rgba(255, 198, 96, 0)",
    );
    addHighlight(
      w * 0.72,
      h * 0.65,
      95,
      52,
      "rgba(255, 212, 132, 0.65)",
      "rgba(255, 186, 86, 0)",
    );
  } else {
    // Warm sunlit key lobe + cool sky fill + bright limestone plaza front-bounce lobe
    addHighlight(
      w * 0.24,
      h * 0.28,
      95,
      56,
      "rgba(255, 250, 228, 0.96)",
      "rgba(255, 238, 194, 0)",
    );
    addHighlight(
      w * 0.74,
      h * 0.34,
      105,
      62,
      "rgba(235, 245, 255, 0.75)",
      "rgba(210, 230, 250, 0)",
    );
    addHighlight(
      w * 0.5,
      h * 0.68,
      170,
      68,
      "rgba(255, 242, 212, 0.72)",
      "rgba(238, 220, 186, 0)",
    );
  }

  const tex = new CanvasTexture(c);
  tex.mapping = EquirectangularReflectionMapping;
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Deterministic PRNG for reproducible bronze sand-casting texture & patina noise. */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates matched 512×512 tileable cast-bronze micro-pitting albedo, bump,
 * and roughness maps so broad sculptural surfaces break up highlights like
 * real museum sand-cast bronze instead of smooth CG plastic.
 */
export function createAgedBronzePBRTextures(
  night = false,
): AgedBronzePBRTextures {
  const size = 512;
  const rand = makeRng(28051888);

  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;

  // Neutral-light base so vertex-baked bronze/verdigris colors carry full tonal range
  aCtx.fillStyle = "#e8e3d8";
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "#6e6e6e"; // ~0.43 base roughness
  rCtx.fillRect(0, 0, size, size);

  // Broad mottled aged patina blotches (tiled across edges cleanly)
  const drawTiledBlotch = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    fill: string,
  ) => {
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = x + ox;
        const py = y + oy;
        if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) {
          continue;
        }
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, fill);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  for (let i = 0; i < 150; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 38;
    const kind = i % 3;
    if (kind === 0) {
      // Subtle verdigris mineral haze
      drawTiledBlotch(aCtx, x, y, r, "rgba(138, 178, 160, 0.16)");
      drawTiledBlotch(rCtx, x, y, r, "rgba(178, 178, 178, 0.28)");
      drawTiledBlotch(bCtx, x, y, r * 0.7, "rgba(155, 155, 155, 0.14)");
    } else if (kind === 1) {
      // Burnished warm bronze sheen patch
      drawTiledBlotch(aCtx, x, y, r, "rgba(255, 240, 206, 0.18)");
      drawTiledBlotch(rCtx, x, y, r, "rgba(56, 56, 56, 0.26)");
    } else {
      // Dark oxidized bronze tarnish
      drawTiledBlotch(aCtx, x, y, r, "rgba(115, 96, 68, 0.16)");
      drawTiledBlotch(rCtx, x, y, r, "rgba(150, 150, 150, 0.22)");
      drawTiledBlotch(bCtx, x, y, r * 0.65, "rgba(104, 104, 104, 0.15)");
    }
  }

  // Fine sand-cast metal micro-pitting & hand-chiseled grain
  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 0.6 + rand() * 1.9;
    const bright = rand() > 0.5;
    bCtx.fillStyle = bright
      ? "rgba(210, 210, 210, 0.18)"
      : "rgba(42, 42, 42, 0.22)";
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();

    if (i % 4 === 0) {
      rCtx.fillStyle = bright
        ? "rgba(80, 80, 80, 0.16)"
        : "rgba(170, 170, 170, 0.18)";
      rCtx.fillRect(x, y, rad * 1.4, rad * 1.4);
    }
  }

  const configure = (
    canvas: HTMLCanvasElement,
    isColor: boolean,
  ): CanvasTexture => {
    const tex = new CanvasTexture(canvas);
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = SRGBColorSpace;
    return tex;
  };

  const albedoMap = configure(albedoCanvas, true);
  const bumpMap = configure(bumpCanvas, false);
  const roughnessMap = configure(roughCanvas, false);
  const envMap = createParisianBronzeEnvMap(night);

  return {
    albedoMap,
    bumpMap,
    roughnessMap,
    envMap,
    dispose: () => {
      albedoMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
      envMap.dispose();
    },
  };
}

/** Creates the museum-grade Aged Cast Bronze material with sky/plaza IBL & curvature patina. */
export function createAgedBronzeMaterial(
  pbr: AgedBronzePBRTextures,
  night: boolean,
  useVertexColors = true,
): MeshStandardMaterial {
  return new MeshStandardMaterial({
    map: pbr.albedoMap,
    bumpMap: pbr.bumpMap,
    bumpScale: 0.02,
    roughnessMap: pbr.roughnessMap,
    envMap: pbr.envMap,
    envMapIntensity: night ? 0.9 : 1.65,
    color: useVertexColors ? "#ffffff" : "#b89452",
    vertexColors: useVertexColors,
    metalness: 0.62,
    roughness: 0.36,
    emissive: new Color("#473517"),
    emissiveIntensity: night ? 0.34 : 0.14,
  });
}

// Authentic Parisian aged-bronze patina palette (converted to linear RGB for vertexColors)
const COL_CREVICE_DARK = new Color("#231c13");
const COL_VERDIGRIS = new Color("#436d5d");
const COL_BRONZE_MID = new Color("#84693c");
const COL_BRONZE_WARM = new Color("#b89552");
const COL_BRONZE_BURNISHED = new Color("#ecd08d");
const _tmpColor = new Color();

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Maps artistic exposure (`0` = deep fold/recess, `1` = worn sunlit high ridge)
 * and verdigris oxidation intensity (`0..1`) into linear RGB bronze patina.
 */
function sampleBronzePatinaColor(
  exposure: number,
  verdigris: number,
  target: Color,
): Color {
  const e = clamp01(exposure);
  const v = clamp01(verdigris);

  if (e < 0.36) {
    target.copy(COL_CREVICE_DARK).lerp(COL_BRONZE_MID, e / 0.36);
  } else if (e < 0.74) {
    target.copy(COL_BRONZE_MID).lerp(COL_BRONZE_WARM, (e - 0.36) / 0.38);
  } else {
    target.copy(COL_BRONZE_WARM).lerp(COL_BRONZE_BURNISHED, (e - 0.74) / 0.26);
  }

  // Verdigris copper-green oxidation gathers naturally inside deep crevices & damp bases
  const verdMask = v * (1 - smoothstep(0.18, 0.72, e)) * 0.76;
  if (verdMask > 0.001) {
    target.lerp(COL_VERDIGRIS, verdMask);
  }
  return target;
}

/**
 * Computes discrete mean-curvature ("Pointiness") directly on any BufferGeometry
 * and bakes Aged Bronze + Verdigris Patina linear RGB into its `color` attribute:
 * - Concave crevices & fold troughs darken & pick up subtle verdigris patina
 * - Protruding ridges, brow, nose, knee, feather quills & hem crests burnish brighter!
 */
export function bakeCurvaturePatina(
  geo: BufferGeometry,
  options: {
    baseExposure?: number;
    curvatureStrength?: number;
    verdigrisBias?: number;
    exposureHint?: Float32Array;
    verdigrisHint?: Float32Array;
    heightVerdigrisMaxY?: number;
  } = {},
): BufferGeometry {
  if (!geo.getAttribute("normal")) geo.computeVertexNormals();
  const pos = geo.getAttribute("position");
  const norm = geo.getAttribute("normal");
  const idx = geo.getIndex();
  const count = pos.count;

  const baseExposure = options.baseExposure ?? 0.56;
  const curvatureStrength = options.curvatureStrength ?? 2.8;
  const verdigrisBias = options.verdigrisBias ?? 0.42;
  const heightMaxY = options.heightVerdigrisMaxY ?? 0.55;

  // Build summed neighbor positions per vertex for fast discrete Laplacian curvature
  const sumX = new Float32Array(count);
  const sumY = new Float32Array(count);
  const sumZ = new Float32Array(count);
  const deg = new Uint16Array(count);

  const addEdge = (a: number, b: number) => {
    sumX[a] += pos.getX(b);
    sumY[a] += pos.getY(b);
    sumZ[a] += pos.getZ(b);
    deg[a]++;
    sumX[b] += pos.getX(a);
    sumY[b] += pos.getY(a);
    sumZ[b] += pos.getZ(a);
    deg[b]++;
  };

  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i);
      const b = idx.getX(i + 1);
      const c = idx.getX(i + 2);
      addEdge(a, b);
      addEdge(b, c);
      addEdge(c, a);
    }
  } else {
    for (let i = 0; i < count; i += 3) {
      addEdge(i, i + 1);
      addEdge(i + 1, i + 2);
      addEdge(i + 2, i);
    }
  }

  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);

    let curv = 0;
    if (deg[i] > 0) {
      const invD = 1 / deg[i];
      const lx = px - sumX[i] * invD;
      const ly = py - sumY[i] * invD;
      const lz = pz - sumZ[i] * invD;
      // Positive dot(v - avgNeighbors, normal) => convex ridge; negative => concave crevice
      const len = Math.hypot(lx, ly, lz);
      const dot = lx * nx + ly * ny + lz * nz;
      curv =
        len > 1e-6 ? Math.tanh((dot / (len + 0.035)) * curvatureStrength) : 0;
    }

    // Subtle rain-catching top-face highlight & underside shadow
    const skyLight = ny * 0.14;
    const hintExp = options.exposureHint
      ? options.exposureHint[i]
      : baseExposure;
    const exposure = clamp01(hintExp + curv * 0.34 + skyLight);

    // Stronger verdigris patina in concave valleys & near the statue base / hem
    const baseDamp =
      heightMaxY > 0 ? (1 - smoothstep(0.0, heightMaxY, py)) * 0.58 : 0;
    const hintVerd = options.verdigrisHint
      ? options.verdigrisHint[i]
      : verdigrisBias;
    const verdigris = clamp01(hintVerd + Math.max(0, -curv) * 0.52 + baseDamp);

    sampleBronzePatinaColor(exposure, verdigris, _tmpColor);
    colors[i * 3] = _tmpColor.r;
    colors[i * 3 + 1] = _tmpColor.g;
    colors[i * 3 + 2] = _tmpColor.b;
  }

  geo.setAttribute("color", new BufferAttribute(colors, 3));
  return geo;
}

/** Merges multiple colored sculpted BufferGeometries into a single draw-call mesh. */
function mergeColoredGeometries(parts: BufferGeometry[]): BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;

  for (const g of parts) {
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    totalVerts += g.getAttribute("position").count;
    const idx = g.getIndex();
    totalIndices += idx ? idx.count : g.getAttribute("position").count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of parts) {
    const pos = g.getAttribute("position");
    const norm = g.getAttribute("normal");
    const uv = g.getAttribute("uv");
    const col = g.getAttribute("color");
    const vCount = pos.count;

    for (let i = 0; i < vCount; i++) {
      const dst3 = (vOffset + i) * 3;
      const dst2 = (vOffset + i) * 2;
      positions[dst3] = pos.getX(i);
      positions[dst3 + 1] = pos.getY(i);
      positions[dst3 + 2] = pos.getZ(i);

      normals[dst3] = norm.getX(i);
      normals[dst3 + 1] = norm.getY(i);
      normals[dst3 + 2] = norm.getZ(i);

      uvs[dst2] = uv ? uv.getX(i) : 0;
      uvs[dst2 + 1] = uv ? uv.getY(i) : 0;

      if (col) {
        colors[dst3] = col.getX(i);
        colors[dst3 + 1] = col.getY(i);
        colors[dst3 + 2] = col.getZ(i);
      } else {
        colors[dst3] = COL_BRONZE_MID.r;
        colors[dst3 + 1] = COL_BRONZE_MID.g;
        colors[dst3 + 2] = COL_BRONZE_MID.b;
      }
    }

    const idx = g.getIndex();
    if (idx) {
      for (let i = 0; i < idx.count; i++) {
        indices[iOffset + i] = idx.getX(i) + vOffset;
      }
      iOffset += idx.count;
    } else {
      for (let i = 0; i < vCount; i++) {
        indices[iOffset + i] = vOffset + i;
      }
      iOffset += vCount;
    }
    vOffset += vCount;
    g.dispose();
  }

  const merged = new BufferGeometry();
  merged.setAttribute("position", new BufferAttribute(positions, 3));
  merged.setAttribute("normal", new BufferAttribute(normals, 3));
  merged.setAttribute("uv", new BufferAttribute(uvs, 2));
  merged.setAttribute("color", new BufferAttribute(colors, 3));
  merged.setIndex(new BufferAttribute(indices, 1));
  return merged;
}

/** Helper to build a smoothly lofted anatomical tube along a 3D spine with optional cross-section sculpting. */
function buildSculptedTube(
  spine: Vector3[],
  segs: number,
  radSegs: number,
  radiusFn: (t: number, ang: number) => [number, number],
  options: {
    capStart?: boolean;
    capEnd?: boolean;
    exposureFn?: (t: number, ang: number) => number;
    verdigrisBias?: number;
  } = {},
): BufferGeometry {
  const curve = new CatmullRomCurve3(spine);
  const frames = curve.computeFrenetFrames(segs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const expHints: number[] = [];
  const indices: number[] = [];
  const pt = new Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radSegs; j++) {
      const u = j / radSegs;
      const ang = u * Math.PI * 2;
      const [rx, ry] = radiusFn(t, ang);
      const cn = Math.cos(ang) * rx;
      const sb = Math.sin(ang) * ry;
      positions.push(
        pt.x + cn * N.x + sb * B.x,
        pt.y + cn * N.y + sb * B.y,
        pt.z + cn * N.z + sb * B.z,
      );
      uvs.push(u, t * 2);
      expHints.push(options.exposureFn ? options.exposureFn(t, ang) : 0.62);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  if (options.capStart) {
    curve.getPointAt(0, pt);
    const cIdx = positions.length / 3;
    positions.push(pt.x, pt.y, pt.z);
    uvs.push(0.5, 0);
    expHints.push(0.55);
    for (let j = 0; j < radSegs; j++) {
      indices.push(cIdx, j + 1, j);
    }
  }
  if (options.capEnd) {
    curve.getPointAt(1, pt);
    const cIdx = positions.length / 3;
    const base = segs * stride;
    positions.push(pt.x, pt.y, pt.z);
    uvs.push(0.5, 1);
    expHints.push(0.68);
    for (let j = 0; j < radSegs; j++) {
      indices.push(cIdx, base + j, base + j + 1);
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
  return bakeCurvaturePatina(geo, {
    exposureHint: new Float32Array(expHints),
    verdigrisBias: options.verdigrisBias ?? 0.36,
    heightVerdigrisMaxY: 0.45,
  });
}

/* ============================================================================
   1. CLASSICAL NEOCLASSICAL HEAD, SCULPTED FACE, WAVY HAIR & 9-RAY SUNBURST CROWN
   ============================================================================ */

/**
 * High-poly anatomical classical Greek head facing `-Z`:
 * sculpted brow ridge, concave orbital sockets, eyelids & eyeballs, straight
 * classical Greek nose bridge & nostrils, Cupid's-bow lips, chin, jawline & ears.
 */
function createClassicalHeadGeometry(): BufferGeometry {
  const segLat = 64;
  const segLon = 80;
  const positions: number[] = [];
  const uvs: number[] = [];
  const expHints: number[] = [];
  const indices: number[] = [];

  const gauss = (dx: number, dy: number, sx: number, sy: number) =>
    Math.exp(-((dx * dx) / (2 * sx * sx) + (dy * dy) / (2 * sy * sy)));

  for (let i = 0; i <= segLat; i++) {
    const v = i / segLat; // 0 = crown top, 1 = chin/neck base
    const theta = v * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let j = 0; j <= segLon; j++) {
      const u = j / segLon;
      const phi = u * Math.PI * 2; // phi=PI is front face (-Z), phi=0 is back (+Z)
      let fa = phi - Math.PI;
      if (fa > Math.PI) fa -= Math.PI * 2;
      if (fa < -Math.PI) fa += Math.PI * 2;

      // Refined Neoclassical female cranial & facial oval proportions
      let rx = 0.158;
      const ry = 0.218;
      let rz = 0.182;

      // Graceful oval jawline tapering softly toward a sculpted feminine chin
      const lowerMask = smoothstep(0.48, 0.92, v);
      const frontMask = smoothstep(1.38, 0.2, Math.abs(fa));
      rx *= 1 - lowerMask * (0.31 + frontMask * 0.14);
      rz *= 1 + smoothstep(0.55, 0.18, v) * (1 - frontMask) * 0.08;

      let x = Math.sin(phi) * sinT * rx;
      let y = cosT * ry;
      let z = Math.cos(phi) * sinT * rz;

      // Clean, serene, harmonious Greco-Roman sculptural facial planes (NO lumpy blobs!)
      let dzFront = 0;
      let dxOut = 0;
      let dyShift = 0;
      let exp = 0.72;

      if (Math.abs(fa) < 1.52) {
        const afa = Math.abs(fa);

        // Smooth calm forehead plane & crisp arched Greek superciliary brow (v ≈ 0.385)
        const browArchY = 0.382 + Math.pow(Math.min(afa, 0.55), 2) * 0.05;
        const brow =
          gauss(afa, v - browArchY, 0.44, 0.026) *
          (1 - 0.25 * gauss(afa, v - 0.385, 0.07, 0.02)) *
          0.011;
        dzFront += brow;
        exp += brow * 8;

        // Soft almond orbital sockets (v ≈ 0.455, |fa| ≈ 0.33)
        const socket = gauss(afa - 0.33, v - 0.455, 0.155, 0.042);
        dzFront -= socket * 0.014;
        exp -= socket * 0.2;

        // Delicate sculpted almond eyelids & gentle eyeball curve
        const eyeball = gauss(afa - 0.33, v - 0.456, 0.082, 0.019);
        const upperLid = gauss(afa - 0.33, v - 0.438, 0.105, 0.0095);
        const lowerLid = gauss(afa - 0.33, v - 0.474, 0.092, 0.009);
        dzFront += eyeball * 0.007 + upperLid * 0.0085 + lowerLid * 0.0045;
        exp += (eyeball + upperLid) * 0.16;

        // Refined smooth cheekbones tapering cleanly down into soft cheeks
        const cheek = gauss(afa - 0.52, v - 0.545, 0.22, 0.068);
        dzFront += cheek * 0.011;
        dxOut += cheek * 0.008;
        exp += cheek * 0.15;

        // Sleek, straight, narrow classical Greek triangular nose (clean 2.5cm projection, ZERO bulbous bump!)
        const noseT = smoothstep(0.38, 0.57, v);
        const noseMask =
          smoothstep(0.355, 0.405, v) * (1 - smoothstep(0.56, 0.605, v));
        // Sharp clean triangular-prism ridge tapering smoothly at the sides
        const noseWidth = 0.062 + noseT * 0.024;
        const noseRidge =
          noseMask *
          Math.exp(-Math.pow(afa / noseWidth, 2)) *
          (0.012 + noseT * 0.019);
        const noseTip = gauss(afa, v - 0.568, 0.056, 0.019) * 0.009;
        const nostrilAla = gauss(afa - 0.102, v - 0.582, 0.038, 0.013) * 0.0065;
        const underNose = gauss(afa, v - 0.61, 0.11, 0.012) * 0.007;
        dzFront += noseRidge + noseTip + nostrilAla - underNose;
        exp += (noseRidge + noseTip) * 6.5 - underNose * 10;

        // Serene, dignified, well-proportioned classical lips (smooth horizontal bow, NOT puckered!)
        const lipSpan = 0.22;
        const upperLip =
          gauss(afa, v - 0.664, lipSpan, 0.014) *
          (1 - 0.18 * gauss(afa, v - 0.656, 0.04, 0.01));
        const mouthLine = gauss(afa, v - 0.684, lipSpan * 0.96, 0.0065);
        const lowerLip = gauss(afa, v - 0.703, lipSpan * 0.84, 0.015);
        const chinHollow = gauss(afa, v - 0.742, 0.14, 0.018);
        dzFront +=
          upperLip * 0.0105 -
          mouthLine * 0.0055 +
          lowerLip * 0.0105 -
          chinHollow * 0.006;
        exp += (upperLip + lowerLip) * 0.12 - mouthLine * 0.22;

        // Refined smooth classical chin & clean feminine oval jawline
        const chin = gauss(afa, v - 0.802, 0.155, 0.044);
        dzFront += chin * 0.016;
        dyShift -= chin * 0.01;
        exp += chin * 0.14;

        // Gentle taper beneath cheekbones for noble classical profile
        const lowerCheek = gauss(afa - 0.56, v - 0.68, 0.18, 0.065);
        dzFront -= lowerCheek * 0.005;
      }

      // Subtle classical ears tucked naturally behind wavy temple hair
      const ear = gauss(Math.abs(fa) - 1.56, v - 0.52, 0.09, 0.068);
      dxOut += ear * 0.014;

      z -= dzFront;
      x += Math.sign(Math.sin(phi)) * dxOut;
      y += dyShift;

      positions.push(x, y, z);
      uvs.push(u, v);
      expHints.push(clamp01(exp));
    }
  }

  const stride = segLon + 1;
  for (let i = 0; i < segLat; i++) {
    for (let j = 0; j < segLon; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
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
  return bakeCurvaturePatina(geo, {
    exposureHint: new Float32Array(expHints),
    curvatureStrength: 1.55,
    verdigrisBias: 0.24,
    heightVerdigrisMaxY: -1,
  });
}

/**
 * Seamless lush wavy classical Greek coiffure + full rear chignon bun +
 * 9-ray radiant sunburst diadem crown (`vương miện tia nắng`) — ZERO hairline pinhole!
 */
function createHairAndSunburstCrownGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];

  // 1. Full, seamless sculpted wavy hair volume enclosing top, temples & nape cleanly
  const capLat = 32;
  const capLon = 56;
  const capPos: number[] = [];
  const capUvs: number[] = [];
  const capExp: number[] = [];
  const capIdx: number[] = [];

  for (let i = 0; i <= capLat; i++) {
    const v = i / capLat; // 0 = crown apex, 1 = hairline/nape
    const theta = v * Math.PI * 0.72;
    for (let j = 0; j <= capLon; j++) {
      const u = j / capLon;
      const phi = u * Math.PI * 2;
      let fa = phi - Math.PI;
      if (fa > Math.PI) fa -= Math.PI * 2;
      if (fa < -Math.PI) fa += Math.PI * 2;

      // Smooth classical forehead hairline arch (high & open across forehead, sweeping down over ears/temples)
      const frontPull = Math.exp(-Math.pow(fa / 0.88, 2));
      const effTheta = theta * (1 - frontPull * 0.56);
      const sT = Math.sin(effTheta);
      const cT = Math.cos(effTheta);

      // Soft classical waves sweeping back from a subtle center part (no sharp pinch!)
      const wave =
        Math.sin(Math.abs(fa) * 14 - v * 4.5) *
        0.0085 *
        smoothstep(0.08, 0.38, v);
      // Soft pillowy fullness along the temples framing the face
      const templeFullness =
        Math.exp(-Math.pow((Math.abs(fa) - 1.15) / 0.48, 2)) *
        smoothstep(0.2, 0.85, v) *
        0.085;
      // Tuck hairline edge gently inward into the skull at v -> 1 so ZERO gap or white dot ever shows!
      const edgeTuck = smoothstep(0.86, 1.0, v) * 0.085;
      const rScale = 1.08 + wave + templeFullness - edgeTuck;

      const x = Math.sin(phi) * sT * 0.168 * rScale;
      const y = cT * 0.224 * rScale + 0.012;
      const z = Math.cos(phi) * sT * 0.192 * rScale + 0.014;
      capPos.push(x, y, z);
      capUvs.push(u * 2, v * 2);
      capExp.push(0.58 + wave * 16);
    }
  }
  const stride = capLon + 1;
  for (let i = 0; i < capLat; i++) {
    for (let j = 0; j < capLon; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      capIdx.push(a, b, d, b, c, d);
    }
  }
  const capGeo = new BufferGeometry();
  capGeo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(capPos), 3),
  );
  capGeo.setAttribute("uv", new BufferAttribute(new Float32Array(capUvs), 2));
  capGeo.setIndex(capIdx);
  capGeo.computeVertexNormals();
  parts.push(
    bakeCurvaturePatina(capGeo, {
      exposureHint: new Float32Array(capExp),
      curvatureStrength: 2.2,
      verdigrisBias: 0.36,
      heightVerdigrisMaxY: -1,
    }),
  );

  // 2. Plush classical Greek rolled temple waves hugging cleanly from forehead part to rear chignon
  for (const side of [-1, 1] as const) {
    for (let k = 0; k < 3; k++) {
      const yOff = 0.145 - k * 0.032;
      const lock = buildSculptedTube(
        [
          new Vector3(side * 0.008, yOff + 0.025, -0.142 + k * 0.012),
          new Vector3(side * 0.128, yOff - 0.005, -0.102 + k * 0.025),
          new Vector3(side * (0.175 + k * 0.006), yOff - 0.068, 0.025),
          new Vector3(side * 0.125, yOff - 0.095, 0.165),
          new Vector3(side * 0.03, -0.02 + k * 0.015, 0.225),
        ],
        20,
        10,
        (t, ang) => {
          const r =
            (0.038 - k * 0.003) *
            (0.62 + Math.sin(t * Math.PI) * 0.5) *
            (1 + Math.sin(ang * 4 + t * 7) * 0.1);
          return [r, r * 0.8];
        },
        { capStart: true, capEnd: true, verdigrisBias: 0.38 },
      );
      parts.push(lock);
    }
  }

  // 3. Classical sculpted rear chignon knot at back of head (+Z)
  for (let ring = 0; ring < 3; ring++) {
    const rRing = 0.092 - ring * 0.018;
    const zPos = 0.205 + ring * 0.022;
    const braidPts: Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      braidPts.push(
        new Vector3(
          Math.cos(a) * rRing,
          -0.02 + Math.sin(a) * rRing * 0.86,
          zPos + Math.sin(a * 3) * 0.007,
        ),
      );
    }
    parts.push(
      buildSculptedTube(
        braidPts,
        20,
        8,
        (_, ang) => {
          const r = 0.032 * (1 + Math.sin(ang * 3) * 0.1);
          return [r, r];
        },
        { verdigrisBias: 0.42 },
      ),
    );
  }

  // 4. Regal Classical Sunburst Diadem Band + 9 Tapered Sculpted Sun Rays seated snugly in hair!
  const bandPts: Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const a = -1.32 + (i / 20) * 2.64;
    bandPts.push(
      new Vector3(
        Math.sin(a) * 0.184,
        0.155 + Math.cos(a) * 0.048,
        -Math.cos(a) * 0.165 + 0.018,
      ),
    );
  }
  parts.push(
    buildSculptedTube(
      bandPts,
      22,
      10,
      (t) => {
        const taper = 0.65 + Math.sin(t * Math.PI) * 0.45;
        return [0.024 * taper, 0.016 * taper];
      },
      {
        capStart: true,
        capEnd: true,
        exposureFn: () => 0.84,
        verdigrisBias: 0.2,
      },
    ),
  );

  // 9 regal diamond-profile sunburst rays matching the reference silhouette
  const rayCount = 9;
  for (let r = 0; r < rayCount; r++) {
    const frac = (r / (rayCount - 1)) * 2 - 1;
    const ang = frac * 1.15;
    const rayLen = 0.24 - Math.abs(frac) * 0.062;
    const base = new Vector3(
      Math.sin(ang) * 0.178,
      0.16 + Math.cos(ang) * 0.048,
      -Math.cos(ang) * 0.158 + 0.018,
    );
    const dir = new Vector3(
      Math.sin(ang) * 0.94,
      Math.cos(ang) * 0.8 + 0.34,
      -Math.cos(ang) * 0.16,
    ).normalize();
    const mid = base.clone().addScaledVector(dir, rayLen * 0.48);
    const tip = base.clone().addScaledVector(dir, rayLen);
    parts.push(
      buildSculptedTube(
        [base, mid, tip],
        8,
        4,
        (t) => {
          const w = (1 - t) * 0.02 + 0.002;
          return [w, w * 0.58];
        },
        {
          capStart: true,
          capEnd: true,
          exposureFn: (t) => 0.74 + t * 0.24,
          verdigrisBias: 0.18,
        },
      ),
    );
  }

  return mergeColoredGeometries(parts);
}

/* ============================================================================
   2. ANATOMICAL NECK, SHOULDERS, DRAPED CHITON BODICE & SOLIDIFIED KOLPOS OVERFOLD
   ============================================================================ */

/**
 * Single continuous anatomical upper body (`y = 2.04 -> 3.50m`) in classical
 * contrapposto: smooth sculpted neck, clavicles, proud shoulders, feminine bust
 * draped in clinging pleated V-neck Greek chiton fabric & slender empire waist.
 */
function createUpperBodyAndBodiceGeometry(): BufferGeometry {
  const segY = 54;
  const segR = 72;
  const positions: number[] = [];
  const uvs: number[] = [];
  const expHints: number[] = [];
  const indices: number[] = [];

  const gauss = (a: number, b: number, sa: number, sb: number) =>
    Math.exp(-((a * a) / (2 * sa * sa) + (b * b) / (2 * sb * sb)));

  for (let i = 0; i <= segY; i++) {
    const t = i / segY; // 0 = upper hip (2.04), 1 = top of neck inside jaw (3.50)
    const y = 2.04 + t * 1.46;

    // Anatomical cross-section radii (rx = side-to-side, rz = front-to-back)
    let rx: number;
    let rz: number;
    if (t < 0.26) {
      // Upper hip -> slender empire waist (y = 2.04..2.42)
      const u = t / 0.26;
      rx = 0.34 - Math.sin(u * Math.PI * 0.5) * 0.095;
      rz = 0.24 - Math.sin(u * Math.PI * 0.5) * 0.055;
    } else if (t < 0.62) {
      // Waist -> sculpted ribcage & classical bust (y = 2.42..2.94)
      const u = (t - 0.26) / 0.36;
      rx = 0.245 + Math.sin(u * Math.PI * 0.75) * 0.115;
      rz = 0.185 + Math.sin(u * Math.PI * 0.8) * 0.068;
    } else if (t < 0.79) {
      // Upper chest -> sculpted shoulders (y = 2.94..3.19)
      const u = (t - 0.62) / 0.17;
      rx = 0.35 + Math.sin(u * Math.PI * 0.62) * 0.095 - Math.pow(u, 3) * 0.14;
      rz = 0.23 - u * 0.055;
    } else {
      // Trapezius slope -> graceful classical neck (y = 3.19..3.50)
      const u = (t - 0.79) / 0.21;
      const neckEase = smoothstep(0.0, 0.55, u);
      rx = 0.305 * (1 - neckEase) + 0.104 * neckEase;
      rz = 0.175 * (1 - neckEase) + 0.108 * neckEase;
    }

    // Gentle contrapposto thoracic sway
    const swayX = Math.sin(t * Math.PI * 1.1) * 0.032;
    const swayZ = (t - 0.5) * -0.025;

    for (let j = 0; j <= segR; j++) {
      const u = j / segR;
      const phi = u * Math.PI * 2;
      let fa = phi - Math.PI; // 0 = front chest (-Z)
      if (fa > Math.PI) fa -= Math.PI * 2;
      if (fa < -Math.PI) fa += Math.PI * 2;

      let localRx = rx;
      let localRz = rz;
      let exp = 0.62;

      // Sculpted anatomical breasts softly visible beneath clinging Greek chiton (`y ≈ 2.74..2.96`)
      const bustY = y - 2.84;
      const bustL = gauss(fa + 0.42, bustY, 0.34, 0.125);
      const bustR = gauss(fa - 0.42, bustY, 0.34, 0.125);
      const sternumDip = gauss(fa, bustY + 0.01, 0.14, 0.12);
      const bustBump = (bustL + bustR) * 0.088 - sternumDip * 0.022;
      localRz += bustBump;
      exp += (bustL + bustR) * 0.24 - sternumDip * 0.2;

      // Clinging Grecian V-neck chiton drapery folds across bodice (below collarbone y = 3.16)
      const bodiceMask = smoothstep(3.2, 3.04, y) * smoothstep(2.04, 2.16, y);
      // Draped V-neckline opening showing smooth collarbone & throat!
      const vNeckCut =
        smoothstep(2.94 + Math.abs(fa) * 0.22, 3.02 + Math.abs(fa) * 0.22, y) *
        smoothstep(0.95, 0.2, Math.abs(fa));
      const clothFactor = bodiceMask * (1 - vNeckCut);

      if (clothFactor > 0.01) {
        // Refined silky classical Greek chiton folds radiating from shoulder clasps toward waist belt
        const diagFold =
          Math.sin(Math.abs(fa) * 12 - (y - 2.4) * 9.5) * 0.0085 +
          Math.sin(phi * 18 + (y - 2.5) * 6.5) * 0.0038;
        // Subtle gathered V-neckline hem
        const neckTrim =
          gauss(y - (2.98 + Math.abs(fa) * 0.22), 0, 0.025, 1) *
          smoothstep(1.05, 0.25, Math.abs(fa)) *
          0.009;
        localRx += (diagFold + neckTrim) * clothFactor;
        localRz += (diagFold + neckTrim) * clothFactor;
        exp += diagFold * 9.0;
      }

      // Subtle sculpted collarbones (y ≈ 3.18) & sternocleidomastoid neck tendons
      const clavicle =
        gauss(Math.abs(fa) - 0.56, y - 3.16, 0.32, 0.026) * 0.014;
      const throatHollow = gauss(fa, y - 3.16, 0.14, 0.032) * 0.015;
      const neckTendon =
        gauss(Math.abs(fa) - 0.34, y - 3.32, 0.14, 0.095) * 0.008;
      localRz += clavicle - throatHollow + neckTendon;

      // Subtle spinal furrow on back (+Z)
      const backFurrow =
        Math.exp(-Math.pow(phi / 0.22, 2)) * smoothstep(2.2, 3.15, y) * 0.018;
      localRz -= backFurrow;

      const x = Math.sin(phi) * localRx + swayX;
      const z = Math.cos(phi) * localRz + swayZ;
      positions.push(x, y, z);
      uvs.push(u * 2, t * 2);
      expHints.push(clamp01(exp));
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
  return bakeCurvaturePatina(geo, {
    exposureHint: new Float32Array(expHints),
    curvatureStrength: 2.0,
    verdigrisBias: 0.28,
    heightVerdigrisMaxY: -1,
  });
}

/**
 * Solidified double-walled bloused Greek peplos waist overfold (*kolpos*)
 * puffing naturally over the cinched waist belt (`y = 2.02..2.52m`) with deep
 * draped flutes and visible thick cloth hem edge — ZERO paper-thin polygon lip!
 */
function createPeplosKolposOverfoldGeometry(): BufferGeometry {
  const segY = 22;
  const segR = 72;
  const positions: number[] = [];
  const uvs: number[] = [];
  const expHints: number[] = [];
  const indices: number[] = [];

  const evalRing = (t: number, phi: number, innerOffset: number) => {
    // Organic undulating scalloped lower hem height (lower on hips/sides, slightly higher front-left)
    const hemDrop =
      0.44 + Math.sin(phi * 3 - 0.6) * 0.055 + Math.cos(phi * 2 + 0.4) * 0.04;
    const y = 2.5 - (1 - t) * hemDrop;

    // Puffed overfold profile swelling gracefully outward near the hem
    const puff = Math.sin(Math.pow(1 - t, 0.72) * Math.PI * 0.86) * 0.105;
    const baseRx = 0.275 + (1 - t) * 0.135 + puff - innerOffset;
    const baseRz = 0.215 + (1 - t) * 0.105 + puff * 0.85 - innerOffset;

    const foldAmp = 0.046 * (1 - t * 0.72) + 0.008;
    const twist = (1 - t) * 0.32;
    const folds =
      Math.sin(phi * 11 + twist) * foldAmp +
      Math.sin(phi * 17 - twist * 1.4) * foldAmp * 0.42 +
      Math.cos(phi * 7 + 0.8) * foldAmp * 0.35;

    const rx = baseRx + folds;
    const rz = baseRz + folds * 0.88;
    const x = Math.sin(phi) * rx + 0.015;
    const z = Math.cos(phi) * rz - 0.015;
    const exp = clamp01(
      0.56 + (folds / 0.06) * 0.34 - (innerOffset > 0 ? 0.25 : 0),
    );
    return { x, y, z, exp };
  };

  // Layer 0: Outer face; Layer 1: Inner lining offset inward by 2.4cm for true cloth thickness
  const buildShell = (innerOffset: number, flip: boolean) => {
    const baseIdx = positions.length / 3;
    for (let i = 0; i <= segY; i++) {
      const t = i / segY;
      for (let j = 0; j <= segR; j++) {
        const u = j / segR;
        const phi = u * Math.PI * 2;
        const p = evalRing(t, phi, innerOffset);
        positions.push(p.x, p.y, p.z);
        uvs.push(u * 2, t);
        expHints.push(p.exp);
      }
    }
    const stride = segR + 1;
    for (let i = 0; i < segY; i++) {
      for (let j = 0; j < segR; j++) {
        const a = baseIdx + i * stride + j;
        const b = baseIdx + (i + 1) * stride + j;
        const c = baseIdx + (i + 1) * stride + (j + 1);
        const d = baseIdx + i * stride + (j + 1);
        if (flip) indices.push(a, b, d, b, c, d);
        else indices.push(a, d, b, b, d, c);
      }
    }
  };

  buildShell(0, false);
  buildShell(0.026, true);

  // Stitch the thick rolled bottom hem cleanly (row i = 0)
  const stride = segR + 1;
  const innerBase = (segY + 1) * stride;
  for (let j = 0; j < segR; j++) {
    const o0 = j;
    const o1 = j + 1;
    const n0 = innerBase + j;
    const n1 = innerBase + j + 1;
    indices.push(o0, n0, o1, o1, n0, n1);
  }

  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return bakeCurvaturePatina(geo, {
    exposureHint: new Float32Array(expHints),
    curvatureStrength: 3.3,
    verdigrisBias: 0.45,
    heightVerdigrisMaxY: -1,
  });
}

/** Braided empire waist girdle & gathered Greek shoulder drapery caps. */
function createBeltAndShoulderDrapesGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];

  // Cinched double-cord waist girdle right under the bust/waist overfold
  for (const dy of [2.46, 2.51]) {
    const pts: Vector3[] = [];
    for (let i = 0; i <= 28; i++) {
      const phi = (i / 28) * Math.PI * 2;
      pts.push(
        new Vector3(
          Math.sin(phi) * 0.285 + 0.015,
          dy + Math.cos(phi) * 0.015,
          Math.cos(phi) * 0.225 - 0.015,
        ),
      );
    }
    parts.push(
      buildSculptedTube(
        pts,
        32,
        8,
        (_, ang) => {
          const r = 0.025 * (1 + Math.sin(ang * 3) * 0.14);
          return [r, r];
        },
        { exposureFn: () => 0.72, verdigrisBias: 0.34 },
      ),
    );
  }

  // Subtle flush Greek chiton shoulder straps pinned neatly over the trapezius
  // (leaving the sculpted feminine deltoids & bare upper arms clean and anatomical!)
  for (const side of [-1, 1] as const) {
    for (let fold = 0; fold < 2; fold++) {
      const f = fold === 0 ? -0.025 : 0.025;
      const strap = buildSculptedTube(
        [
          new Vector3(side * 0.24, 2.98, -0.175 + f * 0.5),
          new Vector3(side * (0.28 + fold * 0.03), 3.19, -0.04 + f),
          new Vector3(side * (0.29 + fold * 0.03), 3.18, 0.08 + f),
          new Vector3(side * 0.24, 2.96, 0.165 + f * 0.5),
        ],
        14,
        8,
        (t) => {
          const r = 0.022 * (0.65 + Math.sin(t * Math.PI) * 0.45);
          return [r, r * 0.48];
        },
        { capStart: true, capEnd: true, verdigrisBias: 0.34 },
      );
      parts.push(strap);
    }
  }

  return mergeColoredGeometries(parts);
}

/* ============================================================================
   3. HIGH-POLY DEEPLY DRAPED GRECIAN SKIRT, STEPPING LEFT LEG & BARE SCULPTED FEET
   ============================================================================ */

/** Sculpted anatomical bare classical foot with curved arch, heel & 5 sculpted toes! */
function createSculptedBareFootGeometry(
  x: number,
  y: number,
  z: number,
  rotY: number,
  side: -1 | 1,
): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toWorld = (lx: number, ly: number, lz: number) =>
    new Vector3(x + lx * cosR + lz * sinR, y + ly, z - lx * sinR + lz * cosR);

  // Sculpted foot arch + instep + heel (pointing toward -Z!)
  parts.push(
    buildSculptedTube(
      [
        toWorld(0, 0.068, 0.1), // heel
        toWorld(0, 0.062, 0.01), // raised instep arch
        toWorld(0, 0.048, -0.095), // forefoot ball
        toWorld(0, 0.032, -0.175), // toe ridge
      ],
      16,
      14,
      (t, ang) => {
        const w = 0.064 + Math.sin(t * Math.PI) * 0.018;
        const h = 0.056 * (1 - t * 0.46);
        // Flatten sole cleanly against the bronze plinth
        const flat = Math.sin(ang) < 0 ? 0.65 : 1.0;
        return [w, h * flat];
      },
      {
        capStart: true,
        capEnd: true,
        exposureFn: () => 0.74,
        verdigrisBias: 0.42,
      },
    ),
  );

  // 5 sculpted classical toes arrayed naturally across the front forefoot (-Z)
  for (let ti = 0; ti < 5; ti++) {
    // Big toe is always on the inner side (toward x = 0): side=-1 -> inner is +X; side=+1 -> inner is -X
    const innerSign = -side;
    const tx = innerSign * (0.042 - ti * 0.021);
    const len = 0.066 - ti * 0.009;
    const rad = ti === 0 ? 0.018 : 0.0125 - ti * 0.0008;
    parts.push(
      buildSculptedTube(
        [
          toWorld(tx, 0.024, -0.155),
          toWorld(tx, 0.022, -0.155 - len * 0.55),
          toWorld(tx, 0.016, -0.155 - len),
        ],
        8,
        8,
        (t) => [rad * (1 - t * 0.28), rad * 0.84 * (1 - t * 0.25)],
        {
          capStart: true,
          capEnd: true,
          exposureFn: () => 0.76,
          verdigrisBias: 0.4,
        },
      ),
    );
  }

  return mergeColoredGeometries(parts);
}

/**
 * Stepping anatomical left leg (`x < 0`, viewer's right) emerging boldly from
 * the parted drapery + weight-bearing right lower leg + both bare sculpted feet
 * grounded solidly on `y = 0`!
 */
function createSculptedLegsAndFeetGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];

  // Stepping LEFT leg (viewer's right, x < 0): thigh -> sculpted patella knee -> shin/calf -> ankle
  parts.push(
    buildSculptedTube(
      [
        new Vector3(-0.145, 2.02, -0.06), // upper hip joint
        new Vector3(-0.17, 1.56, -0.22), // sculpted anterior thigh pressing forward
        new Vector3(-0.18, 1.16, -0.325), // forward stepping knee (patella!) emerging from drape
        new Vector3(-0.17, 0.64, -0.265), // sculpted shin & gastrocnemius calf
        new Vector3(-0.16, 0.14, -0.24), // slender ankle
        new Vector3(-0.16, 0.055, -0.235), // foot union
      ],
      34,
      22,
      (t, ang) => {
        // Real human leg profile: full thigh -> defined knee -> curved calf -> slim ankle
        const thigh = smoothstep(0.55, 0.0, t) * 0.082;
        const knee = Math.exp(-Math.pow((t - 0.44) / 0.08, 2)) * 0.018;
        const calf = Math.exp(-Math.pow((t - 0.67) / 0.13, 2)) * 0.038;
        const base = 0.075 + thigh + knee + calf;
        // Slight oval front-to-back fullness at calf & thigh
        const rx = base * 0.92;
        const rz = base * (1.04 + Math.cos(ang) * 0.08);
        return [rx, rz];
      },
      {
        capStart: true,
        capEnd: true,
        exposureFn: (t) =>
          0.7 + Math.exp(-Math.pow((t - 0.44) / 0.22, 2)) * 0.26,
        verdigrisBias: 0.26,
      },
    ),
  );

  // Weight-bearing RIGHT lower leg peeking out under the front skirt drape
  parts.push(
    buildSculptedTube(
      [
        new Vector3(0.155, 0.95, 0.01),
        new Vector3(0.16, 0.48, -0.01),
        new Vector3(0.155, 0.07, -0.04),
      ],
      16,
      16,
      (t) => {
        const r = 0.095 - t * 0.026;
        return [r, r * 1.04];
      },
      { capStart: true, capEnd: true, verdigrisBias: 0.44 },
    ),
  );

  // Grounded bare sculpted LEFT foot stepping forward (-Z) & RIGHT foot planted slightly back
  parts.push(createSculptedBareFootGeometry(-0.16, 0.0, -0.275, -0.1, -1));
  parts.push(createSculptedBareFootGeometry(0.155, 0.0, -0.06, 0.16, 1));

  return mergeColoredGeometries(parts);
}

/**
 * High-poly deeply folded Greek drapery skirt (`96 × 58`, DOUBLE-WALLED SOLIDIFIED
 * CLOTH with thick rolled bottom hem!) clinging over her hips & stepping left
 * thigh, parting gracefully to expose her stepping left knee & shin, and flaring
 * into billowing sculptural bronze cloth folds around the plinth!
 */
function createDrapedGrecianSkirtGeometry(): BufferGeometry {
  const segY = 54;
  const segR = 96;
  const positions: number[] = [];
  const uvs: number[] = [];
  const expHints: number[] = [];
  const indices: number[] = [];

  const evalSkirtPoint = (t: number, phi: number, innerOffset: number) => {
    let fa = phi - Math.PI; // 0 = dead front (-Z)
    if (fa > Math.PI) fa -= Math.PI * 2;
    if (fa < -Math.PI) fa += Math.PI * 2;

    // Graceful billowing hem height (higher front-left around stepping shin, lower sweeping sides & back!)
    const leftShinCenter = -0.34; // viewer's right (-X, front -Z)
    const shinDist = Math.abs(fa - leftShinCenter);
    const shinSlitLift =
      Math.exp(-Math.pow(shinDist / 0.44, 2)) * 0.34 +
      Math.exp(-Math.pow((fa - 0.32) / 0.36, 2)) * 0.09;
    const hemWave =
      Math.sin(phi * 5 + 0.4) * 0.042 + Math.cos(phi * 9 - 0.8) * 0.022;
    const hemY = 0.045 + shinSlitLift + hemWave;

    const y = hemY + t * (2.26 - hemY);

    // Classic Neoclassical flared silhouette (billowing hem -> sculpted hips -> cinched waist)
    const flare = Math.pow(1 - t, 1.95) * 0.42;
    const hipCurve = Math.sin(smoothstep(0.45, 0.96, t) * Math.PI) * 0.085;
    let baseRx = 0.28 + (1 - t) * 0.21 + flare * 0.92 + hipCurve - innerOffset;
    let baseRz =
      0.21 + (1 - t) * 0.14 + flare * 0.76 + hipCurve * 0.68 - innerOffset;

    // Tuck cloth cleanly behind the exposed stepping left knee & shin so her sculpted leg steps OUT!
    const kneeExposeMask =
      Math.exp(-Math.pow(shinDist / 0.36, 2)) * smoothstep(0.62, 0.16, t);
    // Clinging thigh swell right ABOVE the knee (`t ≈ 0.58..0.84`)
    const thighPress =
      Math.exp(-Math.pow(shinDist / 0.42, 2)) *
      Math.exp(-Math.pow((t - 0.68) / 0.17, 2)) *
      0.14;

    // Deep multi-frequency Phidian wet-drapery folds + diagonal catenary tension creases!
    const foldAmp =
      (0.088 * (1 - t * 0.58) + 0.016) * (1 - kneeExposeMask * 0.68);
    const swirl = (1 - t) * 0.42;
    const primaryFolds =
      Math.sin(phi * 11 + swirl) * foldAmp +
      Math.sin(phi * 17 - swirl * 1.35 + 0.6) * foldAmp * 0.48 +
      Math.cos(phi * 25 + swirl * 0.8) * foldAmp * 0.18;

    // Sweeping diagonal catenary fold curving from right hip across front toward stepping left knee
    const catenaryWave =
      Math.sin((fa * 2.4 + t * 5.8) * Math.PI * 0.6) *
      smoothstep(1.1, 0.15, Math.abs(fa)) *
      smoothstep(0.25, 0.85, t) *
      0.026;

    // Deep sculpted central valley separating the two legs in front!
    const betweenLegsValley =
      Math.exp(-Math.pow((fa - 0.05) / 0.22, 2)) *
      smoothstep(0.86, 0.12, t) *
      0.135;

    // Sculpted rolled drapery borders flanking the front-left leg opening
    const slitRimRidge =
      (Math.exp(-Math.pow((fa - (leftShinCenter - 0.38)) / 0.11, 2)) +
        Math.exp(-Math.pow((fa - (leftShinCenter + 0.38)) / 0.11, 2))) *
      smoothstep(0.75, 0.08, t) *
      0.068;

    const totalFold =
      primaryFolds + catenaryWave + slitRimRidge - betweenLegsValley;
    baseRx += totalFold;
    baseRz += totalFold * 0.92;

    // Wind-swept rear drapery billow (+Z) + front stepping knee recess
    const rearTrainZ =
      Math.pow(1 - t, 1.55) * 0.26 * smoothstep(1.3, 2.6, Math.abs(fa));
    const frontKneePull = -thighPress + kneeExposeMask * 0.24;

    const x = Math.sin(phi) * baseRx;
    const z = Math.cos(phi) * baseRz + rearTrainZ + frontKneePull;

    const exp = clamp01(
      0.56 +
        (totalFold / 0.1) * 0.38 +
        thighPress * 1.4 -
        (innerOffset > 0 ? 0.34 : 0),
    );
    return { x, y, z, exp };
  };

  const buildShell = (innerOffset: number, flip: boolean) => {
    const baseIdx = positions.length / 3;
    for (let i = 0; i <= segY; i++) {
      const t = i / segY;
      for (let j = 0; j <= segR; j++) {
        const u = j / segR;
        const phi = u * Math.PI * 2;
        const p = evalSkirtPoint(t, phi, innerOffset);
        positions.push(p.x, p.y, p.z);
        uvs.push(u * 3, t * 2);
        expHints.push(p.exp);
      }
    }
    const stride = segR + 1;
    for (let i = 0; i < segY; i++) {
      for (let j = 0; j < segR; j++) {
        const a = baseIdx + i * stride + j;
        const b = baseIdx + (i + 1) * stride + j;
        const c = baseIdx + (i + 1) * stride + (j + 1);
        const d = baseIdx + i * stride + (j + 1);
        if (flip) indices.push(a, b, d, b, c, d);
        else indices.push(a, d, b, b, d, c);
      }
    }
  };

  // Outer drapery + inner cloth lining offset 3.2cm inward for unmistakable thick cast-bronze fabric edges!
  buildShell(0, false);
  buildShell(0.032, true);

  // Stitch thick sculpted bottom cloth hem edge cleanly closed around the entire circumference!
  const stride = segR + 1;
  const innerBase = (segY + 1) * stride;
  for (let j = 0; j < segR; j++) {
    const o0 = j;
    const o1 = j + 1;
    const n0 = innerBase + j;
    const n1 = innerBase + j + 1;
    indices.push(o0, n0, o1, o1, n0, n1);
  }

  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return bakeCurvaturePatina(geo, {
    exposureHint: new Float32Array(expHints),
    curvatureStrength: 3.4,
    verdigrisBias: 0.44,
    heightVerdigrisMaxY: 0.72,
  });
}

/* ============================================================================
   4. ANATOMICAL ARMS, SCULPTED HANDS, LONG HERALD TRUMPET, LAUREL WREATH & HORN
   ============================================================================ */

/**
 * Compact, anatomical sculpted classical hand gripping a trumpet shaft or
 * cradling the laurel wreath cleanly (palm, 4 neatly curled fingers, thumb).
 */
function createSculptedHandGeometry(
  wristPos: Vector3,
  forwardDir: Vector3,
  palmNormal: Vector3,
  gripRadius: number,
  side: -1 | 1,
): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const f = forwardDir.clone().normalize();
  const n = palmNormal.clone().normalize();
  const r = new Vector3().crossVectors(f, n).normalize().multiplyScalar(side);
  const realN = new Vector3().crossVectors(r, f).normalize();

  const localPt = (lx: number, ly: number, lz: number) =>
    wristPos
      .clone()
      .addScaledVector(r, lx)
      .addScaledVector(realN, ly)
      .addScaledVector(f, lz);

  // Smooth anatomical palm & metacarpal arch
  parts.push(
    buildSculptedTube(
      [
        localPt(0, 0, -0.01),
        localPt(0, 0.004, 0.042),
        localPt(0, 0.003, 0.088),
      ],
      10,
      12,
      (t) => [0.039 + Math.sin(t * Math.PI) * 0.01, 0.022 * (1 - t * 0.14)],
      { capStart: true, capEnd: true, exposureFn: () => 0.74 },
    ),
  );

  // 4 curled anatomical fingers wrapping tightly around the grip shaft
  for (let fi = 0; fi < 4; fi++) {
    const fx = -0.031 + fi * 0.0205;
    const fLen = 0.068 + (fi === 1 ? 0.01 : fi === 3 ? -0.012 : 0);
    const gr = gripRadius;
    parts.push(
      buildSculptedTube(
        [
          localPt(fx, 0.002, 0.084),
          localPt(fx, gr * 0.9, 0.084 + fLen * 0.44),
          localPt(fx, gr * 1.72, 0.084 + fLen * 0.16),
          localPt(fx, gr * 1.35, 0.056),
        ],
        10,
        8,
        (t) => {
          const rad = (0.0122 - fi * 0.0005) * (1 - t * 0.22);
          return [rad, rad];
        },
        { capStart: true, capEnd: true, exposureFn: () => 0.76 },
      ),
    );
  }

  // Opposable sculpted thumb tucked neatly across the closed fingers
  parts.push(
    buildSculptedTube(
      [
        localPt(-0.036, 0.01, 0.024),
        localPt(-0.05, grThumb(gripRadius), 0.066),
        localPt(-0.016, gripRadius * 1.55, 0.082),
      ],
      8,
      8,
      (t) => [0.0138 * (1 - t * 0.22), 0.0128 * (1 - t * 0.22)],
      { capStart: true, capEnd: true, exposureFn: () => 0.78 },
    ),
  );

  return mergeColoredGeometries(parts);
}

function grThumb(gripRadius: number): number {
  return gripRadius * 1.05;
}

/**
 * Raised sculpted LEFT arm (viewer's right, `x < 0`) with true straight-bone
 * humerus + elbow + forearm anatomy holding the tall neoclassical herald trumpet
 * (`kèn dài giơ cao`), plus gracefully bent RIGHT arm (viewer's left, `x > 0`)
 * cradling the lush flat-leaf laurel wreath & neatly tucked curved horn!
 */
function createArmsAndAttributesGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];

  // ------------------------------------------------------------------
  // A. RAISED LEFT ARM (x < 0, viewer's right) -> true 2-bone humerus + forearm
  // ------------------------------------------------------------------
  const leftHandPos = new Vector3(-0.63, 4.1, -0.15);
  parts.push(
    buildSculptedTube(
      [
        new Vector3(-0.33, 3.16, -0.01), // smooth shoulder joint tucked into torso
        new Vector3(-0.46, 3.2, -0.03), // sculpted bare feminine deltoid
        new Vector3(-0.62, 3.31, -0.07), // straight anatomical humerus / bicep
        new Vector3(-0.74, 3.43, -0.1), // crisp anatomical bent elbow
        new Vector3(-0.76, 3.55, -0.12), // upper forearm right past elbow
        new Vector3(-0.7, 3.84, -0.14), // straight anatomical forearm taper
        leftHandPos, // slender wrist entering closed fist
      ],
      40,
      22,
      (t, ang) => {
        const deltoid = Math.exp(-Math.pow((t - 0.14) / 0.14, 2)) * 0.028;
        const bicep = Math.exp(-Math.pow((t - 0.32) / 0.13, 2)) * 0.01;
        const elbow = Math.exp(-Math.pow((t - 0.5) / 0.07, 2)) * 0.008;
        const forearm = Math.exp(-Math.pow((t - 0.68) / 0.14, 2)) * 0.015;
        const base = 0.088 - t * 0.039 + deltoid + bicep + elbow + forearm;
        return [base, base * (0.95 + Math.sin(ang) * 0.04)];
      },
      {
        capStart: true,
        capEnd: true,
        exposureFn: (t) => 0.68 + t * 0.16,
        verdigrisBias: 0.24,
      },
    ),
  );

  // Sculpted LEFT hand closed firmly around the herald trumpet shaft
  parts.push(
    createSculptedHandGeometry(
      leftHandPos,
      new Vector3(0.18, 0.97, -0.12),
      new Vector3(-0.62, 0.18, -0.76),
      0.022,
      -1,
    ),
  );

  // LONG NEOCLASSICAL HERALD TRUMPET passing squarely through her raised left grip!
  const trumpetProfile = [
    new Vector2(0.004, -0.78), // mouthpiece tip
    new Vector2(0.026, -0.77), // mouthpiece cup rim
    new Vector2(0.015, -0.73),
    new Vector2(0.017, -0.35), // slender lower tube
    new Vector2(0.025, -0.33), // decorative grip boss ring
    new Vector2(0.02, -0.31),
    new Vector2(0.024, 0.12), // mid shaft
    new Vector2(0.032, 0.14), // upper turned collar ring
    new Vector2(0.026, 0.16),
    new Vector2(0.04, 0.44), // graceful bell throat flare
    new Vector2(0.086, 0.62),
    new Vector2(0.162, 0.74), // wide flared classical trumpet bell
    new Vector2(0.176, 0.765), // rolled outer bronze bell rim
    new Vector2(0.156, 0.77),
    new Vector2(0.07, 0.61), // hollowed dark bell interior
    new Vector2(0.012, 0.4),
  ];
  const trumpetGeo = new LatheGeometry(trumpetProfile, 26);
  trumpetGeo.rotateZ(0.14);
  trumpetGeo.rotateX(-0.07);
  trumpetGeo.translate(-0.62, 4.21, -0.18);
  trumpetGeo.computeVertexNormals();
  parts.push(
    bakeCurvaturePatina(trumpetGeo, {
      baseExposure: 0.74,
      curvatureStrength: 2.2,
      verdigrisBias: 0.24,
      heightVerdigrisMaxY: -1,
    }),
  );

  // ------------------------------------------------------------------
  // B. BENT RIGHT ARM (x > 0, viewer's left) -> cradling laurel wreath & tucked horn
  // ------------------------------------------------------------------
  const rightHandPos = new Vector3(0.21, 2.79, -0.33);
  parts.push(
    buildSculptedTube(
      [
        new Vector3(0.33, 3.16, -0.01), // smooth right shoulder joint
        new Vector3(0.46, 3.1, -0.02), // sculpted bare deltoid
        new Vector3(0.58, 2.88, -0.05), // straight upper arm descending
        new Vector3(0.62, 2.74, -0.11), // crisp natural elbow bend
        new Vector3(0.56, 2.71, -0.22), // upper forearm pivoting across front
        new Vector3(0.38, 2.75, -0.31), // graceful forearm sweep
        rightHandPos, // slender wrist cradling laurel wreath
      ],
      40,
      22,
      (t, ang) => {
        const deltoid = Math.exp(-Math.pow((t - 0.14) / 0.14, 2)) * 0.026;
        const elbow = Math.exp(-Math.pow((t - 0.5) / 0.08, 2)) * 0.008;
        const forearm = Math.exp(-Math.pow((t - 0.68) / 0.15, 2)) * 0.014;
        const base = 0.086 - t * 0.036 + deltoid + elbow + forearm;
        return [base, base * (0.95 + Math.cos(ang) * 0.04)];
      },
      {
        capStart: true,
        capEnd: true,
        exposureFn: (t) => 0.68 + Math.sin(t * Math.PI) * 0.14,
        verdigrisBias: 0.26,
      },
    ),
  );

  // Sculpted RIGHT hand cradling the lower arc of the laurel wreath
  parts.push(
    createSculptedHandGeometry(
      rightHandPos,
      new Vector3(-0.92, 0.28, -0.22),
      new Vector3(0.1, 0.52, -0.84),
      0.028,
      1,
    ),
  );

  // SCULPTED CLASSICAL LAUREL WREATH (`vòng nguyệt quế`) with lush flat overlapping bay leaves!
  const wreathCenter = new Vector3(0.18, 2.98, -0.36);
  const wreathRx = 0.245;
  const wreathRy = 0.255;
  const wreathTiltY = 0.34;
  const wreathTiltX = -0.16;

  const wreathPt = (ang: number, rScale = 1, zOff = 0) => {
    const lx = Math.cos(ang) * wreathRx * rScale;
    const ly = Math.sin(ang) * wreathRy * rScale;
    const y1 = ly * Math.cos(wreathTiltX) - zOff * Math.sin(wreathTiltX);
    const z1 = ly * Math.sin(wreathTiltX) + zOff * Math.cos(wreathTiltX);
    const x2 = lx * Math.cos(wreathTiltY) + z1 * Math.sin(wreathTiltY);
    const z2 = -lx * Math.sin(wreathTiltY) + z1 * Math.cos(wreathTiltY);
    return new Vector3(
      wreathCenter.x + x2,
      wreathCenter.y + y1,
      wreathCenter.z + z2,
    );
  };

  // Braided stem hoop
  const stemPts: Vector3[] = [];
  for (let i = 0; i <= 32; i++) {
    stemPts.push(wreathPt((i / 32) * Math.PI * 2));
  }
  parts.push(
    buildSculptedTube(stemPts, 36, 8, () => [0.021, 0.021], {
      exposureFn: () => 0.64,
      verdigrisBias: 0.36,
    }),
  );

  // 44 broad, flat overlapping classical bay-laurel leaves pressed tightly along the ring
  const leafPairs = 22;
  for (let i = 0; i < leafPairs; i++) {
    const a = (i / leafPairs) * Math.PI * 2;
    const pBase = wreathPt(a);
    const pNext = wreathPt(a + 0.26);
    const tan = pNext.clone().sub(pBase).normalize();
    const out = pBase.clone().sub(wreathCenter).normalize();
    const face = new Vector3().crossVectors(tan, out).normalize();

    for (const sideSign of [-1, 1] as const) {
      const leafDir = tan
        .clone()
        .multiplyScalar(0.98)
        .addScaledVector(out, sideSign * 0.11)
        .addScaledVector(face, -0.08)
        .normalize();
      const l0 = pBase.clone();
      const l1 = pBase.clone().addScaledVector(leafDir, 0.045);
      const l2 = pBase.clone().addScaledVector(leafDir, 0.086);
      parts.push(
        buildSculptedTube(
          [l0, l1, l2],
          5,
          6,
          (t) => {
            const w = Math.sin(t * Math.PI) * 0.028 + 0.004;
            return [w, w * 0.26];
          },
          {
            capStart: true,
            capEnd: true,
            exposureFn: (t) => 0.68 + Math.sin(t * Math.PI) * 0.24,
            verdigrisBias: 0.28,
          },
        ),
      );
    }
  }

  // Compact curved classical herald horn tucked cleanly below/behind her right elbow
  // (keeps the shoulder & draped chest silhouette clean and uncluttered!)
  const hornSpine = [
    new Vector3(0.32, 2.74, -0.14),
    new Vector3(0.5, 2.77, -0.14),
    new Vector3(0.64, 2.84, -0.11),
    new Vector3(0.74, 2.91, -0.07),
  ];
  parts.push(
    buildSculptedTube(
      hornSpine,
      18,
      16,
      (t) => {
        const r = 0.018 + Math.pow(t, 2.5) * 0.095;
        return [r, r];
      },
      {
        capStart: true,
        capEnd: true,
        exposureFn: (t) => (t > 0.94 ? 0.22 : 0.68 + t * 0.2),
        verdigrisBias: 0.28,
      },
    ),
  );
  // Rolled bronze lip ring framing the horn bell mouth cleanly
  const bellPts: Vector3[] = [];
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    bellPts.push(
      new Vector3(
        0.744 - Math.cos(a) * 0.044,
        2.91 + Math.cos(a) * 0.095,
        -0.07 + Math.sin(a) * 0.106,
      ),
    );
  }
  parts.push(
    buildSculptedTube(bellPts, 20, 8, () => [0.013, 0.013], {
      exposureFn: () => 0.86,
      verdigrisBias: 0.2,
    }),
  );

  return mergeColoredGeometries(parts);
}

/* ============================================================================
   5. MONUMENTAL 3-TIER INDIVIDUALLY SCULPTED FEATHERED ANGEL WINGS
      (124 individual 3D sculpted bronze feathers across both wings — ZERO flat slabs!)
   ============================================================================ */

/**
 * Builds one complete sculpted 3D bronze feather (`front + back curved vane
 * surfaces`, raised central rachis quill shaft, subtle diagonal barb ridges,
 * cupped cross-section, gentle natural lengthwise arch & tapered notched tip!).
 */
function createSculptedFeatherGeometry(
  root: Vector3,
  dir: Vector3,
  upAxis: Vector3,
  length: number,
  width: number,
  thickness: number,
  archDrop: number,
  twistRad: number,
  exposureBase: number,
): BufferGeometry {
  const segL = 10;
  const segW = 6; // across feather vane (-1 .. +1)
  const positions: number[] = [];
  const uvs: number[] = [];
  const expHints: number[] = [];
  const indices: number[] = [];

  const fwd = dir.clone().normalize();
  const sideV = new Vector3().crossVectors(fwd, upAxis).normalize();
  const normV = new Vector3().crossVectors(sideV, fwd).normalize();

  const buildFace = (faceSign: -1 | 1) => {
    const baseIdx = positions.length / 3;
    for (let i = 0; i <= segL; i++) {
      const u = i / segL; // 0 = feather quill root, 1 = tapered tip
      // Natural asymmetric aerodynamic feather silhouette (narrow quill -> lush vane -> tapered rounded tip)
      const vaneWidth =
        Math.sin(Math.pow(u, 0.62) * Math.PI) * width * (0.85 + (1 - u) * 0.18);
      // Graceful natural feather arch along length
      const arch = Math.sin(u * Math.PI) * archDrop;
      // Subtle aerodynamic twist along blade
      const tw = u * twistRad;
      const cTw = Math.cos(tw);
      const sTw = Math.sin(tw);
      const localS = sideV
        .clone()
        .multiplyScalar(cTw)
        .addScaledVector(normV, sTw);
      const localN = normV
        .clone()
        .multiplyScalar(cTw)
        .addScaledVector(sideV, -sTw);

      // Subtle classical feather notch near outer third
      const notch =
        u > 0.66 && u < 0.78
          ? 1 - Math.sin(((u - 0.66) / 0.12) * Math.PI) * 0.16
          : 1;

      for (let j = 0; j <= segW; j++) {
        const wNorm = (j / segW) * 2 - 1; // -1 .. +1
        const absW = Math.abs(wNorm);
        // Asymmetric feather vane: slightly wider on trailing side
        const asym = wNorm > 0 ? 1.08 : 0.92;
        const spanW = wNorm * vaneWidth * asym * notch * 0.5;

        // Raised central rachis (quill ridge) + gentle cupped vane + carved barb ripples!
        const quillRidge =
          Math.exp(-Math.pow(absW / 0.16, 2)) * thickness * 1.15;
        const vaneCup = (1 - absW * absW) * thickness * 0.65;
        const barbGroove =
          Math.sin((u * 14 - absW * 3.5) * Math.PI) *
          0.004 *
          (1 - absW * 0.5) *
          smoothstep(0.08, 0.3, u);

        const halfT = Math.max(
          0.002,
          (quillRidge + vaneCup) * (1 - u * 0.55) + barbGroove,
        );
        // Subtle front-back cupping camber
        const cupArch = -absW * absW * width * 0.085;

        const px =
          root.x +
          fwd.x * (u * length) +
          localS.x * spanW +
          localN.x * (arch + cupArch + faceSign * halfT);
        const py =
          root.y +
          fwd.y * (u * length) +
          localS.y * spanW +
          localN.y * (arch + cupArch + faceSign * halfT);
        const pz =
          root.z +
          fwd.z * (u * length) +
          localS.z * spanW +
          localN.z * (arch + cupArch + faceSign * halfT);

        positions.push(px, py, pz);
        uvs.push(j / segW, u);

        // Central quill spine & sunlit upper half catch warm burnished gold-bronze; root & edges darken!
        const quillGlow = Math.exp(-Math.pow(absW / 0.24, 2)) * 0.22;
        const rootShadow = smoothstep(0.0, 0.36, u) * 0.26;
        const edgeShade = (1 - absW * 0.26) * 0.12;
        expHints.push(
          clamp01(exposureBase + quillGlow + rootShadow + edgeShade),
        );
      }
    }

    const stride = segW + 1;
    for (let i = 0; i < segL; i++) {
      for (let j = 0; j < segW; j++) {
        const a = baseIdx + i * stride + j;
        const b = baseIdx + (i + 1) * stride + j;
        const c = baseIdx + (i + 1) * stride + (j + 1);
        const d = baseIdx + i * stride + (j + 1);
        if (faceSign > 0) {
          indices.push(a, d, b, b, d, c);
        } else {
          indices.push(a, b, d, b, c, d);
        }
      }
    }
  };

  buildFace(1);
  buildFace(-1);

  // Stitch outer left & right vane rims cleanly so feathers have solid metallic silhouette edges
  const stride = segW + 1;
  const backOffset = (segL + 1) * stride;
  for (let i = 0; i < segL; i++) {
    // Left edge (j = 0)
    const fl0 = i * stride;
    const fl1 = (i + 1) * stride;
    const bl0 = backOffset + fl0;
    const bl1 = backOffset + fl1;
    indices.push(fl0, fl1, bl0, fl1, bl1, bl0);
    // Right edge (j = segW)
    const fr0 = i * stride + segW;
    const fr1 = (i + 1) * stride + segW;
    const br0 = backOffset + fr0;
    const br1 = backOffset + fr1;
    indices.push(fr0, br0, fr1, fr1, br0, br1);
  }

  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return bakeCurvaturePatina(geo, {
    exposureHint: new Float32Array(expHints),
    curvatureStrength: 2.8,
    verdigrisBias: 0.42,
    heightVerdigrisMaxY: -1,
  });
}

/**
 * Builds one monumental multi-tiered sculpted bronze angel wing (`side = -1 | 1`)
 * matching Image 2's sweeping eagle-angel span:
 * - Sculpted anatomical leading wing-bone arch rooted cleanly into shoulder blade
 * - Tier 1 (Upper Coverts): 24 plush overlapping short shoulder feathers (front + back)
 * - Tier 2 (Middle Secondary Coverts): 20 sculpted fan-arranged mid feathers
 * - Tier 3 (Primary & Secondary Flight Feathers): 18 long individually separated 3D
 *   feathers with raised rachis quills & sunlit open sky gaps between the outer pinions!
 */
function createMultiTierSculptedWingGeometry(side: -1 | 1): BufferGeometry {
  const parts: BufferGeometry[] = [];

  // Anatomical wing arch curve sweeping out & soaring upward from shoulder blade (`z ≈ +0.18`)
  const archCurve = new CatmullRomCurve3([
    new Vector3(side * 0.2, 3.02, 0.18), // scapular shoulder attachment
    new Vector3(side * 0.56, 3.22, 0.26), // humerus rising
    new Vector3(side * 1.06, 3.52, 0.38), // wing wrist arch apex
    new Vector3(side * 1.56, 3.74, 0.5), // outer metacarpal sweep
    new Vector3(side * 1.98, 3.92, 0.62), // pinion tip anchor
  ]);

  // 1. Solid sculpted anatomical leading wing-arch armature (tucked seamlessly beneath coverts)
  parts.push(
    buildSculptedTube(
      archCurve.getPoints(12),
      22,
      12,
      (t) => {
        const r = 0.115 * (1 - t * 0.68) + 0.025;
        return [r * 0.85, r * 1.15];
      },
      {
        capStart: true,
        capEnd: true,
        exposureFn: (t) => 0.42 + t * 0.22,
        verdigrisBias: 0.54,
      },
    ),
  );

  // Secondary lower scapular wing body pad giving natural feathered depth where rows overlap
  const innerCurve = new CatmullRomCurve3([
    new Vector3(side * 0.22, 2.86, 0.22),
    new Vector3(side * 0.62, 2.94, 0.34),
    new Vector3(side * 1.08, 3.16, 0.46),
    new Vector3(side * 1.48, 3.38, 0.56),
  ]);
  parts.push(
    buildSculptedTube(
      innerCurve.getPoints(10),
      16,
      10,
      (t) => {
        const r = 0.095 * (1 - t * 0.62) + 0.022;
        return [r * 0.72, r * 1.05];
      },
      {
        capStart: true,
        capEnd: true,
        exposureFn: () => 0.36,
        verdigrisBias: 0.58,
      },
    ),
  );

  const forwardNormal = new Vector3(0, 0.12, -1).normalize();

  // ------------------------------------------------------------------
  // TIER 3 — 18 LONG OUTER PRIMARY & SECONDARY FLIGHT PINIONS
  // (Splayed with crisp open sky gaps between the soaring outer feather tips!)
  // ------------------------------------------------------------------
  const primaryCount = 18;
  for (let i = 0; i < primaryCount; i++) {
    const f = i / (primaryCount - 1); // 0 = innermost lower tertial, 1 = highest soaring outer pinion!
    // Root anchor runs from inner lower shoulder along the sweeping arch to outer pinion tip
    const rootT = Math.min(1, Math.pow(f, 0.86) * 0.96 + 0.04);
    const root = archCurve.getPointAt(rootT);
    // Offset inner flight feathers slightly lower along the wing belly
    root.y -= (1 - f) * 0.42;
    root.z += 0.075 + (1 - f) * 0.05;

    // Fan angle: from downward-inward tertials (-74°) sweeping broadly outward to soaring primaries (+28°)!
    const fanAng = -1.28 + Math.pow(f, 0.92) * 1.76;
    const sweepBack = 0.22 + f * 0.24;
    const dir = new Vector3(
      side * Math.cos(fanAng),
      Math.sin(fanAng),
      sweepBack,
    ).normalize();

    // Majestic authentic eagle-wing length envelope:
    // longest dramatic primary flight pinions near f = 0.68..0.94 (~1.38m -> 1.52m!), gracefully tapering at top & bottom
    const lenEnvelope =
      0.86 +
      Math.sin(Math.pow(f, 0.78) * Math.PI * 0.88) * 0.64 +
      (f > 0.72 ? (f - 0.72) * 0.28 : 0);
    // Crisp width slightly narrower on outer primaries so natural blue-sky air gaps separate the fingered tips!
    const fWidth = 0.205 - f * 0.048;
    const fThick = 0.026 - f * 0.006;
    const archDrop = 0.075 + f * 0.055;
    const twist = side * (0.14 - f * 0.08);

    parts.push(
      createSculptedFeatherGeometry(
        root,
        dir,
        forwardNormal,
        lenEnvelope,
        fWidth,
        fThick,
        archDrop,
        twist,
        0.48 + f * 0.14,
      ),
    );
  }

  // ------------------------------------------------------------------
  // TIER 2 — 20 OVERLAPPING MIDDLE SECONDARY COVERTS (Front & Rear Sculpted Layers)
  // ------------------------------------------------------------------
  const midCount = 20;
  for (let i = 0; i < midCount; i++) {
    const f = i / (midCount - 1);
    const rootT = 0.03 + f * 0.9;
    const root = archCurve.getPointAt(rootT);
    root.y -= (1 - f) * 0.16;
    // Layered cleanly just in front (-Z) of the flight feathers so overlapping tiers catch crisp cast shadows!
    root.z -= 0.015;

    const fanAng = -1.16 + Math.pow(f, 0.94) * 1.62;
    const dir = new Vector3(
      side * Math.cos(fanAng),
      Math.sin(fanAng),
      0.19 + f * 0.2,
    ).normalize();

    const len = 0.56 + Math.sin(f * Math.PI * 0.9) * 0.34;
    const width = 0.185 - f * 0.032;

    parts.push(
      createSculptedFeatherGeometry(
        root,
        dir,
        forwardNormal,
        len,
        width,
        0.026,
        0.055,
        side * 0.1,
        0.54 + f * 0.12,
      ),
    );

    // Matching rear-side middle coverts on alternate steps so back view of the statue is equally museum-grade!
    if (i % 2 === 0) {
      const backRoot = root.clone();
      backRoot.z += 0.145;
      parts.push(
        createSculptedFeatherGeometry(
          backRoot,
          dir,
          forwardNormal,
          len * 0.94,
          width * 1.05,
          0.024,
          -0.045,
          side * -0.08,
          0.46 + f * 0.1,
        ),
      );
    }
  }

  // ------------------------------------------------------------------
  // TIER 1 — 24 PLUSH UPPER SHOULDER / MARGINAL COVERTS ALONG WING CREST
  // ------------------------------------------------------------------
  const upperCount = 16;
  for (let i = 0; i < upperCount; i++) {
    const f = i / (upperCount - 1);
    const rootT = 0.02 + f * 0.84;
    const root = archCurve.getPointAt(rootT);
    root.y += 0.045;
    root.z -= 0.055;

    const fanAng = -0.95 + f * 1.38;
    const dir = new Vector3(
      side * Math.cos(fanAng),
      Math.sin(fanAng),
      0.16 + f * 0.16,
    ).normalize();

    const len = 0.34 + Math.sin(f * Math.PI * 0.85) * 0.18;
    parts.push(
      createSculptedFeatherGeometry(
        root,
        dir,
        forwardNormal,
        len,
        0.155 - f * 0.024,
        0.025,
        0.038,
        side * 0.06,
        0.6 + f * 0.12,
      ),
    );

    // Rear upper coverts for full 360° sculptural completeness
    if (i % 2 === 1) {
      const backRoot = root.clone();
      backRoot.z += 0.18;
      parts.push(
        createSculptedFeatherGeometry(
          backRoot,
          dir,
          forwardNormal,
          len * 0.92,
          0.16,
          0.024,
          -0.035,
          side * -0.05,
          0.5 + f * 0.1,
        ),
      );
    }
  }

  return mergeColoredGeometries(parts);
}

/* ============================================================================
   6. DOMED CAST-BRONZE STATUE BASE PLINTH & SCULPTED HEM-SCROLL ACCENT
   ============================================================================ */

function createBronzePlinthBaseGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];

  // Stepped classical bronze domed base collar solidly grounding both bare feet & flowing gown hem
  const profile = [
    new Vector2(0.01, -0.22),
    new Vector2(0.98, -0.22),
    new Vector2(1.01, -0.17),
    new Vector2(0.96, -0.12),
    new Vector2(0.92, -0.05),
    new Vector2(0.84, 0.008),
    new Vector2(0.62, 0.032),
    new Vector2(0.01, 0.038),
  ];
  const baseGeo = new LatheGeometry(profile, 40);
  baseGeo.computeVertexNormals();
  parts.push(
    bakeCurvaturePatina(baseGeo, {
      baseExposure: 0.52,
      curvatureStrength: 2.2,
      verdigrisBias: 0.72,
      heightVerdigrisMaxY: 0.04,
    }),
  );

  // Subtle decorative bronze scroll & rolled fabric volute resting near her rear-left hem (like Image 2)
  parts.push(
    buildSculptedTube(
      [
        new Vector3(-0.32, 0.06, 0.12),
        new Vector3(-0.48, 0.11, -0.06),
        new Vector3(-0.54, 0.085, -0.22),
        new Vector3(-0.44, 0.055, -0.32),
      ],
      14,
      10,
      (t) => [0.055 * (1 - t * 0.35), 0.048 * (1 - t * 0.3)],
      {
        capStart: true,
        capEnd: true,
        exposureFn: () => 0.54,
        verdigrisBias: 0.65,
      },
    ),
  );

  return mergeColoredGeometries(parts);
}

/* ============================================================================
   PUBLIC FACTORY: ASSEMBLE COMPLETE MUSEUM-GRADE LA VICTOIRE SCULPTURE
   ============================================================================ */

export interface LaVictoireSculptureAssets {
  statueGeo: BufferGeometry;

  bronzeMat: MeshStandardMaterial;

  dispose: () => void;
}

/**
 * Assembles the complete high-poly Neoclassical Aged-Bronze *La Victoire*
 * sculpture into a single unified draw-call BufferGeometry with per-vertex
 * curvature & verdigris patina baking and matched cast-bronze PBR maps.
 */
export function createLaVictoireSculptureAssets(
  night: boolean,
): LaVictoireSculptureAssets {
  const pbr = createAgedBronzePBRTextures(night);
  const bronzeMat = createAgedBronzeMaterial(pbr, night, true);

  // Position the sculpted classical head + wavy hair + 9-ray crown cleanly atop the neck
  // Angled gently downward (`-0.07 rad`) toward viewers standing on the plaza below!
  const head = createClassicalHeadGeometry();
  const hairCrown = createHairAndSunburstCrownGeometry();
  const headUnit = mergeColoredGeometries([head, hairCrown]);
  headUnit.rotateX(-0.07);
  headUnit.rotateY(-0.03);
  headUnit.translate(-0.006, 3.63, -0.02);

  const statueGeo = mergeColoredGeometries([
    createBronzePlinthBaseGeometry(),
    createSculptedLegsAndFeetGeometry(),
    createDrapedGrecianSkirtGeometry(),
    createUpperBodyAndBodiceGeometry(),
    createPeplosKolposOverfoldGeometry(),
    createBeltAndShoulderDrapesGeometry(),
    createArmsAndAttributesGeometry(),
    createMultiTierSculptedWingGeometry(-1), // Statue's Left Wing (viewer's right)
    createMultiTierSculptedWingGeometry(1), // Statue's Right Wing (viewer's left)
    headUnit,
  ]);

  return {
    statueGeo,
    bronzeMat,
    dispose: () => {
      statueGeo.dispose();
      bronzeMat.dispose();
      pbr.dispose();
    },
  };
}
