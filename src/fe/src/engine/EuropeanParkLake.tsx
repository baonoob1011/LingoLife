import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  RingGeometry,
  SRGBColorSpace,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Group,
  type Material,
  type Mesh,
} from "three";
import type { CathedralTextureSet } from "./cathedralTextures";
import {
  EUROPEAN_PARK_BOUNDS,
  EUROPEAN_PARK_LOCAL_BOUNDS,
} from "./southExtension";
import { parkLakeBatch, parkSpatialCellSize } from "./parkOptimizationFlags";
import { localPlayerRuntime } from "./multiplayerRuntime";
import { StaticMeshBatcher } from "./spatial/StaticMeshBatcher";
import { partitionSpatialInstances } from "./spatial/SpatialInstancePartition";
import {
  registerStaticWorldObject,
  unregisterStaticWorldObject,
} from "./spatial/VisibilityRegistry";

const { centerX, centerZ, lakeRx, lakeRz, bridgeHalfSpan, bridgePeakY } =
  EUROPEAN_PARK_LOCAL_BOUNDS;

const LAKE_BED_Y = 0.042;
const WATER_BASE_Y = 0.21;
const WATER_SHIMMER_Y = 0.22;

const REED_BLADES = [
  [0, 0, 0.2, 1.02],
  [-0.12, 0.07, 0.85, 0.86],
  [0.11, -0.08, 1.5, 1.08],
  [0.14, 0.06, 2.2, 0.8],
  [-0.08, -0.11, 2.9, 0.94],
  [0.05, 0.12, 3.6, 0.74],
  [-0.14, -0.02, 4.2, 0.88],
  [0.08, 0.04, 4.9, 0.96],
  [-0.04, 0.08, 5.6, 0.82],
  [0.1, -0.02, 0.5, 0.72],
] as const;

interface ReedBlade {
  x: number;

  z: number;

  yaw: number;

  heightScale: number;
}

function ReedChunk({
  chunkKey,
  blades,
  geometry,
  material,
}: {
  chunkKey: string;
  blades: readonly ReedBlade[];
  geometry: BufferGeometry;
  material: Material;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const matrix = new Matrix4();
    const scale = new Vector3();
    for (let i = 0; i < blades.length; i++) {
      const blade = blades[i];
      matrix
        .makeRotationY(blade.yaw)
        .scale(scale.set(1, blade.heightScale, 1))
        .setPosition(blade.x, 0.15, blade.z);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    const id = `park:reed:${chunkKey}`;
    registerStaticWorldObject(id, mesh, "foliage", { shadowCaster: false });
    return () => unregisterStaticWorldObject(id);
  }, [blades, chunkKey]);
  return <instancedMesh ref={ref} args={[geometry, material, blades.length]} />;
}

function LotusPetals({
  geometry,
  material,
}: {
  geometry: BufferGeometry;
  material: Material;
}) {
  const petals = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = petals.current;
    if (!mesh) return;
    const yaw = new Matrix4();
    const pitch = new Matrix4();
    const scale = new Matrix4();
    const transform = new Matrix4();
    const tiers = [
      { angle: 0, pitch: 0.2, scale: [1, 1, 1] },
      { angle: Math.PI / 8, pitch: -0.18, scale: [0.88, 0.94, 0.88] },
      { angle: Math.PI / 16, pitch: -0.56, scale: [0.68, 0.84, 0.68] },
    ] as const;
    for (let tier = 0; tier < tiers.length; tier++) {
      const part = tiers[tier];
      pitch.makeRotationX(part.pitch);
      scale.makeScale(part.scale[0], part.scale[1], part.scale[2]);
      for (let petal = 0; petal < 8; petal++) {
        yaw.makeRotationY((petal / 8) * Math.PI * 2 + part.angle);
        transform.copy(yaw).multiply(pitch).multiply(scale);
        mesh.setMatrixAt(tier * 8 + petal, transform);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);

  return (
    <instancedMesh
      ref={petals}
      args={[geometry, material, 24]}
      dispose={null}
    />
  );
}

/**
 * Exact arch height formula matching `europeanParkBridgeY` in southExtension.ts.
 * At the inner water edge (`|z| = 5.15m`), height is `0.35m` — cleanly 14cm
 * above the `0.21m` lake water surface so water NEVER floods the bridge deck.
 */
function bridgeArchY(localZ: number): number {
  const dz = Math.abs(localZ);
  if (dz >= bridgeHalfSpan) return 0;
  const u = dz / bridgeHalfSpan;
  return bridgePeakY * Math.pow(Math.cos((u * Math.PI) / 2), 0.78);
}

/** Builds a smooth half-elliptical carved stone quay retaining wall (west or east side). */
function createHalfQuayWallGeometry(
  side: -1 | 1,
  innerRx: number,
  innerRz: number,
  outerRx: number,
  outerRz: number,
  height: number,
  bridgeCutX = 1.4,
): ExtrudeGeometry {
  const bridgeHalfAng = Math.asin(Math.min(0.95, bridgeCutX / innerRx));
  const steps = 42;
  const shape = new Shape();

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang =
      side === 1
        ? -Math.PI / 2 + bridgeHalfAng + t * (Math.PI - 2 * bridgeHalfAng)
        : Math.PI / 2 + bridgeHalfAng + t * (Math.PI - 2 * bridgeHalfAng);
    const x = Math.cos(ang) * outerRx;
    const y = Math.sin(ang) * outerRz;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const ang =
      side === 1
        ? -Math.PI / 2 + bridgeHalfAng + t * (Math.PI - 2 * bridgeHalfAng)
        : Math.PI / 2 + bridgeHalfAng + t * (Math.PI - 2 * bridgeHalfAng);
    const x = Math.cos(ang) * innerRx;
    const y = Math.sin(ang) * innerRz;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.024,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the curved Venetian arched stone spandrel side wall with a WIDE-OPEN
 * hollow vaulted tunnel underneath (`z ∈ [-4.35, +4.35]`, arch crown `y = 1.08m`,
 * ~0.87m clear open height above the `0.21m` water surface!) so both basins
 * connect visually and Koi swim freely underneath the bridge!
 */
function createBridgeArchSideWallGeometry(thickness: number): ExtrudeGeometry {
  const archSpan = 4.35;
  const archCrownY = 1.08;
  const shape = new Shape();
  const steps = 28;
  // 1. Top deck arch profile: left (-bridgeHalfSpan) -> right (+bridgeHalfSpan)
  for (let i = 0; i <= steps; i++) {
    const z = -bridgeHalfSpan + (i / steps) * (bridgeHalfSpan * 2);
    const y = bridgeArchY(z) + 0.06;
    if (i === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  }
  // 2. Right abutment down into lakebed, then step inward to right arch foot (+archSpan)
  shape.lineTo(bridgeHalfSpan, -0.04);
  shape.lineTo(archSpan, -0.04);
  // 3. Open semicircular Venetian arch ceiling: right (+archSpan, ang=0) -> crown (0, 1.08) -> left (-archSpan, ang=PI)
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const ang = t * Math.PI;
    const z = Math.cos(ang) * archSpan;
    const y = Math.sin(ang) * archCrownY - 0.04;
    shape.lineTo(z, y);
  }
  // 4. Left abutment base back to left bridge foot (-bridgeHalfSpan)
  shape.lineTo(-bridgeHalfSpan, -0.04);
  shape.closePath();

  const geo = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.024,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted smooth carved stone underside barrel-vault ceiling inside the open bridge tunnel. */
function createBridgeArchVaultCeilingGeometry(width: number): BufferGeometry {
  const archSpan = 4.35;
  const archCrownY = 1.08;
  const segs = 24;
  const halfW = width / 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = t * Math.PI;
    const z = Math.cos(ang) * archSpan;
    const y = Math.sin(ang) * archCrownY - 0.04;
    positions.push(-halfW, y, z, halfW, y, z);
    uvs.push(0, t * 3, 1, t * 3);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b);
    indices.push(b, c, d);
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

/** Builds a smooth parabolic lake fountain water stream tube. */
function createLakeJetTube(
  angle: number,
  r0: number,
  y0: number,
  r1: number,
  y1: number,
  arcLift: number,
  radius: number,
): TubeGeometry {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const pts: Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const r = r0 + (r1 - r0) * t;
    const y = y0 + (y1 - y0) * t + 4 * arcLift * t * (1 - t);
    pts.push(new Vector3(cos * r, y, sin * r));
  }
  return new TubeGeometry(new CatmullRomCurve3(pts), 18, radius, 6, false);
}

/* ============================================================================
   NATURAL CRYSTAL LAKE WATER & PEBBLED LAKEBED PROCEDURAL TEXTURES
   ============================================================================ */

/** Organic sunlight caustic & fine wind-ripple lake water textures (no repeating bullseyes!). */
function createNaturalLakeWaterTextures(): {
  albedo: CanvasTexture;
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

  ctx.fillStyle = "#489ea8";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Tileable soft wind-driven water wave streaks + organic Voronoi-like caustic glints
  let s = 31337;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 120; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 18 + rand() * 52;
    const ry = 6 + rand() * 16;
    const rot = (rand() - 0.5) * 0.45;
    const bright = rand() > 0.45;
    // Draw wrapped across tile edges for seamless scrolling
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = x + ox;
        const py = y + oy;
        if (px < -rx * 2 || px > size + rx * 2) continue;
        if (py < -ry * 2 || py > size + ry * 2) continue;
        const g = ctx.createRadialGradient(px, py, 1, px, py, rx);
        g.addColorStop(
          0,
          bright ? "rgba(218, 248, 252, 0.19)" : "rgba(18, 72, 84, 0.14)",
        );
        g.addColorStop(1, "rgba(72, 158, 168, 0)");
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const bg = bCtx.createRadialGradient(px, py, 1, px, py, rx);
        bg.addColorStop(
          0,
          bright ? "rgba(215, 215, 215, 0.24)" : "rgba(40, 40, 40, 0.22)",
        );
        bg.addColorStop(1, "rgba(128, 128, 128, 0)");
        bCtx.save();
        bCtx.translate(px, py);
        bCtx.rotate(rot);
        bCtx.scale(1, ry / rx);
        bCtx.fillStyle = bg;
        bCtx.beginPath();
        bCtx.arc(0, 0, rx, 0, Math.PI * 2);
        bCtx.fill();
        bCtx.restore();
      }
    }
  }

  // Delicate sunlit caustic web filaments
  ctx.strokeStyle = "rgba(232, 253, 255, 0.16)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 42; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const len = 36 + rand() * 72;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(
      sx + len * 0.5,
      sy + (rand() - 0.5) * 28,
      sx + len,
      sy + (rand() - 0.5) * 16,
    );
    ctx.stroke();
  }

  const albedo = new CanvasTexture(c);
  albedo.colorSpace = SRGBColorSpace;
  albedo.wrapS = RepeatWrapping;
  albedo.wrapT = RepeatWrapping;
  albedo.repeat.set(3.2, 2.0);
  albedo.anisotropy = 8;

  const bump = new CanvasTexture(b);
  bump.wrapS = RepeatWrapping;
  bump.wrapT = RepeatWrapping;
  bump.repeat.set(3.2, 2.0);
  bump.anisotropy = 4;

  return { albedo, bump };
}

/** Sun-dappled natural river-pebble & deep-emerald pond bed texture (brighter near shoreline, deeper in center). */
function createLakeBedTexture(): CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  // Natural depth gradient: warm turquoise-stone shallows around rim -> deep serene emerald-teal center
  const rad = ctx.createRadialGradient(256, 256, 36, 256, 256, 256);
  rad.addColorStop(0, "#0b3d47");
  rad.addColorStop(0.55, "#114f5c");
  rad.addColorStop(0.84, "#1b646f");
  rad.addColorStop(1, "#2a7578");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  // Smooth river pebbles scattered naturally across the clear lakebed
  let s = 88421;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const pebbleColors = [
    "rgba(58, 118, 114, 0.34)",
    "rgba(32, 76, 82, 0.42)",
    "rgba(88, 134, 122, 0.28)",
    "rgba(20, 56, 66, 0.38)",
    "rgba(116, 146, 128, 0.22)",
  ];
  for (let i = 0; i < 650; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const prx = 2.5 + rand() * 7.5;
    const pry = 2.0 + rand() * 5.2;
    ctx.fillStyle = pebbleColors[i % pebbleColors.length];
    ctx.beginPath();
    ctx.ellipse(px, py, prx, pry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft sunlit caustic dapples reaching the lakebed
  for (let i = 0; i < 70; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r = 12 + rand() * 28;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    g.addColorStop(0, "rgba(128, 224, 228, 0.14)");
    g.addColorStop(1, "rgba(128, 224, 228, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* ============================================================================
   ANATOMICAL CONTINUOUS-BODY NISHIKIGOI KOI CARP (ZERO SEAMS, TRUE S-WAVE!)
   ============================================================================ */

/**
 * Single continuous anatomical Koi Carp body mesh from snout (`z = +0.25`) to
 * tail peduncle (`z = -0.25`). Built with 24 longitudinal rings and smooth
 * cross-section asymmetry (full rounded dorsal shoulders, gently arched belly)
 * so the GPU spine-wave bends the entire fish seamlessly without ANY broken joint!
 */
function createContinuousKoiBodyGeometry(): BufferGeometry {
  const lengthSegs = 24;
  const radialSegs = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Authentic Nishikigoi silhouette functions over t ∈ [0 (snout tip), 1 (tail root)]
  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    const z = 0.25 - t * 0.5; // +0.25 (snout) -> -0.25 (caudal root)

    // Smooth carp width & height curves (full cheeks & muscular shoulder at t ≈ 0.28, slender tail)
    let halfW: number;
    let halfH: number;
    let centerY = 0;

    if (t <= 0.001) {
      halfW = 0.002;
      halfH = 0.002;
    } else if (t < 0.28) {
      const k = t / 0.28;
      const swell = Math.sin(k * (Math.PI / 2));
      halfW = 0.066 * Math.pow(swell, 0.62);
      halfH = 0.044 * Math.pow(swell, 0.66);
      centerY = -0.004 * (1 - swell);
    } else {
      const k = (t - 0.28) / 0.72;
      // Smooth S-curve taper down to slender muscular caudal peduncle (0.011m)
      const taper = Math.pow(Math.cos(k * (Math.PI / 2)), 1.35);
      halfW = 0.011 + 0.055 * taper;
      halfH = 0.012 + 0.032 * Math.pow(Math.cos(k * (Math.PI / 2)), 1.12);
      centerY = 0.003 * Math.sin(k * Math.PI);
    }

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      // u = 0 -> belly (-Y), u = 0.25 -> right (-X), u = 0.5 -> dorsal spine (+Y), u = 0.75 -> left (+X)
      const phi = u * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      // Natural carp cross-section: slightly fuller upper shoulders, sleeker ventral keel
      const yFactor = -cosP > 0 ? 1.04 : 0.92;
      const x = -sinP * halfW;
      const y = centerY - cosP * halfH * yFactor;

      positions.push(x, y, z);
      uvs.push(u, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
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

/**
 * Graceful double-lobed flowing Koi caudal tail fin built directly in 3D space
 * extending BACKWARD from `z = -0.23` to `z = -0.43` (NEVER inverted!).
 * Subdivided lengthwise so the vertex spine-wave whips it like silk!
 */
function createFlowingCaudalFinGeometry(): BufferGeometry {
  const segZ = 8;
  const segY = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segZ; i++) {
    const u = i / segZ; // 0 at tail root (-0.23), 1 at forked trailing tips (-0.43)
    const spanY = 0.013 + Math.pow(u, 0.78) * 0.045;
    for (let j = 0; j <= segY; j++) {
      const v = j / segY; // 0 = bottom lobe tip, 0.5 = center fork notch, 1 = top lobe tip
      const s = v * 2 - 1; // -1 .. +1
      const lobeFactor = Math.abs(s); // 0 at center notch, 1 at outer lobe edge
      // Classic graceful Koi V-notch fork: center ends at -0.34, outer tips sweep smoothly back to -0.43!
      const maxLen = 0.115 + Math.pow(lobeFactor, 0.72) * 0.085;
      const z = -0.232 - u * maxLen;
      const y = s * spanY;
      // Subtle organic ribbon wave thickness
      const x = Math.sin(u * Math.PI) * 0.002;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = segY + 1;
  for (let i = 0; i < segZ; i++) {
    for (let j = 0; j < segY; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      // Right-handed Frenet (N, B, T): (d - a) x (b - a) = B x T = +N (outward normal!)
      indices.push(a, d, b);
      indices.push(b, d, c);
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

/**
 * Low, sleek carp dorsal fin built directly along the spine (`z = +0.05` back to
 * `z = -0.14`, max height `0.028m` so it stays 100% underwater like a real carp,
 * NEVER sticking out like a shark fin!).
 */
function createSleekDorsalFinGeometry(): BufferGeometry {
  const segZ = 8;
  const segY = 3;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segZ; i++) {
    const u = i / segZ; // 0 = front (+0.055), 1 = rear (-0.135)
    const zBase = 0.055 - u * 0.19;
    // Carp dorsal base follows body arch height smoothly
    const yBase = 0.036 - u * 0.016;
    // Soft low rounded carp crest (stays strictly below water surface!)
    const finH = Math.sin(Math.pow(u, 0.7) * Math.PI) * 0.02;
    for (let j = 0; j <= segY; j++) {
      const v = j / segY; // 0 = spine root, 1 = upper silky edge
      // Sweeps gracefully BACKWARD (-Z) as it rises!
      const z = zBase - v * 0.028;
      const y = yBase + v * finH;
      positions.push(0, y, z);
      uvs.push(v, u);
    }
  }

  const stride = segY + 1;
  for (let i = 0; i < segZ; i++) {
    for (let j = 0; j < segY; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      // Right-handed Frenet (N, B, T): (d - a) x (b - a) = B x T = +N (outward normal!)
      indices.push(a, d, b);
      indices.push(b, d, c);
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

/**
 * Broad rounded teardrop Koi pectoral fin sweeping outward (+X) and gracefully
 * BACKWARD (-Z) from the shoulder (`x = 0.052, y = -0.015, z = +0.105`) — the
 * signature fan silhouette that makes Koi immediately recognizable from above!
 */
function createBroadPectoralFinGeometry(side: -1 | 1): BufferGeometry {
  const segR = 6;
  const segA = 7;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segR; i++) {
    const u = i / segR; // 0 = shoulder joint, 1 = rounded silky outer margin
    for (let j = 0; j <= segA; j++) {
      const v = j / segA; // 0 = leading front edge, 1 = trailing rear edge
      const ang = -0.16 + v * 1.15; // sweeps cleanly outward & BACKWARD from shoulder origin (0,0,0)
      const reach = (0.095 + Math.sin(v * Math.PI * 0.85) * 0.036) * u;
      const x = side * Math.cos(ang) * reach;
      const z = -v * 0.042 - Math.sin(ang) * reach * 0.85;
      const y = -u * 0.01 + Math.sin(v * Math.PI) * 0.004 * u;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = segA + 1;
  for (let i = 0; i < segR; i++) {
    for (let j = 0; j < segA; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      if (side === 1) {
        indices.push(a, d, b);
        indices.push(b, d, c);
      } else {
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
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

/** Smaller swept ventral/pelvic stabilizer fin tucked neatly along the lower mid-flank. */
function createPelvicFinGeometry(side: -1 | 1): BufferGeometry {
  const segR = 4;
  const segA = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segR; i++) {
    const u = i / segR;
    for (let j = 0; j <= segA; j++) {
      const v = j / segA;
      const ang = 0.25 + v * 0.9;
      const reach = (0.048 + Math.sin(v * Math.PI) * 0.016) * u;
      const x = side * (0.032 + Math.cos(ang) * reach);
      const z = -0.02 - v * 0.025 - Math.sin(ang) * reach * 0.85;
      const y = -0.026 - u * 0.01;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = segA + 1;
  for (let i = 0; i < segR; i++) {
    for (let j = 0; j < segA; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      if (side === 1) {
        indices.push(a, d, b);
        indices.push(b, d, c);
      } else {
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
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

type KoiPattern = "kohaku" | "sanke" | "yamabuki" | "showa" | "benigoi";

/**
 * High-resolution 512×512 hand-painted Nishikigoi carp skin (`flipY = false`):
 * - `y = 0` = snout tip (`v = 0`), `y = 512` = caudal tail root (`v = 1`).
 * - `x = 256` (`u = 0.5`) = exact dorsal spine ridge visible from above!
 * - Organic feathered Koi markings + realistic overlapping luminous carp scales + gill plates.
 */
function createKoiSkinTexture(pattern: KoiPattern): CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;

  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (pattern === "yamabuki") {
    baseGrad.addColorStop(0, "#ffe46e");
    baseGrad.addColorStop(0.5, "#f7b522");
    baseGrad.addColorStop(1, "#ffde66");
  } else if (pattern === "benigoi") {
    baseGrad.addColorStop(0, "#ff5e2b");
    baseGrad.addColorStop(0.45, "#eb3915");
    baseGrad.addColorStop(1, "#f7521e");
  } else if (pattern === "showa") {
    baseGrad.addColorStop(0, "#fff8f0");
    baseGrad.addColorStop(0.55, "#f5eee5");
    baseGrad.addColorStop(1, "#fffaf2");
  } else {
    baseGrad.addColorStop(0, "#ffffff");
    baseGrad.addColorStop(0.5, "#faf7f0");
    baseGrad.addColorStop(1, "#fffdf8");
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft silvery-pearl lower belly flanks along u=0 & u=1 edges
  const bellyL = ctx.createLinearGradient(0, 0, 108, 0);
  bellyL.addColorStop(0, "rgba(232, 232, 224, 0.72)");
  bellyL.addColorStop(1, "rgba(232, 232, 224, 0)");
  ctx.fillStyle = bellyL;
  ctx.fillRect(0, 0, 108, h);
  const bellyR = ctx.createLinearGradient(w, 0, w - 108, 0);
  bellyR.addColorStop(0, "rgba(232, 232, 224, 0.72)");
  bellyR.addColorStop(1, "rgba(232, 232, 224, 0)");
  ctx.fillStyle = bellyR;
  ctx.fillRect(w - 108, 0, 108, h);

  const drawOrganicSpot = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    rot: number,
    color: string,
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  if (pattern === "kohaku") {
    // Classic Japanese Kohaku: vivid scarlet crown spot + sweeping 3-step dorsal saddles
    drawOrganicSpot(256, 58, 56, 44, 0.04, "#eb2e17");
    drawOrganicSpot(248, 198, 128, 76, 0.16, "#e32712");
    drawOrganicSpot(272, 224, 92, 54, -0.14, "#e32712");
    drawOrganicSpot(260, 356, 104, 62, -0.1, "#eb3119");
    drawOrganicSpot(250, 448, 66, 36, 0.12, "#e02914");
  } else if (pattern === "sanke") {
    // Taisho Sanke: snowy porcelain white + vermilion saddles + crisp ink-black sumi spots
    drawOrganicSpot(256, 72, 74, 48, 0.08, "#eb361a");
    drawOrganicSpot(252, 246, 122, 74, -0.12, "#df2c14");
    drawOrganicSpot(262, 404, 86, 48, 0.14, "#e83418");
    drawOrganicSpot(196, 168, 42, 28, 0.25, "#171a21");
    drawOrganicSpot(324, 218, 38, 26, -0.22, "#171a21");
    drawOrganicSpot(216, 344, 44, 30, 0.16, "#171a21");
    drawOrganicSpot(294, 444, 34, 22, -0.18, "#171a21");
  } else if (pattern === "showa") {
    // Dramatic Showa: jet-black sumi wrap + fiery tangerine-red hi markings
    drawOrganicSpot(256, 140, 152, 56, 0.1, "#191c24");
    drawOrganicSpot(256, 316, 144, 54, -0.12, "#191c24");
    drawOrganicSpot(232, 58, 64, 40, -0.1, "#f74b19");
    drawOrganicSpot(282, 232, 104, 58, 0.14, "#ef4113");
    drawOrganicSpot(242, 418, 92, 46, -0.08, "#f54c1b");
  } else if (pattern === "benigoi") {
    // Rich Hi-Goi / Benigoi: luminous crimson-tangerine spine with warm golden sheen
    drawOrganicSpot(256, 230, 128, 196, 0, "rgba(255, 132, 36, 0.34)");
    drawOrganicSpot(256, 190, 72, 150, 0, "rgba(255, 194, 88, 0.24)");
  } else {
    // Yamabuki Ogon: dazzling imperial metallic gold spine with pale lemon highlights
    drawOrganicSpot(256, 240, 132, 200, 0, "rgba(235, 140, 12, 0.42)");
    drawOrganicSpot(256, 220, 68, 176, 0, "rgba(255, 248, 186, 0.44)");
  }

  // Shimmering translucent carp scale diamond net along back & upper flanks
  ctx.strokeStyle =
    pattern === "yamabuki"
      ? "rgba(255, 252, 212, 0.44)"
      : pattern === "benigoi"
        ? "rgba(255, 220, 168, 0.34)"
        : "rgba(150, 142, 132, 0.24)";
  ctx.lineWidth = 2.0;
  for (let row = 4; row < 28; row++) {
    for (let col = 4; col < 20; col++) {
      const x = col * 21 + (row % 2) * 10.5;
      const y = row * 17;
      ctx.beginPath();
      ctx.arc(x, y, 10, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
  }

  // Subtle curved operculum (gill-cover) creases behind cheeks
  ctx.strokeStyle = "rgba(84, 66, 52, 0.32)";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(146, 104, 28, -0.35, 1.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(366, 104, 28, Math.PI - 1.35, Math.PI + 0.35);
  ctx.stroke();

  // Subtle soft mouth line at very tip of snout
  ctx.fillStyle = "rgba(96, 62, 54, 0.42)";
  ctx.beginPath();
  ctx.ellipse(256, 6, 32, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Silky radial translucent Koi fin-ray texture (feathers cleanly at trailing edge!). */
function createKoiFinTexture(tintHex: string): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;

  ctx.clearRect(0, 0, 128, 128);
  // Base-to-tip translucent silk gradient (u=0 root -> u=1 lacy sheer margin)
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, tintHex);
  g.addColorStop(0.65, `${tintHex}cc`);
  g.addColorStop(1, `${tintHex}44`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  // Delicate translucent radial fin rays
  ctx.strokeStyle = "rgba(255, 255, 255, 0.52)";
  ctx.lineWidth = 1.6;
  for (let r = 0; r < 14; r++) {
    const y = 6 + (r / 13) * 116;
    ctx.beginPath();
    ctx.moveTo(0, 64 + (y - 64) * 0.25);
    ctx.lineTo(128, y);
    ctx.stroke();
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/**
 * Injects a silky, seamless GPU S-curve spine-wave into any Koi body or fin
 * material so the entire continuous fish undulates organically from neck to
 * forked tail tip at 60 FPS with ZERO broken joints or gaps!
 */
function attachKoiSwimShader(
  mat: MeshStandardMaterial,
  timeUniform: { value: number },
  cacheKey: string,
): void {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uKoiTime = timeUniform;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      uniform float uKoiTime;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float koiPhase = modelMatrix[3].x * 1.45 + modelMatrix[3].z * 1.95;
      float koiTailFactor = smoothstep(0.14, -0.43, transformed.z);
      float koiWave = sin(uKoiTime * 6.8 + koiPhase + transformed.z * 9.5);
      transformed.x += koiWave * koiTailFactor * 0.085;`,
    );
  };
}

/* ============================================================================
   ANATOMICAL EUROPEAN MUTE SWAN (2 EYES, BLACK MASK, KNOB BEAK, PLUMAGE!)
   ============================================================================ */

/** Sculpted Mute Swan body (`LatheGeometry` with proud breast, waterline hull & upturned tail). */
function createSwanBodyGeometry(): BufferGeometry {
  const lengthSegs = 20;
  const radialSegs = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs; // 0 = front breast (+0.34), 1 = upturned tail tip (-0.42)
    const z = 0.34 - t * 0.76;
    const sinProfile = Math.sin(Math.pow(t, 0.85) * Math.PI);
    const halfW = Math.max(0.004, 0.21 * Math.pow(sinProfile, 0.8));
    const halfH = Math.max(0.004, 0.155 * Math.pow(sinProfile, 0.85));
    // Upturned graceful rear tail plume + buoyant lower hull
    const centerY = 0.115 + Math.pow(Math.max(0, t - 0.55) / 0.45, 1.8) * 0.145;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const phi = u * Math.PI * 2;
      const x = -Math.sin(phi) * halfW;
      const y =
        centerY - Math.cos(phi) * halfH * (Math.cos(phi) > 0 ? 0.75 : 1.05);
      positions.push(x, y, z);
      uvs.push(u, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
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

/** Graceful tapered S-curved Mute Swan neck (broad chest base tapering softly to slender upper throat). */
function createTaperedSwanNeckGeometry(): BufferGeometry {
  const curve = new CatmullRomCurve3([
    new Vector3(0, 0.14, 0.25),
    new Vector3(0, 0.34, 0.34),
    new Vector3(0, 0.56, 0.24),
    new Vector3(0, 0.67, 0.31),
    new Vector3(0, 0.66, 0.38),
  ]);
  const segs = 22;
  const radSegs = 10;
  const frames = curve.computeFrenetFrames(segs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pt = new Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, pt);
    // Natural graceful neck taper: thick base (0.072m) -> slender upper neck (0.036m) -> head merge (0.044m)
    const r = 0.072 * (1 - t * 0.5) + Math.pow(t, 4) * 0.008;
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radSegs; j++) {
      const u = j / radSegs;
      const ang = u * Math.PI * 2;
      const sin = Math.sin(ang);
      const cos = Math.cos(ang);
      positions.push(
        pt.x + r * (cos * N.x + sin * B.x),
        pt.y + r * (cos * N.y + sin * B.y),
        pt.z + r * (cos * N.z + sin * B.z),
      );
      uvs.push(u, t);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      // Right-handed Frenet (N, B, T): (d - a) x (b - a) = B x T = +N (outward normal!)
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  // Shift ONLY the swan neck origin to its chest hinge (0, 0.14, 0.25) so neck & head articulate seamlessly!
  geo.translate(0, -0.14, -0.25);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted arched swan folded-feather wing shell (distinct buoyant "busking" arch of real Mute Swans!). */
function createSwanWingGeometry(side: -1 | 1): LatheGeometry {
  const profile = [
    new Vector2(0.001, 0.24),
    new Vector2(0.055, 0.2),
    new Vector2(0.115, 0.1),
    new Vector2(0.125, -0.04),
    new Vector2(0.095, -0.18),
    new Vector2(0.04, -0.3),
    new Vector2(0.001, -0.34),
  ];
  const geo = new LatheGeometry(profile, 12);
  geo.rotateX(Math.PI / 2);
  geo.scale(0.55, 0.85, 1.0);
  geo.rotateZ(side * -0.28);
  geo.rotateY(side * -0.14);
  geo.rotateX(0.16);
  geo.computeVertexNormals();
  return geo;
}

/** Soft layered snowy white feather plumage texture for swans. */
function createSwanPlumageTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fcfbf7";
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(186, 188, 194, 0.34)";
  ctx.lineWidth = 2;
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 10; col++) {
      const x = col * 26 + (row % 2) * 13;
      const y = row * 16;
      ctx.beginPath();
      ctx.arc(x, y, 14, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/* ============================================================================
   BOTANICAL SACRED LOTUS BLOSSOMS, BUDS, WAVY LILY PADS & LAKESIDE IRIS
   ============================================================================ */

/** High-detail veined emerald-olive lily & lotus leaf texture with branching veins & bronze rim. */
function createLilyPadTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;

  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
  grad.addColorStop(0, "#669c46");
  grad.addColorStop(0.35, "#427d38");
  grad.addColorStop(0.78, "#2c612c");
  grad.addColorStop(0.94, "#244f27");
  grad.addColorStop(1, "#5c4a2e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Primary & forked secondary radiating botanical veins
  ctx.strokeStyle = "rgba(164, 212, 114, 0.42)";
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    const mx = 128 + Math.cos(a + 0.04) * 64;
    const my = 128 + Math.sin(a + 0.04) * 64;
    const ex = 128 + Math.cos(a) * 122;
    const ey = 128 + Math.sin(a) * 122;
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();

    // Forked outer veinlet branches
    ctx.lineWidth = 1.2;
    for (const df of [-0.14, 0.14]) {
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(128 + Math.cos(a + df) * 116, 128 + Math.sin(a + df) * 116);
      ctx.stroke();
    }
  }

  // Subtle central petiole attachment dimple
  ctx.fillStyle = "rgba(182, 216, 120, 0.55)";
  ctx.beginPath();
  ctx.arc(128, 128, 5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Hand-painted porcelain-silk botanical Lotus petal texture (`v = 0` creamy base ->
 * `v = 1` rosy-magenta or blush-ivory pointed tip with delicate radiating veins).
 */
function createLotusPetalTexture(variant: "pink" | "white"): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  if (variant === "pink") {
    grad.addColorStop(0.0, "#fff8e8");
    grad.addColorStop(0.24, "#ffe2ec");
    grad.addColorStop(0.62, "#f79ec0");
    grad.addColorStop(0.88, "#e35b8d");
    grad.addColorStop(1.0, "#cf3f76");
  } else {
    grad.addColorStop(0.0, "#fff5cc");
    grad.addColorStop(0.28, "#fffdf6");
    grad.addColorStop(0.75, "#fff8f6");
    grad.addColorStop(1.0, "#f7cadb");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  // Fine longitudinal porcelain petal veins
  ctx.strokeStyle =
    variant === "pink"
      ? "rgba(255, 244, 248, 0.34)"
      : "rgba(235, 200, 185, 0.28)";
  ctx.lineWidth = 1.4;
  for (let i = 1; i <= 9; i++) {
    const x = (i / 10) * 128;
    ctx.beginPath();
    ctx.moveTo(64 + (x - 64) * 0.25, 256);
    ctx.quadraticCurveTo(x, 128, 64 + (x - 64) * 0.3, 0);
    ctx.stroke();
  }

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Organic ruffled floating water-lily pad with natural V-notch & slightly upturned wavy rim! */
function createWavyLilyPadGeometry(radius = 0.29): BufferGeometry {
  const segR = 6;
  const segA = 28;
  const notchHalf = 0.22;
  const spanAng = Math.PI * 2 - notchHalf * 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segR; i++) {
    const u = i / segR; // 0 = center dimple, 1 = wavy organic outer leaf edge
    for (let j = 0; j <= segA; j++) {
      const v = j / segA;
      const ang = notchHalf + v * spanAng;
      // Subtle organic leaf edge lobe variation
      const rMod = 1 + Math.sin(ang * 5) * 0.032 + Math.cos(ang * 3) * 0.02;
      const r = u * radius * rMod;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      // Gently cupped upturned rim + subtle organic ripple so light catches the leaf edge!
      const rimLift = Math.pow(u, 2.8) * 0.018;
      const wave = Math.pow(u, 1.8) * Math.sin(ang * 6) * 0.005;
      positions.push(x, rimLift + wave, z);
      uvs.push(0.5 + x / (radius * 2.1), 0.5 + z / (radius * 2.1));
    }
  }

  const stride = segA + 1;
  for (let i = 0; i < segR; i++) {
    for (let j = 0; j < segA; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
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

/** Elevated ruffled umbrella Lotus Leaf (*Lá Sen vươn cao*) curving gently like a chalice above the water! */
function createCuppedLotusLeafGeometry(radius = 0.24): BufferGeometry {
  const segR = 6;
  const segA = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segR; i++) {
    const u = i / segR;
    for (let j = 0; j <= segA; j++) {
      const v = j / segA;
      const ang = v * Math.PI * 2;
      const rMod = 1 + Math.sin(ang * 7) * 0.045;
      const r = u * radius * rMod;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      // Classic lotus umbrella bowl profile + wavy ruffled perimeter
      const y =
        Math.pow(u, 1.55) * 0.068 +
        Math.pow(u, 2.2) * Math.sin(ang * 7) * 0.015;
      positions.push(x, y, z);
      uvs.push(0.5 + x / (radius * 2.15), 0.5 + z / (radius * 2.15));
    }
  }

  const stride = segA + 1;
  for (let i = 0; i < segR; i++) {
    for (let j = 0; j < segA; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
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

/** Graceful spoon-cupped botanical Sacred Lotus petal with delicately pointed tip & hollow curve. */
function createCuppedLilyPetalGeometry(): BufferGeometry {
  const segL = 7;
  const segW = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segL; i++) {
    const u = i / segL; // 0 = flower base, 1 = graceful pointed lotus tip
    const width = Math.sin(Math.pow(u, 0.68) * Math.PI) * 0.044;
    const z = u * 0.135;
    // Soft upward spoon arch + delicate inward-cupped tip
    const yBase =
      Math.sin(u * Math.PI * 0.72) * 0.048 + Math.pow(u, 2.2) * 0.028;
    for (let j = 0; j <= segW; j++) {
      const v = j / segW;
      const s = v * 2 - 1;
      const x = s * width;
      const cup = s * s * 0.014 * Math.sin(u * Math.PI);
      positions.push(x, yBase + cup, z);
      uvs.push(v, u);
    }
  }

  const stride = segW + 1;
  for (let i = 0; i < segL; i++) {
    for (let j = 0; j < segW; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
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

/** Sculpted closed teardrop Lotus Bud (*Nụ Sen*) perched atop a slender stem. */
function createLotusBudGeometry(): LatheGeometry {
  const profile = [
    new Vector2(0.002, 0.0),
    new Vector2(0.016, 0.014),
    new Vector2(0.042, 0.044),
    new Vector2(0.046, 0.075),
    new Vector2(0.032, 0.112),
    new Vector2(0.012, 0.14),
    new Vector2(0.001, 0.152),
  ];
  const geo = new LatheGeometry(profile, 14);
  geo.computeVertexNormals();
  return geo;
}

/** Slender gently curved emerald lotus stem rising gracefully from the water. */
function createLotusStemGeometry(height = 0.28, bend = 0.055): TubeGeometry {
  const curve = new CatmullRomCurve3([
    new Vector3(0, -0.06, 0),
    new Vector3(bend * 0.35, height * 0.38, bend * 0.2),
    new Vector3(bend * 0.85, height * 0.74, bend * 0.45),
    new Vector3(bend, height, bend * 0.5),
  ]);
  return new TubeGeometry(curve, 10, 0.0075, 6, false);
}

/** Graceful arching tapered lakeside rush / iris grass blade (replaces stiff straight cylinders!). */
function createArchingGrassBladeGeometry(): BufferGeometry {
  const segs = 7;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const halfW = 0.014 * (1 - t * 0.88);
    const y = t * 0.58 - Math.pow(t, 2.4) * 0.12;
    const z = Math.pow(t, 1.95) * 0.28; // lush natural outward arch drooping over the lake!
    positions.push(-halfW, y, z, halfW, y, z);
    uvs.push(0, t, 1, t);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c);
    indices.push(b, d, c);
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

/* ============================================================================
   FOUNTAIN DROPLET SEEDS & VERIFIED 0-COLLISION KOI SCHOOL PATHS
   ============================================================================ */

type LakeDropletSeed = {
  kind: "plume" | "arc" | "splash";
  angle: number;
  phase: number;
  period: number;
  spread: number;
  size: number;
};

function createLakeDropletSeeds(): LakeDropletSeed[] {
  const seeds: LakeDropletSeed[] = [];
  let s = 42088;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 48; i++) {
    seeds.push({
      kind: "plume",
      angle: rand() * Math.PI * 2,
      phase: rand(),
      period: 0.62 + rand() * 0.24,
      spread: 0.14 + rand() * 0.36,
      size: 0.012 + rand() * 0.012,
    });
  }
  for (let i = 0; i < 64; i++) {
    seeds.push({
      kind: "arc",
      angle: (Math.floor(i / 8) / 8) * Math.PI * 2 + (rand() - 0.5) * 0.12,
      phase: rand(),
      period: 0.64 + rand() * 0.18,
      spread: 1.72 + rand() * 0.24,
      size: 0.012 + rand() * 0.011,
    });
  }
  for (let i = 0; i < 36; i++) {
    seeds.push({
      kind: "splash",
      angle: rand() * Math.PI * 2,
      phase: rand(),
      period: 0.42 + rand() * 0.22,
      spread: 1.82 + (rand() - 0.5) * 0.22,
      size: 0.011 + rand() * 0.012,
    });
  }
  return seeds;
}

type KoiSchoolSpec = {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
  depth: number;
  scale: number;
  pattern: KoiPattern;
  figure8: boolean;
};

/**
 * 24 collision-verified Koi swimming circuits across both lake basins:
 * - Strictly underwater (`depth ∈ [0.095, 0.128]` -> dorsal tip `<= 0.19m < 0.21m` water!).
 * - Zero collisions with fountain pedestal, quay stone walls, or bridge abutments.
 */
function createKoiSchool(): KoiSchoolSpec[] {
  const patterns: KoiPattern[] = [
    "kohaku",
    "sanke",
    "yamabuki",
    "benigoi",
    "showa",
  ];
  const list: KoiSchoolSpec[] = [];

  const westCenters: [number, number, number, number, number, boolean][] = [
    [-4.55, 0.05, 2.35, 2.55, 0.24, false],
    [-4.65, -0.08, 1.95, 2.15, -0.22, false],
    [-4.45, 0.12, 2.65, 2.2, 0.2, false],
    [-4.5, -0.1, 1.55, 1.75, 0.28, false],
    [-4.6, 0.0, 2.15, 2.85, -0.19, false],
    [-4.4, 0.08, 1.75, 2.35, -0.26, false],
    [-2.55, -2.05, 0.72, 1.05, 0.3, false],
    [-2.5, 2.05, 0.72, 1.05, -0.28, false],
    [-2.65, -1.65, 0.65, 1.25, -0.26, true],
    [-2.65, 1.65, 0.65, 1.25, 0.26, true],
    [-6.65, -1.25, 0.75, 1.05, 0.28, false],
    [-6.65, 1.25, 0.75, 1.05, -0.28, false],
  ];
  westCenters.forEach(([cx, cz, rx, rz, speed, figure8], i) => {
    list.push({
      cx,
      cz,
      rx,
      rz,
      speed,
      phase: (i / 12) * Math.PI * 2 + 0.35,
      depth: 0.108 + (i % 4) * 0.0045,
      scale: 0.88 + (i % 5) * 0.065,
      pattern: patterns[i % patterns.length],
      figure8,
    });
  });

  const eastCenters: [number, number, number, number, number, boolean][] = [
    [4.4, 0.2, 2.55, 2.6, 0.24, false],
    [4.9, -0.35, 2.1, 2.2, -0.23, false],
    [4.0, 0.1, 1.85, 2.9, 0.2, true],
    [5.4, 0.2, 1.85, 2.0, -0.26, false],
    [3.35, -0.1, 1.45, 2.75, 0.27, false],
    [5.05, -0.1, 2.3, 2.7, 0.19, true],
    [4.5, 0.45, 2.45, 2.1, -0.22, false],
    [3.75, -0.3, 1.65, 2.4, -0.21, true],
    [5.85, 0.1, 1.5, 1.8, 0.28, false],
    [4.2, -0.45, 2.25, 2.1, 0.25, false],
    [3.2, 0.2, 1.38, 2.5, -0.24, false],
    [4.95, 0.35, 2.05, 2.35, 0.22, true],
  ];
  eastCenters.forEach(([cx, cz, rx, rz, speed, figure8], i) => {
    list.push({
      cx,
      cz,
      rx,
      rz,
      speed,
      phase: (i / 12) * Math.PI * 2 + 1.1,
      depth: 0.108 + ((i + 2) % 4) * 0.0045,
      scale: 0.9 + ((i + 1) % 5) * 0.065,
      pattern: patterns[(i + 2) % patterns.length],
      figure8,
    });
  });

  // 6 Cross-Lake Voyager Koi swimming freely RIGHT THROUGH the open Venetian bridge arch between West & East basins!
  const crossBridgeCenters: [
    number,
    number,
    number,
    number,
    number,
    boolean,
  ][] = [
    // North sunlit arch lane (glides cleanly North of West fountain & straight under bridge arch!)
    [0.0, -2.25, 5.2, 0.95, 0.16, false],
    [0.2, -2.05, 4.6, 0.85, -0.18, false],
    // South sunlit arch lane (glides cleanly South of West fountain & straight under bridge arch!)
    [0.0, 2.25, 5.2, 0.95, -0.16, false],
    [-0.2, 2.05, 4.6, 0.85, 0.18, false],
    // Grand central arch circuits sweeping from West basin edge right under bridge crown to East basin!
    [1.15, 0.0, 4.05, 2.35, 0.17, false],
    [1.35, 0.15, 3.85, 2.1, -0.19, false],
  ];
  crossBridgeCenters.forEach(([cx, cz, rx, rz, speed, figure8], i) => {
    list.push({
      cx,
      cz,
      rx,
      rz,
      speed,
      phase: (i / 6) * Math.PI * 2 + 0.5,
      depth: 0.112 + (i % 3) * 0.0045,
      scale: 0.96 + (i % 4) * 0.06,
      pattern: patterns[i % patterns.length],
      figure8,
    });
  });
  return list;
}

/**
 * Centerpiece European Swan Lake & Walkable Venetian Marble Footbridge:
 * - Crystal-clear turquoise pond water (`opacity: 0.30`) with natural wind-wave
 *   caustics over a river-pebbled deep emerald lakebed so all 24 Koi shimmer
 *   vividly in full color with ZERO muddy grey wash or protruding shark fins!
 * - 24 continuous-body Nishikigoi Koi Carp (`Kohaku`, `Taisho Sanke`, `Showa`,
 *   `Benigoi`, `Yamabuki Ogon`) swimming with seamless GPU S-curve spine waves,
 *   lacy radial-ray forked tails, broad teardrop pectoral fins, pair of 3D eyes,
 *   mouth barbels & soft lakebed shadows.
 * - 3 sculpted European Mute Swans with tapered S-necks, layered feather wings,
 *   symmetrical 2 glossy eyes, iconic black facial mask & orange knob beak!
 * - Multi-whorl cupped botanical water lilies, veined pads & arching shoreline grass.
 */
export const EuropeanParkLake = memo(function EuropeanParkLake({
  night,
  textures,
}: {
  night: boolean;
  textures: CathedralTextureSet;
}) {
  const dropletsRef = useRef<InstancedMesh>(null);
  const balustersRef = useRef<InstancedMesh>(null);
  const swanRefs = useRef<(Group | null)[]>([]);
  const swanNeckRefs = useRef<(Group | null)[]>([]);
  const swanHeadRefs = useRef<(Group | null)[]>([]);
  const swanWingLRefs = useRef<(Mesh | null)[]>([]);
  const swanWingRRefs = useRef<(Mesh | null)[]>([]);
  const koiRootRefs = useRef<(Group | null)[]>([]);
  const koiFinLRefs = useRef<(Mesh | null)[]>([]);
  const koiFinRRefs = useRef<(Mesh | null)[]>([]);
  const koiShadowRefs = useRef<(Mesh | null)[]>([]);
  const rippleRefsA = useRef<(Mesh | null)[]>([]);
  const rippleRefsB = useRef<(Mesh | null)[]>([]);
  const plumeCrestRef = useRef<Mesh>(null);
  const koiTimeUniform = useMemo(() => ({ value: 0 }), []);

  const seeds = useMemo(() => createLakeDropletSeeds(), []);
  const koiSchool = useMemo(() => createKoiSchool(), []);

  const animTex = useMemo(() => {
    const { albedo: lakeBase, bump: lakeBump } =
      createNaturalLakeWaterTextures();
    const lakeShimmer = lakeBase.clone();
    lakeShimmer.needsUpdate = true;
    lakeShimmer.repeat.set(4.2, 2.6);

    const lakeStream = textures.waterStreamMap.clone();
    lakeStream.needsUpdate = true;
    lakeStream.repeat.set(2.2, 1.0);

    return { lakeBase, lakeBump, lakeShimmer, lakeStream };
  }, [textures]);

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

    // Full 360-degree sculpted stone quay walls & overhanging marble coping rims
    const westQuayGeo = regGeo(
      createHalfQuayWallGeometry(
        -1,
        lakeRx - 0.04,
        lakeRz - 0.04,
        lakeRx + 0.48,
        lakeRz + 0.48,
        0.38,
      ),
    );
    const eastQuayGeo = regGeo(
      createHalfQuayWallGeometry(
        1,
        lakeRx - 0.04,
        lakeRz - 0.04,
        lakeRx + 0.48,
        lakeRz + 0.48,
        0.38,
      ),
    );
    const westCopingGeo = regGeo(
      createHalfQuayWallGeometry(
        -1,
        lakeRx - 0.09,
        lakeRz - 0.09,
        lakeRx + 0.56,
        lakeRz + 0.56,
        0.09,
      ),
    );
    const eastCopingGeo = regGeo(
      createHalfQuayWallGeometry(
        1,
        lakeRx - 0.09,
        lakeRz - 0.09,
        lakeRx + 0.56,
        lakeRz + 0.56,
        0.09,
      ),
    );

    const lakeDiscGeo = regGeo(new CircleGeometry(1, 48));
    lakeDiscGeo.rotateX(-Math.PI / 2);

    // Venetian marble footbridge arched side walls, hollow vaulted stone ceiling & sweeping curved handrails
    const bridgeSideWallGeo = regGeo(createBridgeArchSideWallGeometry(0.26));
    const bridgeArchVaultGeo = regGeo(
      createBridgeArchVaultCeilingGeometry(2.58),
    );
    const handrailPts: Vector3[] = [];
    for (let i = 0; i <= 28; i++) {
      const z = -bridgeHalfSpan + (i / 28) * (bridgeHalfSpan * 2);
      handrailPts.push(new Vector3(0, bridgeArchY(z) + 0.96, z));
    }
    const bridgeHandrailGeo = regGeo(
      new TubeGeometry(new CatmullRomCurve3(handrailPts), 32, 0.068, 8, false),
    );
    const balusterGeo = regGeo(new CylinderGeometry(0.042, 0.058, 0.9, 8));
    const deckSlabGeo = regGeo(new BoxGeometry(2.58, 0.14, 0.56));

    // Lake Lotus Fountain delicate parabolic water jets & mist droplets
    const plumeCoreGeo = regGeo(
      createLakeJetTube(0, 0, 1.0, 0, 2.58, 0, 0.044),
    );
    const lakeArcGeos = Array.from({ length: 8 }, (_, k) => {
      const ang = (k / 8) * Math.PI * 2;
      return regGeo(
        createLakeJetTube(ang, 0.08, 1.04, 1.85, WATER_BASE_Y, 1.12, 0.022),
      );
    });
    const dropletGeo = regGeo(new SphereGeometry(1, 6, 5));
    const rippleRingGeo = regGeo(new RingGeometry(0.11, 0.15, 18));
    rippleRingGeo.rotateX(-Math.PI / 2);

    // Continuous sculpted Nishikigoi Carp geometries (zero seams, properly backward-swept fins!)
    const koiBodyGeo = regGeo(createContinuousKoiBodyGeometry());
    const koiCaudalGeo = regGeo(createFlowingCaudalFinGeometry());
    const koiDorsalGeo = regGeo(createSleekDorsalFinGeometry());
    const koiPecLGeo = regGeo(createBroadPectoralFinGeometry(1));
    const koiPecRGeo = regGeo(createBroadPectoralFinGeometry(-1));
    const koiPelvicLGeo = regGeo(createPelvicFinGeometry(1));
    const koiPelvicRGeo = regGeo(createPelvicFinGeometry(-1));
    const koiEyeRingGeo = regGeo(new SphereGeometry(0.011, 8, 6));
    const koiPupilGeo = regGeo(new SphereGeometry(0.0075, 8, 6));
    const koiBarbelGeo = regGeo(new CylinderGeometry(0.0015, 0.0028, 0.036, 4));
    const koiShadowGeo = regGeo(new CircleGeometry(0.24, 14));
    koiShadowGeo.rotateX(-Math.PI / 2);

    // Anatomical Mute Swan, botanical wavy lotus pads, cupped umbrella leaves, petals, buds & shoreline grass
    const swanBodyGeo = regGeo(createSwanBodyGeometry());
    const swanNeckGeo = regGeo(createTaperedSwanNeckGeometry());
    const swanWingLGeo = regGeo(createSwanWingGeometry(1));
    const swanWingRGeo = regGeo(createSwanWingGeometry(-1));
    const lilyPadGeo = regGeo(createWavyLilyPadGeometry(0.3));
    const lotusLeafGeo = regGeo(createCuppedLotusLeafGeometry(0.24));
    const lilyPetalGeo = regGeo(createCuppedLilyPetalGeometry());
    const lotusBudGeo = regGeo(createLotusBudGeometry());
    const lotusStemTallGeo = regGeo(createLotusStemGeometry(0.29, 0.05));
    const lotusStemBloomGeo = regGeo(createLotusStemGeometry(0.17, 0.025));
    const lotusStemLeafGeo = regGeo(createLotusStemGeometry(0.16, -0.045));
    const grassBladeGeo = regGeo(createArchingGrassBladeGeometry());
    const lanternGlassGeo = regGeo(new CylinderGeometry(0.12, 0.09, 0.26, 6));
    const lanternCapGeo = regGeo(new ConeGeometry(0.18, 0.15, 6));
    const lanternRibGeo = regGeo(new BoxGeometry(0.02, 0.26, 0.02));

    // Materials
    const stoneMainMat = regMat(
      new MeshStandardMaterial({
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.035,
        roughness: 0.8,
      }),
    );
    const marbleLightMat = regMat(
      new MeshStandardMaterial({
        color: "#f5efe2",
        bumpMap: textures.limestoneBump,
        bumpScale: 0.02,
        roughness: 0.68,
      }),
    );
    const cobbleDeckMat = regMat(
      new MeshStandardMaterial({
        map: textures.cobbleMap,
        bumpMap: textures.cobbleBump,
        bumpScale: 0.028,
        roughness: 0.82,
      }),
    );
    const lakeBedMat = regMat(
      new MeshStandardMaterial({
        map: regTex(createLakeBedTexture()),
        roughness: 0.72,
      }),
    );
    // Crystal-clear natural turquoise pond surface so vibrant Koi colors shine sharply through!
    const waterBaseMat = regMat(
      new MeshStandardMaterial({
        map: animTex.lakeBase,
        bumpMap: animTex.lakeBump,
        bumpScale: 0.028,
        color: "#4db8c4",
        emissive: "#0d4452",
        emissiveIntensity: 0.06,
        roughness: 0.06,
        metalness: 0.24,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    );
    waterBaseMat.userData.mapCaptureOpaque = true;
    const waterShimmerMat = regMat(
      new MeshStandardMaterial({
        map: animTex.lakeShimmer,
        color: "#d4f7fc",
        emissive: "#58b8c9",
        emissiveIntensity: 0.05,
        roughness: 0.04,
        metalness: 0.28,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    );
    const streamMat = regMat(
      new MeshStandardMaterial({
        map: animTex.lakeStream,
        color: "#e6f6fa",
        emissive: "#a8dbe6",
        emissiveIntensity: 0.12,
        roughness: 0.1,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
      }),
    );
    const dropletMat = regMat(
      new MeshStandardMaterial({
        color: "#edf9fc",
        emissive: "#b8e4f0",
        emissiveIntensity: 0.12,
        roughness: 0.12,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      }),
    );
    const rippleMatA = regMat(
      new MeshStandardMaterial({
        color: "#e8f8fc",
        emissive: "#c4e8f0",
        emissiveIntensity: 0.06,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
    );
    const rippleMatB = rippleMatA.clone();
    mats.push(rippleMatB);

    // 5 Hand-Painted Nishikigoi Carp Materials with seamless GPU spine-wave deformation!
    const makeKoiMat = (
      pattern: KoiPattern,
      emissive = "#261a14",
      emissiveIntensity = 0.18,
      metalness = 0.14,
    ) => {
      const m = regMat(
        new MeshStandardMaterial({
          map: regTex(createKoiSkinTexture(pattern)),
          emissive,
          emissiveIntensity,
          roughness: 0.2,
          metalness,
        }),
      );
      attachKoiSwimShader(m, koiTimeUniform, "koi-swim-v1");
      return m;
    };

    const koiSkinMats: Record<KoiPattern, MeshStandardMaterial> = {
      kohaku: makeKoiMat("kohaku", "#301610", 0.22, 0.12),
      sanke: makeKoiMat("sanke", "#261812", 0.2, 0.12),
      yamabuki: makeKoiMat("yamabuki", "#6e4806", 0.28, 0.3),
      benigoi: makeKoiMat("benigoi", "#591908", 0.26, 0.16),
      showa: makeKoiMat("showa", "#261812", 0.2, 0.14),
    };

    // Silky radial-ray fin materials (also GPU-waved so dorsal & caudal bend seamlessly with spine!)
    const makeFinMat = (key: string, hex: string, wave: boolean) => {
      const m = regMat(
        new MeshStandardMaterial({
          map: regTex(createKoiFinTexture(hex)),
          color: "#ffffff",
          emissive: hex,
          emissiveIntensity: 0.16,
          roughness: 0.24,
          transparent: true,
          opacity: 0.86,
          side: DoubleSide,
          depthWrite: false,
        }),
      );
      if (wave) attachKoiSwimShader(m, koiTimeUniform, "koi-swim-v1");
      return m;
    };

    const koiFinMats: Record<
      KoiPattern,
      { spine: MeshStandardMaterial; side: MeshStandardMaterial }
    > = {
      kohaku: {
        spine: makeFinMat("white-s", "#fff6ed", true),
        side: makeFinMat("white-p", "#fff6ed", false),
      },
      sanke: {
        spine: makeFinMat("cream-s", "#fff2e5", true),
        side: makeFinMat("cream-p", "#fff2e5", false),
      },
      yamabuki: {
        spine: makeFinMat("gold-s", "#ffe382", true),
        side: makeFinMat("gold-p", "#ffe382", false),
      },
      benigoi: {
        spine: makeFinMat("coral-s", "#ffb596", true),
        side: makeFinMat("coral-p", "#ffb596", false),
      },
      showa: {
        spine: makeFinMat("ivory-s", "#f8efe4", true),
        side: makeFinMat("ivory-p", "#f8efe4", false),
      },
    };

    const koiIrisMat = regMat(
      new MeshStandardMaterial({
        color: "#ffe485",
        roughness: 0.18,
        metalness: 0.25,
      }),
    );
    const koiPupilMat = regMat(
      new MeshStandardMaterial({
        color: "#090b0f",
        roughness: 0.06,
        metalness: 0.2,
      }),
    );
    const koiBarbelMat = regMat(
      new MeshStandardMaterial({ color: "#f5dec8", roughness: 0.45 }),
    );
    const koiShadowMat = regMat(
      new MeshStandardMaterial({
        color: "#041a21",
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );

    const swanFeatherMat = regMat(
      new MeshStandardMaterial({
        map: regTex(createSwanPlumageTexture()),
        color: "#ffffff",
        roughness: 0.56,
      }),
    );
    const swanBeakMat = regMat(
      new MeshStandardMaterial({ color: "#eb6f1f", roughness: 0.36 }),
    );
    const swanMaskMat = regMat(
      new MeshStandardMaterial({ color: "#15171c", roughness: 0.22 }),
    );
    const swanEyeMat = regMat(
      new MeshStandardMaterial({
        color: "#07080a",
        roughness: 0.05,
        metalness: 0.3,
      }),
    );
    const ironMat = regMat(
      new MeshStandardMaterial({
        color: "#1b2126",
        roughness: 0.42,
        metalness: 0.76,
      }),
    );
    const goldMat = regMat(
      new MeshStandardMaterial({
        color: "#e6c057",
        roughness: 0.24,
        metalness: 0.88,
      }),
    );
    const lanternGlowMat = regMat(
      new MeshStandardMaterial({
        color: "#fff5d1",
        emissive: "#ffc252",
        emissiveIntensity: 0.9,
        roughness: 0.18,
      }),
    );
    const lilyPadMat = regMat(
      new MeshStandardMaterial({
        map: regTex(createLilyPadTexture()),
        roughness: 0.68,
        side: DoubleSide,
      }),
    );
    const lotusPinkMat = regMat(
      new MeshStandardMaterial({
        map: regTex(createLotusPetalTexture("pink")),
        emissive: "#4a1426",
        emissiveIntensity: 0.14,
        roughness: 0.42,
        side: DoubleSide,
      }),
    );
    const lotusWhiteMat = regMat(
      new MeshStandardMaterial({
        map: regTex(createLotusPetalTexture("white")),
        emissive: "#2e2418",
        emissiveIntensity: 0.12,
        roughness: 0.4,
        side: DoubleSide,
      }),
    );
    const lotusPodMat = regMat(
      new MeshStandardMaterial({
        color: "#b4d652",
        emissive: "#3b4710",
        emissiveIntensity: 0.18,
        roughness: 0.65,
      }),
    );
    const lotusStamenMat = regMat(
      new MeshStandardMaterial({
        color: "#ffe054",
        emissive: "#785708",
        emissiveIntensity: 0.28,
        roughness: 0.48,
      }),
    );
    const lotusStemMat = regMat(
      new MeshStandardMaterial({ color: "#3b7034", roughness: 0.78 }),
    );
    const reedMat = regMat(
      new MeshStandardMaterial({
        color: "#3f7538",
        roughness: 0.78,
        side: DoubleSide,
      }),
    );
    const irisVioletMat = regMat(
      new MeshStandardMaterial({
        color: "#7b66cc",
        emissive: "#231a4a",
        emissiveIntensity: 0.16,
        roughness: 0.48,
        side: DoubleSide,
      }),
    );
    const irisGoldMat = regMat(
      new MeshStandardMaterial({
        color: "#f5cc4c",
        emissive: "#574006",
        emissiveIntensity: 0.18,
        roughness: 0.48,
        side: DoubleSide,
      }),
    );

    return {
      geos,
      mats,
      texs,
      westQuayGeo,
      eastQuayGeo,
      westCopingGeo,
      eastCopingGeo,
      lakeDiscGeo,
      bridgeSideWallGeo,
      bridgeArchVaultGeo,
      bridgeHandrailGeo,
      balusterGeo,
      deckSlabGeo,
      plumeCoreGeo,
      lakeArcGeos,
      dropletGeo,
      rippleRingGeo,
      koiBodyGeo,
      koiCaudalGeo,
      koiDorsalGeo,
      koiPecLGeo,
      koiPecRGeo,
      koiPelvicLGeo,
      koiPelvicRGeo,
      koiEyeRingGeo,
      koiPupilGeo,
      koiBarbelGeo,
      koiShadowGeo,
      swanBodyGeo,
      swanNeckGeo,
      swanWingLGeo,
      swanWingRGeo,
      lilyPadGeo,
      lotusLeafGeo,
      lilyPetalGeo,
      lotusBudGeo,
      lotusStemTallGeo,
      lotusStemBloomGeo,
      lotusStemLeafGeo,
      grassBladeGeo,
      lanternGlassGeo,
      lanternCapGeo,
      lanternRibGeo,
      stoneMainMat,
      marbleLightMat,
      cobbleDeckMat,
      lakeBedMat,
      waterBaseMat,
      waterShimmerMat,
      streamMat,
      dropletMat,
      rippleMatA,
      rippleMatB,
      koiSkinMats,
      koiFinMats,
      koiIrisMat,
      koiPupilMat,
      koiBarbelMat,
      koiShadowMat,
      swanFeatherMat,
      swanBeakMat,
      swanMaskMat,
      swanEyeMat,
      ironMat,
      goldMat,
      lanternGlowMat,
      lilyPadMat,
      lotusPinkMat,
      lotusWhiteMat,
      lotusPodMat,
      lotusStamenMat,
      lotusStemMat,
      reedMat,
      irisVioletMat,
      irisGoldMat,
    };
  }, [textures, animTex, koiTimeUniform]);

  useEffect(() => {
    shared.waterBaseMat.emissiveIntensity = night ? 0.28 : 0.06;
    shared.waterShimmerMat.emissiveIntensity = night ? 0.2 : 0.05;
    shared.streamMat.emissive.set(night ? "#6ec8e6" : "#a8dbe6");
    shared.streamMat.emissiveIntensity = night ? 0.52 : 0.12;
    shared.dropletMat.emissive.set(night ? "#88d4ed" : "#b8e4f0");
    shared.dropletMat.emissiveIntensity = night ? 0.55 : 0.12;
    const rippleColor = night ? "#7cd2eb" : "#c4e8f0";
    const rippleIntensity = night ? 0.38 : 0.06;
    shared.rippleMatA.emissive.set(rippleColor);
    shared.rippleMatA.emissiveIntensity = rippleIntensity;
    shared.rippleMatB.emissive.set(rippleColor);
    shared.rippleMatB.emissiveIntensity = rippleIntensity;
    shared.lanternGlowMat.emissiveIntensity = night ? 3.2 : 0.9;
  }, [night, shared]);

  useEffect(
    () => () => {
      shared.geos.forEach((g) => g.dispose());
      shared.mats.forEach((m) => m.dispose());
      shared.texs.forEach((t) => t.dispose());
    },
    [shared],
  );

  useEffect(
    () => () => {
      animTex.lakeBase.dispose();
      animTex.lakeBump.dispose();
      animTex.lakeShimmer.dispose();
      animTex.lakeStream.dispose();
    },
    [animTex],
  );

  // 26 Smooth Curved Bridge Paving Slabs staying cleanly above water across entire lake span!
  const bridgeSlabs = useMemo(() => {
    const count = 26;
    return Array.from({ length: count }, (_, i) => {
      const z0 = -bridgeHalfSpan + (i / count) * (bridgeHalfSpan * 2);
      const z1 = -bridgeHalfSpan + ((i + 1) / count) * (bridgeHalfSpan * 2);
      const zm = (z0 + z1) / 2;
      const y0 = bridgeArchY(z0);
      const y1 = bridgeArchY(z1);
      const ym = (y0 + y1) / 2;
      const pitch = -Math.atan2(y1 - y0, z1 - z0);
      return { z: zm, y: ym, pitch };
    });
  }, []);

  const balusterMatrices = useMemo(() => {
    const list: Matrix4[] = [];
    const pos = new Vector3();
    const quat = new Quaternion();
    const sc = new Vector3(1, 1, 1);
    for (const bx of [-1.28, 1.28]) {
      for (let i = 1; i <= 25; i++) {
        const z = -5.9 + (i / 26) * 11.8;
        if (Math.abs(z) < 0.38 || Math.abs(Math.abs(z) - 5.36) < 0.44) continue;
        const y = bridgeArchY(z) + 0.5;
        const m = new Matrix4();
        pos.set(bx, y, z);
        m.compose(pos, quat, sc);
        list.push(m);
      }
    }
    return list;
  }, []);

  useLayoutEffect(() => {
    const inst = balustersRef.current;
    if (!inst) return;
    balusterMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
  }, [balusterMatrices]);

  const scratch = useMemo(
    () => ({
      mat: new Matrix4(),
      pos: new Vector3(),
      vel: new Vector3(),
      quat: new Quaternion(),
      scale: new Vector3(),
      up: new Vector3(0, 1, 0),
    }),
    [],
  );

  const koiSchoolGroupRef = useRef<Group>(null);
  const fountainLocalX = -4.5;
  const splashSpots = useMemo(
    () =>
      Array.from({ length: 8 }, (_, k) => {
        const ang = (k / 8) * Math.PI * 2;
        return [
          fountainLocalX + Math.cos(ang) * 1.85,
          WATER_SHIMMER_Y + 0.002,
          Math.sin(ang) * 1.85,
        ] as const;
      }),
    [],
  );

  useFrame(({ clock, camera }, delta) => {
    if (localPlayerRuntime.indoor) return;
    const dxCam = camera.position.x - EUROPEAN_PARK_BOUNDS.centerX;
    const dzCam = camera.position.z - EUROPEAN_PARK_BOUNDS.centerZ;
    const lakeDistSq = dxCam * dxCam + dzCam * dzCam;
    // Underwater 25cm Koi (24 fish x 14 meshes = 336 draw calls) are invisible past 26m.
    const showKoi = lakeDistSq < 26 * 26;
    if (koiSchoolGroupRef.current) {
      koiSchoolGroupRef.current.visible = showKoi;
    }
    // Skip lake animation work completely when far away on Maple Street.
    if (lakeDistSq > 72 * 72) return;

    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;
    if (showKoi) {
      koiTimeUniform.value = t;
    }

    animTex.lakeBase.offset.x += dt * 0.024;
    animTex.lakeBase.offset.y += dt * 0.014;
    animTex.lakeBump.offset.x += dt * 0.024;
    animTex.lakeBump.offset.y += dt * 0.014;
    animTex.lakeShimmer.offset.x -= dt * 0.02;
    animTex.lakeShimmer.offset.y += dt * 0.018;
    animTex.lakeStream.offset.x -= dt * 2.35;

    if (plumeCrestRef.current) {
      const p = 0.88 + Math.sin(t * 8.6) * 0.14;
      plumeCrestRef.current.scale.set(p, 0.9 + Math.cos(t * 10.2) * 0.16, p);
    }

    const pA = (t * 0.85) % 1;
    const scA = 0.45 + pA * 1.4;
    rippleRefsA.current.forEach((m) => m && m.scale.set(scA, 1, scA));
    shared.rippleMatA.opacity = Math.sin(pA * Math.PI) * (1 - pA * 0.5) * 0.3;

    const pB = (t * 0.85 + 0.5) % 1;
    const scB = 0.45 + pB * 1.4;
    rippleRefsB.current.forEach((m) => m && m.scale.set(scB, 1, scB));
    shared.rippleMatB.opacity = Math.sin(pB * Math.PI) * (1 - pB * 0.5) * 0.3;

    // 3 Living Articulated European Mute Swans (banking turns, paddling neck bob, curious head look-around, gentle dips & breathing wings!)
    const swanPaths = [
      () => {
        const a = t * 0.2;
        return {
          x: 4.45 + Math.cos(a) * 2.15,
          z: Math.sin(a * 2) * 1.65,
          vx: -Math.sin(a) * 2.15 * 0.2,
          vz: Math.cos(a * 2) * 1.65 * 0.4,
          bank: Math.cos(a) * 0.05,
        };
      },
      () => {
        const a = t * 0.17 + 2.3;
        return {
          x: 4.65 + Math.cos(a) * 1.85,
          z: Math.sin(a) * 2.35,
          vx: -Math.sin(a) * 1.85 * 0.17,
          vz: Math.cos(a) * 2.35 * 0.17,
          bank: 0.035,
        };
      },
      () => {
        const a = -t * 0.18 + 0.9;
        return {
          x: -4.5 + Math.cos(a) * 2.55,
          z: Math.sin(a) * 2.65,
          vx: Math.sin(a) * 2.55 * 0.18,
          vz: -Math.cos(a) * 2.65 * 0.18,
          bank: -0.035,
        };
      },
    ];

    swanPaths.forEach((calc, si) => {
      const root = swanRefs.current[si];
      if (!root) return;
      const p = calc();
      const ph = si * 2.25;
      const paddleWave = Math.sin(t * 2.1 + ph);
      root.position.set(p.x, WATER_BASE_Y - 0.014 + paddleWave * 0.011, p.z);
      root.rotation.y = Math.atan2(p.vx, p.vz);
      root.rotation.x = Math.cos(t * 2.1 + ph) * 0.035;
      root.rotation.z = p.bank + Math.sin(t * 1.3 + ph) * 0.025;

      // Living graceful neck sway + periodic gentle water-inspection dip
      const dipCycle = Math.max(0, Math.sin(t * 0.42 + ph * 1.7) - 0.62) / 0.38;
      const neck = swanNeckRefs.current[si];
      if (neck) {
        neck.rotation.x =
          Math.sin(t * 2.1 + ph - 0.5) * 0.065 + dipCycle * 0.38;
        neck.rotation.y = Math.sin(t * 0.68 + ph) * 0.16;
      }

      // Independent curious swan head turning left/right and tilting smoothly
      const head = swanHeadRefs.current[si];
      if (head) {
        head.rotation.y = Math.sin(t * 0.95 + ph * 1.3) * 0.34;
        head.rotation.x = Math.sin(t * 1.4 + ph) * 0.07 + dipCycle * 0.24;
        head.rotation.z = Math.cos(t * 0.8 + ph) * 0.08;
      }

      // Subtle living breathing / proud busking lift on left & right plumage wings
      const breath = Math.sin(t * 1.65 + ph) * 0.055;
      const wL = swanWingLRefs.current[si];
      const wR = swanWingRRefs.current[si];
      if (wL) {
        wL.rotation.z = breath;
        wL.rotation.x = breath * 0.6;
      }
      if (wR) {
        wR.rotation.z = -breath;
        wR.rotation.x = breath * 0.6;
      }
    });

    // 24 Continuous-Body GPU-Waved Nishikigoi Carp + Soft Lakebed Depth Shadows
    if (showKoi) {
      for (let i = 0; i < koiSchool.length; i++) {
        const k = koiSchool[i];
        const root = koiRootRefs.current[i];
        if (!root) continue;
        const a = t * k.speed + k.phase;
        let x: number;
        let z: number;
        let vx: number;
        let vz: number;
        if (k.figure8) {
          x = k.cx + Math.cos(a) * k.rx;
          z = k.cz + Math.sin(a * 2) * (k.rz * 0.62);
          vx = -Math.sin(a) * k.rx * k.speed;
          vz = Math.cos(a * 2) * (k.rz * 0.62) * k.speed * 2;
        } else {
          x = k.cx + Math.cos(a) * k.rx;
          z = k.cz + Math.sin(a) * k.rz;
          vx = -Math.sin(a) * k.rx * k.speed;
          vz = Math.cos(a) * k.rz * k.speed;
        }
        const heading = Math.atan2(vx, vz);
        const bobY = k.depth + Math.sin(t * 1.4 + i) * 0.005;
        root.position.set(x, bobY, z);
        root.rotation.y = heading;
        root.rotation.x = Math.cos(t * 1.4 + i) * 0.025;

        // Gentle rhythmic pectoral fin sculling
        const finSweep = Math.sin(t * 4.8 + k.phase * 2.5) * 0.16;
        const finL = koiFinLRefs.current[i];
        const finR = koiFinRRefs.current[i];
        if (finL) finL.rotation.y = finSweep;
        if (finR) finR.rotation.y = -finSweep;

        const shadow = koiShadowRefs.current[i];
        if (shadow) {
          shadow.position.set(x + 0.04, LAKE_BED_Y + 0.008, z + 0.04);
          shadow.rotation.y = heading;
        }
      }
    }

    // 148 Fine Gravity-Simulated Fountain Spray Mist Droplets
    const inst = dropletsRef.current;
    if (inst && lakeDistSq < 48 * 48) {
      const { mat, pos, vel, quat, scale, up } = scratch;
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];
        const u = (t / s.period + s.phase) % 1;
        const cos = Math.cos(s.angle);
        const sin = Math.sin(s.angle);
        let r = 0;
        let y = 0;
        let vr = 0;
        let vy = 0;

        if (s.kind === "plume") {
          r = s.spread * u;
          y = 1.04 + 4.0 * 1.62 * u * (1 - u) - 0.85 * u;
          vr = s.spread / s.period;
          vy = (4.0 * 1.62 * (1 - 2 * u) - 0.85) / s.period;
        } else if (s.kind === "arc") {
          r = 0.08 + (s.spread - 0.08) * u;
          y = 1.04 - 0.83 * u + 4.0 * 1.14 * u * (1 - u);
          vr = (s.spread - 0.08) / s.period;
          vy = (-0.83 + 4.0 * 1.14 * (1 - 2 * u)) / s.period;
        } else {
          const bounceH = 0.24 + (i % 4) * 0.04;
          r = s.spread + (u - 0.5) * 0.18;
          y = WATER_BASE_Y + 4.0 * bounceH * u * (1 - u);
          vr = 0.18 / s.period;
          vy = (4.0 * bounceH * (1 - 2 * u)) / s.period;
        }

        pos.set(fountainLocalX + cos * r, y, sin * r);
        vel.set(cos * vr, vy, sin * vr);
        const speed = vel.length();
        if (speed > 0.001) {
          vel.multiplyScalar(1 / speed);
          quat.setFromUnitVectors(up, vel);
        } else {
          quat.identity();
        }
        const env = Math.sin(u * Math.PI);
        const rad = s.size * (0.45 + env * 0.75);
        scale.set(rad, rad * Math.min(2.4, 1 + speed * 0.2), rad);
        mat.compose(pos, quat, scale);
        inst.setMatrixAt(i, mat);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  });

  // All 16 lotus & lily clusters positioned cleanly inside water (zero stone-coping rim clipping!)
  const lilySpots: [number, number, number, boolean][] = [
    [-6.65, -1.65, 0.4, true],
    [-6.05, -2.35, 1.8, false],
    [-6.7, 1.65, 2.5, true],
    [-6.1, 2.45, 0.9, false],
    [-2.55, -3.45, 1.2, true],
    [-3.2, -3.65, 3.1, false],
    [-2.6, 3.4, 4.2, true],
    [-3.25, 3.65, 2.0, false],
    [2.6, -3.45, 0.7, true],
    [3.25, -3.65, 2.8, false],
    [6.65, -1.6, 1.4, true],
    [6.1, -2.35, 3.6, false],
    [6.7, 1.5, 2.2, true],
    [6.15, 2.3, 4.9, false],
    [2.55, 3.4, 1.1, true],
    [3.2, 3.65, 5.2, false],
  ];

  // 6 Shoreline rush grass & blooming Water-Iris clumps seated cleanly inside the water margin!
  const reedTufts: [number, number][] = [
    [-7.15, -1.25],
    [-7.1, 1.45],
    [7.15, -1.3],
    [7.1, 1.55],
    [-2.25, -4.05],
    [2.3, 4.05],
  ];
  const reedChunks = useMemo(() => {
    if (!parkSpatialCellSize) return [];
    const blades: ReedBlade[] = [];
    for (const [rx, rz] of reedTufts) {
      for (const [ox, oz, yaw, heightScale] of REED_BLADES) {
        blades.push({ x: rx + ox, z: rz + oz, yaw, heightScale });
      }
    }
    return partitionSpatialInstances(
      blades,
      parkSpatialCellSize,
      -centerX,
      -centerZ,
    );
  }, []);

  // Monolithic Abutment Lantern Piers completely wrapping the quay-wall + coping join (z = ±5.36) + Crown Piers (z = 0)
  const bridgeLanternPiers: [number, number, number, boolean][] = [
    [-1.38, bridgeArchY(-5.36), -5.36, true],
    [1.38, bridgeArchY(-5.36), -5.36, true],
    [-1.34, bridgeArchY(0), 0, false],
    [1.34, bridgeArchY(0), 0, false],
    [-1.38, bridgeArchY(5.36), 5.36, true],
    [1.38, bridgeArchY(5.36), 5.36, true],
  ];
  // Low sculpted entry newel bollards framing the exact promenade ramp foot (z = ±6.18)
  const bridgeEntryNewels: [number, number][] = [
    [-1.34, -6.18],
    [1.34, -6.18],
    [-1.34, 6.18],
    [1.34, 6.18],
  ];

  /**
   * Living Articulated European White Swan:
   * - Clean graceful face with ONLY 2 symmetrical expressive glossy eyes on the
   *   sides of the head (NO black forehead spider-dots!), flat tapered orange
   *   swan bill with sleek integrated dark base rim & nail tip.
   * - Articulated chest-hinged neck, independent curious looking head, gently
   *   breathing layered plumage wings & pulsing wake ripple!
   */
  const renderSwan = (idx: number) => (
    <group
      key={`swan-${idx}`}
      ref={(el) => {
        swanRefs.current[idx] = el;
      }}
      position={[4.5, WATER_BASE_Y, 0]}
      scale={0.86}
    >
      {/* Sculpted buoyant feathered torso with upturned tail plume */}
      <mesh
        geometry={shared.swanBodyGeo}
        material={shared.swanFeatherMat}
        castShadow
      />
      {/* Articulated gently breathing layered plumage wings */}
      <mesh
        ref={(el) => {
          swanWingLRefs.current[idx] = el;
        }}
        position={[0.142, 0.21, -0.02]}
        geometry={shared.swanWingLGeo}
        material={shared.swanFeatherMat}
        castShadow
      />
      <mesh
        ref={(el) => {
          swanWingRRefs.current[idx] = el;
        }}
        position={[-0.142, 0.21, -0.02]}
        geometry={shared.swanWingRGeo}
        material={shared.swanFeatherMat}
        castShadow
      />
      {/* Articulated Neck pivoted cleanly at the chest base (0, 0.14, 0.25) */}
      <group
        ref={(el) => {
          swanNeckRefs.current[idx] = el;
        }}
        position={[0, 0.14, 0.25]}
      >
        <mesh
          geometry={shared.swanNeckGeo}
          material={shared.swanFeatherMat}
          castShadow
        />
        {/* Articulated Head pivoted smoothly at the upper neck tip (0, 0.52, 0.135) */}
        <group
          ref={(el) => {
            swanHeadRefs.current[idx] = el;
          }}
          position={[0, 0.52, 0.135]}
        >
          {/* Sleek sculpted snowy-white swan cranium */}
          <mesh
            scale={[0.84, 0.9, 1.18]}
            material={shared.swanFeatherMat}
            castShadow
          >
            <sphereGeometry args={[0.056, 14, 12]} />
          </mesh>
          {/* EXACTLY TWO CLEAN SYMMETRICAL EXPRESSIVE GLOSSY EYES (Left & Right sides only!) */}
          {[-1, 1].map((side) => (
            <group key={`se-${side}`}>
              <mesh
                position={[side * 0.043, 0.008, 0.022]}
                material={shared.swanEyeMat}
              >
                <sphereGeometry args={[0.0095, 10, 8]} />
              </mesh>
              {/* Tiny bright specular life glint */}
              <mesh
                position={[side * 0.049, 0.011, 0.026]}
                material={shared.swanFeatherMat}
              >
                <sphereGeometry args={[0.0028, 6, 4]} />
              </mesh>
            </group>
          ))}
          {/* Sleek low dark rim tucked smoothly at the bill root (integrated with beak, NOT a forehead dot!) */}
          <mesh
            position={[0, -0.002, 0.062]}
            scale={[1.15, 0.52, 0.72]}
            material={shared.swanMaskMat}
          >
            <sphereGeometry args={[0.018, 8, 6]} />
          </mesh>
          {/* Graceful flat tapered orange swan bill + dark nail tip */}
          <mesh
            position={[0, -0.014, 0.104]}
            rotation={[Math.PI / 2 + 0.16, 0, 0]}
            scale={[1.12, 1.0, 0.56]}
            material={shared.swanBeakMat}
          >
            <cylinderGeometry args={[0.012, 0.022, 0.088, 12]} />
          </mesh>
          <mesh
            position={[0, -0.021, 0.146]}
            scale={[0.92, 0.5, 0.75]}
            material={shared.swanMaskMat}
          >
            <sphereGeometry args={[0.011, 8, 6]} />
          </mesh>
        </group>
      </group>
    </group>
  );

  return (
    <group name="EuropeanSwanLake" position={[centerX, 0, centerZ]}>
      {/* === 1. 360° CARVED LIMESTONE QUAY WALLS & CRYSTAL-CLEAR NATURAL POND === */}
      <mesh
        geometry={shared.westQuayGeo}
        material={shared.stoneMainMat}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={shared.eastQuayGeo}
        material={shared.stoneMainMat}
        castShadow
        receiveShadow
      />
      <mesh
        position={[0, 0.37, 0]}
        geometry={shared.westCopingGeo}
        material={shared.marbleLightMat}
        castShadow
      />
      <mesh
        position={[0, 0.37, 0]}
        geometry={shared.eastCopingGeo}
        material={shared.marbleLightMat}
        castShadow
      />
      {/* River-pebbled deep emerald lakebed */}
      <mesh
        position={[0, LAKE_BED_Y, 0]}
        scale={[lakeRx - 0.02, 1, lakeRz - 0.02]}
        geometry={shared.lakeDiscGeo}
        material={shared.lakeBedMat}
        receiveShadow
      />
      {/* Crystal-clear natural turquoise surface rendered cleanly OVER underwater Koi fins (renderOrder 2 & 3) */}
      <mesh
        position={[0, WATER_BASE_Y, 0]}
        scale={[lakeRx - 0.03, 1, lakeRz - 0.03]}
        geometry={shared.lakeDiscGeo}
        material={shared.waterBaseMat}
        renderOrder={2}
      />
      <mesh
        position={[0, WATER_SHIMMER_Y, 0]}
        scale={[lakeRx - 0.05, 1, lakeRz - 0.05]}
        geometry={shared.lakeDiscGeo}
        material={shared.waterShimmerMat}
        renderOrder={3}
      />

      {/* === 2. WEST-BASIN MARBLE LOTUS FOUNTAIN WITH DELICATE WATER ARCS === */}
      <group position={[fountainLocalX, 0, 0]}>
        <mesh position={[0, 0.38, 0]} material={shared.stoneMainMat} castShadow>
          <cylinderGeometry args={[0.56, 0.72, 0.72, 8]} />
        </mesh>
        <mesh
          position={[0, 0.76, 0]}
          material={shared.marbleLightMat}
          castShadow
        >
          <cylinderGeometry args={[0.96, 0.42, 0.24, 12]} />
        </mesh>
        <mesh position={[0, 0.96, 0]} material={shared.goldMat}>
          <cylinderGeometry args={[0.1, 0.18, 0.26, 10]} />
        </mesh>
        <mesh
          geometry={shared.plumeCoreGeo}
          material={shared.streamMat}
          renderOrder={4}
        />
        {shared.lakeArcGeos.map((geo, i) => (
          <mesh
            key={`larc-${i}`}
            geometry={geo}
            material={shared.streamMat}
            renderOrder={4}
          />
        ))}
        <mesh
          ref={plumeCrestRef}
          position={[0, 2.58, 0]}
          material={shared.dropletMat}
          renderOrder={4}
        >
          <sphereGeometry args={[0.052, 8, 6]} />
        </mesh>
      </group>

      {splashSpots.map(([rx, ry, rz], i) => (
        <mesh
          key={`ra-${i}`}
          ref={(el) => {
            rippleRefsA.current[i] = el;
          }}
          position={[rx, ry, rz]}
          geometry={shared.rippleRingGeo}
          material={shared.rippleMatA}
          renderOrder={4}
        />
      ))}
      {splashSpots.map(([rx, ry, rz], i) => (
        <mesh
          key={`rb-${i}`}
          ref={(el) => {
            rippleRefsB.current[i] = el;
          }}
          position={[rx, ry + 0.003, rz]}
          geometry={shared.rippleRingGeo}
          material={shared.rippleMatB}
          renderOrder={4}
        />
      ))}

      <instancedMesh
        ref={dropletsRef}
        args={[shared.dropletGeo, shared.dropletMat, seeds.length]}
        frustumCulled={false}
        renderOrder={4}
      />

      {/* === 3. 3 LIVING ARTICULATED SWANS & 24 CONTINUOUS-BODY S-SWIMMING KOI CARP === */}
      {renderSwan(0)}
      {renderSwan(1)}
      {renderSwan(2)}

      <group ref={koiSchoolGroupRef} name="LakeKoiSchool">
        {koiSchool.map((k, i) => {
          const skinMat = shared.koiSkinMats[k.pattern];
          const finMats = shared.koiFinMats[k.pattern];
          const fishScale = k.scale * 1.02;
          return (
            <group key={`koi-wrap-${i}`}>
              {/* Soft underwater drop shadow on pebbled lakebed */}
              <mesh
                ref={(el) => {
                  koiShadowRefs.current[i] = el;
                }}
                position={[k.cx + 0.04, LAKE_BED_Y + 0.008, k.cz + 0.04]}
                scale={[0.38 * fishScale, 1, 1.32 * fishScale]}
                geometry={shared.koiShadowGeo}
                material={shared.koiShadowMat}
                renderOrder={1}
              />
              <group
                ref={(el) => {
                  koiRootRefs.current[i] = el;
                }}
                position={[k.cx, k.depth, k.cz]}
                scale={fishScale}
              >
                {/* Single seamless continuous carp torso (GPU S-wave bends smoothly nose -> tail!) */}
                <mesh geometry={shared.koiBodyGeo} material={skinMat} />
                {/* Proper symmetrical 3D Koi eyes (left & right cheeks) + delicate mouth barbels */}
                {[-1, 1].map((side) => (
                  <group key={`eye-${side}`}>
                    <mesh
                      position={[side * 0.036, 0.014, 0.19]}
                      geometry={shared.koiEyeRingGeo}
                      material={shared.koiIrisMat}
                    />
                    <mesh
                      position={[side * 0.041, 0.016, 0.194]}
                      geometry={shared.koiPupilGeo}
                      material={shared.koiPupilMat}
                    />
                    <mesh
                      position={[side * 0.019, -0.01, 0.24]}
                      rotation={[0.35, 0, side * 0.95]}
                      geometry={shared.koiBarbelGeo}
                      material={shared.koiBarbelMat}
                    />
                  </group>
                ))}
                {/* Low sleek carp dorsal ridge (100% underwater, bends smoothly with spine!) */}
                <mesh
                  geometry={shared.koiDorsalGeo}
                  material={finMats.spine}
                  renderOrder={1}
                />
                {/* Graceful forked butterfly caudal tail fin pointing BACKWARD (-Z) & undulating smoothly */}
                <mesh
                  geometry={shared.koiCaudalGeo}
                  material={finMats.spine}
                  renderOrder={1}
                />
                {/* Broad fan-shaped translucent Koi pectoral fins hinged cleanly at shoulder joints */}
                <mesh
                  ref={(el) => {
                    koiFinLRefs.current[i] = el;
                  }}
                  position={[0.048, -0.012, 0.105]}
                  geometry={shared.koiPecLGeo}
                  material={finMats.side}
                  renderOrder={1}
                />
                <mesh
                  ref={(el) => {
                    koiFinRRefs.current[i] = el;
                  }}
                  position={[-0.048, -0.012, 0.105]}
                  geometry={shared.koiPecRGeo}
                  material={finMats.side}
                  renderOrder={1}
                />
                {/* Paired smaller ventral/pelvic fins */}
                <mesh
                  geometry={shared.koiPelvicLGeo}
                  material={finMats.side}
                  renderOrder={1}
                />
                <mesh
                  geometry={shared.koiPelvicRGeo}
                  material={finMats.side}
                  renderOrder={1}
                />
              </group>
            </group>
          );
        })}
      </group>

      {/* Botanical Sacred Lotus Clusters: Wavy Veined Pads, Elevated 24-Petal 3-Tier Blossoms, Buds & Cupped Leaves */}
      <StaticMeshBatcher
        name="LakeLotuses"
        batchKey="static"
        enabled={parkLakeBatch}
      >
        {lilySpots.map(([lx, lz, rot, bloom], idx) => {
          const isPink = idx % 2 === 0;
          const petalMat = isPink ? shared.lotusPinkMat : shared.lotusWhiteMat;
          const padScale = 0.86 + (idx % 3) * 0.12;
          return (
            <group
              key={`lily-${idx}`}
              position={[lx, WATER_SHIMMER_Y + 0.005, lz]}
              rotation={[0, rot, 0]}
            >
              {/* Organic ruffled veined floating lily pad */}
              <mesh
                scale={padScale}
                geometry={shared.lilyPadGeo}
                material={shared.lilyPadMat}
              />
              {bloom && (
                <>
                  {/* Proud 24-Petal 3-Tier Open Sacred Lotus Blossom rising gracefully on its own emerald stem! */}
                  <group position={[0.04, 0, 0.02]}>
                    <mesh
                      geometry={shared.lotusStemBloomGeo}
                      material={shared.lotusStemMat}
                    />
                    <group position={[0.025, 0.168, 0.012]} scale={1.08}>
                      {/* Sculpted green sepal calyx base connecting stem organically to petals */}
                      <mesh
                        position={[0, -0.014, 0]}
                        rotation={[Math.PI, 0, 0]}
                        material={shared.lotusStemMat}
                      >
                        <coneGeometry args={[0.046, 0.036, 8]} />
                      </mesh>
                      {/* Preserve all three petal tiers with one draw call per blossom. */}
                      <LotusPetals
                        geometry={shared.lilyPetalGeo}
                        material={petalMat}
                      />
                      {/* Fresh Botanical Chartreuse-Yellow Lotus Seed Pod (*Gương Sen*) */}
                      <mesh
                        position={[0, 0.03, 0]}
                        material={shared.lotusPodMat}
                      >
                        <cylinderGeometry args={[0.03, 0.015, 0.032, 12]} />
                      </mesh>
                      {/* Feathery Halo of 12 Glowing Golden Pollen Stamen Filaments */}
                      {Array.from({ length: 12 }, (_, si) => {
                        const sa = (si / 12) * Math.PI * 2;
                        return (
                          <mesh
                            key={`st-${si}`}
                            position={[
                              Math.cos(sa) * 0.036,
                              0.032,
                              Math.sin(sa) * 0.036,
                            ]}
                            material={shared.lotusStamenMat}
                          >
                            <sphereGeometry args={[0.0075, 6, 5]} />
                          </mesh>
                        );
                      })}
                    </group>
                  </group>

                  {/* Graceful Rising Pink/Ivory Lotus Bud (*Nụ Sen*) cleanly offset to the left */}
                  <group position={[-0.22, 0, -0.14]}>
                    <mesh
                      geometry={shared.lotusStemTallGeo}
                      material={shared.lotusStemMat}
                    />
                    <mesh
                      position={[0.05, 0.28, 0.025]}
                      rotation={[0.14, 0, -0.16]}
                      geometry={shared.lotusBudGeo}
                      material={petalMat}
                    />
                  </group>

                  {/* Elevated Cupped Umbrella Lotus Leaf (*Lá Sen vươn cao*) cleanly separated to the right */}
                  <group position={[0.25, 0, -0.16]}>
                    <mesh
                      geometry={shared.lotusStemLeafGeo}
                      material={shared.lotusStemMat}
                    />
                    <mesh
                      position={[-0.045, 0.155, -0.022]}
                      rotation={[0.14, rot * 0.6, 0.16]}
                      scale={0.88}
                      geometry={shared.lotusLeafGeo}
                      material={shared.lilyPadMat}
                    />
                  </group>
                </>
              )}
            </group>
          );
        })}
      </StaticMeshBatcher>

      {/* Lush Arching Shoreline Rush Grass Fans & Grounded-Stalk European Water-Iris */}
      <StaticMeshBatcher
        name="LakeReeds"
        batchKey="static"
        enabled={parkLakeBatch}
        spatialCellSize={16}
      >
        {reedChunks.map((chunk) => (
          <ReedChunk
            key={chunk.key}
            chunkKey={chunk.key}
            blades={chunk.items}
            geometry={shared.grassBladeGeo}
            material={shared.reedMat}
          />
        ))}
        {reedTufts.map(([rx, rz], ti) => {
          const irisMat =
            ti % 2 === 0 ? shared.irisVioletMat : shared.irisGoldMat;
          return (
            <group key={`reed-${ti}`} position={[rx, 0.15, rz]}>
              {!parkSpatialCellSize &&
                REED_BLADES.map(([ox, oz, yaw, hs], ri) => (
                  <mesh
                    key={ri}
                    position={[ox, 0, oz]}
                    rotation={[0, yaw, 0]}
                    scale={[1, hs, 1]}
                    geometry={shared.grassBladeGeo}
                    material={shared.reedMat}
                  />
                ))}
              {/* Real Grounded Flower Stalk + Calyx Cup holding the 6-Petal European Water-Iris! */}
              <mesh
                position={[0.02, 0.22, 0.04]}
                material={shared.lotusStemMat}
              >
                <cylinderGeometry args={[0.007, 0.01, 0.44, 6]} />
              </mesh>
              <group position={[0.02, 0.43, 0.04]}>
                <mesh
                  position={[0, -0.015, 0]}
                  rotation={[Math.PI, 0, 0]}
                  material={shared.lotusStemMat}
                >
                  <coneGeometry args={[0.024, 0.042, 6]} />
                </mesh>
                {[0, 1, 2].map((ip) => (
                  <group key={ip} rotation={[0, (ip / 3) * Math.PI * 2, 0]}>
                    <mesh
                      rotation={[0.38, 0, 0]}
                      scale={[0.56, 0.68, 0.56]}
                      geometry={shared.lilyPetalGeo}
                      material={irisMat}
                    />
                    <mesh
                      rotation={[-0.48, 0, 0]}
                      scale={[0.42, 0.62, 0.42]}
                      geometry={shared.lilyPetalGeo}
                      material={irisMat}
                    />
                  </group>
                ))}
              </group>
            </group>
          );
        })}
      </StaticMeshBatcher>

      {/* === 4. WALKABLE ARCHED VENETIAN MARBLE FOOTBRIDGE (ZERO WATER FLOODING!) === */}
      <StaticMeshBatcher
        name="VenetianMarbleBridge"
        batchKey="static"
        enabled={parkLakeBatch}
      >
        {bridgeSlabs.map((slab, si) => (
          <mesh
            key={`slab-${si}`}
            position={[0, slab.y - 0.04, slab.z]}
            rotation={[slab.pitch, 0, 0]}
            geometry={shared.deckSlabGeo}
            material={shared.cobbleDeckMat}
            castShadow
            receiveShadow
          />
        ))}
        {/* Smooth carved stone inner barrel-vault arch ceiling linking West & East lake basins */}
        <mesh
          geometry={shared.bridgeArchVaultGeo}
          material={shared.stoneMainMat}
          receiveShadow
        />
        {[-1.32, 1.32].map((sx) => (
          <group key={`bwall-${sx}`} position={[sx, 0, 0]}>
            <mesh
              geometry={shared.bridgeSideWallGeo}
              material={shared.marbleLightMat}
              castShadow
              receiveShadow
            />
            <mesh
              position={[sx > 0 ? 0.14 : -0.14, 1.12, 0]}
              material={shared.goldMat}
            >
              <boxGeometry args={[0.08, 0.26, 0.26]} />
            </mesh>
            <mesh
              geometry={shared.bridgeHandrailGeo}
              material={shared.marbleLightMat}
              castShadow
            />
          </group>
        ))}

        <instancedMesh
          ref={balustersRef}
          args={[
            shared.balusterGeo,
            shared.marbleLightMat,
            balusterMatrices.length,
          ]}
          castShadow
        />

        {/* Monolithic Quay-Joint Abutment Piers (z = ±5.36 grounded to lakebed) & Crown Piers (z = 0 perched cleanly on top of the open arch!) */}
        {bridgeLanternPiers.map(([px, py, pz, isAbutment], pi) => {
          const w = isAbutment ? 0.52 : 0.44;
          const d = isAbutment ? 0.64 : 0.46;
          const shaftBottom = isAbutment ? 0 : py - 0.14;
          const shaftH = py + 1.18 - shaftBottom;
          return (
            <group key={`bpier-${pi}`} position={[px, 0, pz]}>
              <mesh
                position={[0, shaftBottom + shaftH / 2, 0]}
                material={shared.stoneMainMat}
                castShadow
              >
                <boxGeometry args={[w, shaftH, d]} />
              </mesh>
              <mesh
                position={[0, py + 1.2, 0]}
                material={shared.marbleLightMat}
              >
                <boxGeometry args={[w + 0.1, 0.11, d + 0.1]} />
              </mesh>
              <group position={[0, py + 1.42, 0]}>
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
                <mesh position={[0, 0.28, 0]} material={shared.goldMat}>
                  <sphereGeometry args={[0.036, 7, 6]} />
                </mesh>
              </group>
            </group>
          );
        })}

        {/* Sculpted Low Marble Entry Newel Posts anchoring the Bridge Ramp Foot (z = ±6.18) */}
        {bridgeEntryNewels.map(([nx, nz], ni) => (
          <group key={`bnewel-${ni}`} position={[nx, 0, nz]}>
            <mesh
              position={[0, 0.52, 0]}
              material={shared.stoneMainMat}
              castShadow
            >
              <boxGeometry args={[0.36, 1.04, 0.36]} />
            </mesh>
            <mesh position={[0, 1.08, 0]} material={shared.marbleLightMat}>
              <boxGeometry args={[0.44, 0.1, 0.44]} />
            </mesh>
            <mesh position={[0, 1.22, 0]} material={shared.marbleLightMat}>
              <sphereGeometry args={[0.11, 10, 8]} />
            </mesh>
          </group>
        ))}
      </StaticMeshBatcher>
    </group>
  );
});
