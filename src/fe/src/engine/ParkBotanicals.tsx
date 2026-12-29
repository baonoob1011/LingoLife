import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { localPlayerRuntime } from "./multiplayerRuntime";
import {
  parkAnimationSchedule,
  parkLod,
  parkSpatialCellSize,
} from "./parkOptimizationFlags";
import { shouldUpdateCosmetic } from "./spatial/CosmeticAnimationBudget";
import { selectFoliageLod } from "./spatial/FoliageLod";
import { distanceSqPointToAabbXZ } from "./spatial/WorldSpatialIndex";
import { partitionSpatialInstances } from "./spatial/SpatialInstancePartition";
import {
  registerStaticWorldObject,
  unregisterStaticWorldObject,
} from "./spatial/VisibilityRegistry";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type Material,
} from "three";
import type { ParkTextureSet } from "./parkTextures";

export type TreePlacement = {
  x: number;
  z: number;
  scale?: number;
  seed?: number;
  leanX?: number;
  leanZ?: number;
};

interface OakInstance {
  x: number;

  z: number;

  matrix: Matrix4;

  color: Color;
}

function OakChunk({
  chunkKey,
  instances,
  geometry,
  material,
  meshRefs,
  index,
}: {
  chunkKey: string;
  instances: readonly OakInstance[];
  geometry: BufferGeometry;
  material: Material;
  meshRefs: { current: (InstancedMesh | null)[] };
  index: number;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    instances.forEach((instance, i) => {
      mesh.setMatrixAt(i, instance.matrix);
      mesh.setColorAt(i, instance.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    meshRefs.current[index] = mesh;
    const id = `park:oak:${chunkKey}`;
    registerStaticWorldObject(id, mesh, "foliage");
    return () => {
      unregisterStaticWorldObject(id);
      meshRefs.current[index] = null;
    };
  }, [chunkKey, index, instances, meshRefs]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, instances.length]}
    />
  );
}

export type FlowerTuftSpec = {
  x: number;
  y: number;
  z: number;
  scale?: number;
  color: string;
};

export type VineClusterSpec = {
  x: number;
  y: number;
  z: number;
  scale?: number;
  color: string;
};

export type ShrubSpec = {
  x: number;
  y?: number;
  z: number;
  scale?: number;
  color?: string;
};

type FoliageWindMode =
  "canopy" | "cypress" | "flower" | "willow" | "floret3d" | "bloom3d";

/**
 * Injects a multi-layered GPU rolling park-breeze + high-frequency leaf-flutter
 * vertex shader AND optional backlit petal subsurface-translucency glow into
 * instanced botanical materials (zero CPU cost, 60 FPS!).
 */
function attachFoliageWindShader(
  mat: MeshStandardMaterial,
  timeUniform: { value: number },
  mode: FoliageWindMode,
  amplitude: number,
  translucentStrength = 0,
): void {
  const flexExpr =
    mode === "flower"
      ? `float wStem = clamp(position.y, 0.0, 1.0);
      float wFlex = wStem * wStem;`
      : mode === "bloom3d"
        ? `float wFlex = 0.78;`
        : mode === "floret3d"
          ? `float wFlex = 0.65 + smoothstep(0.45, 4.6, wY) * 0.55;`
          : mode === "willow"
            ? `float wHang = clamp(-position.y, 0.0, 1.0);
      float wFlex = wHang * wHang;`
            : mode === "cypress"
              ? `float wFlex = smoothstep(0.65, 5.2, wY) * (0.5 + clamp(length(position), 0.0, 1.0) * 0.5);`
              : `float wEdge = clamp(length(position) * 1.42, 0.0, 1.0);
      float wHeight = 0.55 + smoothstep(0.45, 4.6, wY) * 0.65;
      float wFlex = wEdge * wHeight;`;

  mat.customProgramCacheKey = () => `park-foliage-wind-${mode}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = timeUniform;
    shader.uniforms.uWindAmp = { value: amplitude };
    shader.uniforms.uTranslucentStrength = { value: translucentStrength };
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      uniform float uWindTime;
      uniform float uWindAmp;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      float wX = mvPosition.x;
      float wY = mvPosition.y;
      float wZ = mvPosition.z;
      float wGust =
        sin(uWindTime * 1.48 + wX * 0.24 + wZ * 0.19) * 0.65 +
        sin(uWindTime * 0.74 - wX * 0.13 + wZ * 0.16) * 0.35;
      float wFlutter =
        sin(uWindTime * 4.7 + wX * 2.3 + wZ * 2.7 + wY * 1.8) * 0.34 +
        cos(uWindTime * 6.4 + wX * 3.3 - wZ * 2.2) * 0.16;
      ${flexExpr}
      mvPosition.x += (wGust * 0.85 + wFlutter * 0.44) * wFlex * uWindAmp;
      mvPosition.z += (wGust * 0.52 - wFlutter * 0.38) * wFlex * uWindAmp;
      mvPosition.y += (wFlutter * 0.28 + sin(uWindTime * 2.1 + wX + wZ) * 0.12) * wFlex * uWindAmp * 0.55;
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`,
    );

    // Preserve transferred spherical outward normals on both sides of curved
    // foliage puffs so intersecting fronds NEVER create a hard dark/bright seam!
    if (mode === "canopy" || mode === "cypress" || mode === "flower") {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
        normal = normalize( vNormal );
        nonPerturbedNormal = normal;`,
      );
    }

    // Subtle sunlit subsurface scattering so cherry blossoms & garden petals glow
    // softly instead of turning dark grey when backlit against the blue sky!
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
      uniform float uTranslucentStrength;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * uTranslucentStrength;`,
    );
  };
}

/* ============================================================================
   AAA VOLUMETRIC CURVED FOLIAGE PUFFS (SPHERICAL NORMAL TRANSFER — ZERO X SEAMS!)
   AND REAL 3D SCULPTED CHERRY BLOSSOM FLORETS & LAYERED GARDEN ROSE BLOOMS
   ============================================================================ */

/**
 * Builds a soft 3D domed botanical foliage/blossom puff made of 3 organically
 * curved, outwardly cupped frond shells arranged around 360° with **spherical
 * normal transfer** (`normalize(pos + (0, 0.36, 0))`).
 * Completely eliminates the harsh dark/bright vertical intersection line seen on
 * flat 90°-crossed billboard planes!
 */
function createVolumetricFoliagePuffGeometry(seg = 4): BufferGeometry {
  const fronds = 3;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const vPos = new Vector3();
  const vNorm = new Vector3();
  const q = new Quaternion();
  const e = new Euler();

  const tiltAngles = [0.38, -0.34, 0.32];
  const rollAngles = [0.16, -0.22, 0.12];

  for (let f = 0; f < fronds; f++) {
    const yaw = (f / fronds) * Math.PI * 2 + 0.25;
    e.set(tiltAngles[f], yaw, rollAngles[f], "YXZ");
    q.setFromEuler(e);

    const baseIdx = positions.length / 3;
    for (let iy = 0; iy <= seg; iy++) {
      const v = iy / seg;
      const ly = v - 0.5;
      for (let ix = 0; ix <= seg; ix++) {
        const u = ix / seg;
        const lx = u - 0.5;
        // Gentle domed organic cupping (no flat stiff paper cards!)
        const lz = (0.14 - (lx * lx + ly * ly) * 0.52) * (f % 2 === 0 ? 1 : -1);
        vPos.set(lx, ly, lz).applyQuaternion(q);

        // Smooth volumetric outward normal transfer -> seamless sunlight wrap across cluster!
        vNorm.set(vPos.x, vPos.y + 0.38, vPos.z).normalize();

        positions.push(vPos.x, vPos.y, vPos.z);
        normals.push(vNorm.x, vNorm.y, vNorm.z);
        uvs.push(u, v);
      }
    }

    const stride = seg + 1;
    for (let iy = 0; iy < seg; iy++) {
      for (let ix = 0; ix < seg; ix++) {
        const a = baseIdx + iy * stride + ix;
        const b = baseIdx + (iy + 1) * stride + ix;
        const c = baseIdx + (iy + 1) * stride + (ix + 1);
        const d = baseIdx + iy * stride + (ix + 1);
        indices.push(a, d, b, b, d, c);
      }
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geo.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds a graceful 3-fin curved botanical flower-bed tuft rooted at `y = 0`
 * bowing gently outward toward its sunlit blossoms, with smooth upward-blended
 * spherical normals (zero sharp flat-card intersection seams!).
 */
function createCurvedFlowerTuftGeometry(): BufferGeometry {
  const segX = 2;
  const segY = 4;
  const fins = 3;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const vNorm = new Vector3();

  for (let f = 0; f < fins; f++) {
    const yaw = (f / fins) * Math.PI;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const baseIdx = positions.length / 3;

    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY; // 0 = soil base, 1 = bloom crown top
      const y = v * 0.96;
      // Graceful botanical outward droop curve toward top
      const bow = v * v * 0.14 * (f % 2 === 0 ? 1 : -1);
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const lx = (u - 0.5) * (0.86 + v * 0.24);
        const lz = bow - (u - 0.5) * (u - 0.5) * 0.22;

        const wx = lx * cosY + lz * sinY;
        const wz = -lx * sinY + lz * cosY;
        vNorm.set(wx * 0.65, 0.85, wz * 0.65).normalize();

        positions.push(wx, y, wz);
        normals.push(vNorm.x, vNorm.y, vNorm.z);
        uvs.push(u, v);
      }
    }

    const stride = segX + 1;
    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = baseIdx + iy * stride + ix;
        const b = baseIdx + (iy + 1) * stride + ix;
        const c = baseIdx + (iy + 1) * stride + (ix + 1);
        const d = baseIdx + iy * stride + (ix + 1);
        indices.push(a, d, b, b, d, c);
      }
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geo.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * TRUE 3D SCULPTED 5-PETAL CUPPED SAKURA CHERRY BLOSSOM FLORET!
 * Built with 5 individual curved, heart-notched (emarginate) 3D petals cupping
 * gracefully around a crimson-rose throat + 8 delicate 3D golden-tipped stamen
 * filaments — baked with smooth vertex colors so close-ups look genuinely real!
 */
function create3DSakuraFloretGeometry(): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cThroat = new Color("#cc4f7b");
  const cMid = new Color("#fbd0df");
  const cTip = new Color("#fffafd");
  const cStamenBase = new Color("#fff0f5");
  const cAnther = new Color("#f7c244");
  const tmp = new Color();

  const segL = 4;
  const segW = 4;

  // 5 individual cupped, heart-notched 3D sakura petals
  for (let p = 0; p < 5; p++) {
    const ang = (p / 5) * Math.PI * 2;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const baseIdx = positions.length / 3;

    for (let il = 0; il <= segL; il++) {
      const u = il / segL; // 0 = flower center throat, 1 = outer notched petal tip
      for (let iw = 0; iw <= segW; iw++) {
        const w = (iw / segW) * 2 - 1; // -1 .. +1 across petal width
        const absW = Math.abs(w);

        // Classic heart-notched sakura petal outline (apical V-notch at u=1, w=0!)
        const notchPull = u > 0.65 ? (1 - absW) * (u - 0.65) * 0.048 : 0;
        const rLen = 0.012 + u * 0.112 - notchPull;
        const halfWidth = Math.sin(Math.pow(u, 0.72) * Math.PI * 0.86) * 0.056;
        const lat = w * halfWidth;

        // 3D graceful upward cup + slight outer petal reflex + cupped cross-arch!
        const liftY =
          Math.sin(u * Math.PI * 0.72) * 0.046 +
          absW * absW * 0.016 * u -
          Math.max(0, u - 0.75) * 0.025;

        const px = rLen * cosA - lat * sinA;
        const pz = rLen * sinA + lat * cosA;
        positions.push(px, liftY, pz);

        if (u < 0.34) {
          tmp.copy(cThroat).lerp(cMid, u / 0.34);
        } else {
          tmp.copy(cMid).lerp(cTip, (u - 0.34) / 0.66);
        }
        colors.push(tmp.r, tmp.g, tmp.b);
      }
    }

    const stride = segW + 1;
    for (let il = 0; il < segL; il++) {
      for (let iw = 0; iw < segW; iw++) {
        const a = baseIdx + il * stride + iw;
        const b = baseIdx + (il + 1) * stride + iw;
        const c = baseIdx + (il + 1) * stride + (iw + 1);
        const d = baseIdx + il * stride + (iw + 1);
        indices.push(a, d, b, b, d, c);
      }
    }
  }

  // 8 delicate 3D golden-tipped stamen filaments curving up from the center throat
  for (let s = 0; s < 8; s++) {
    const sa = (s / 8) * Math.PI * 2 + 0.31;
    const cs = Math.cos(sa);
    const sn = Math.sin(sa);
    const tipR = 0.028 + (s % 2) * 0.01;
    const tipY = 0.042 + (s % 2) * 0.008;
    const hw = 0.0055;
    const baseIdx = positions.length / 3;

    // Tiny slender tapered filament ribbon + golden anther head
    positions.push(
      -sn * hw * 0.5,
      0.006,
      cs * hw * 0.5,
      sn * hw * 0.5,
      0.006,
      -cs * hw * 0.5,
      cs * tipR - sn * hw,
      tipY,
      sn * tipR + cs * hw,
      cs * tipR + sn * hw,
      tipY,
      sn * tipR - cs * hw,
      cs * (tipR + 0.009),
      tipY + 0.009,
      sn * (tipR + 0.009),
    );
    colors.push(
      cStamenBase.r,
      cStamenBase.g,
      cStamenBase.b,
      cStamenBase.r,
      cStamenBase.g,
      cStamenBase.b,
      cAnther.r,
      cAnther.g,
      cAnther.b,
      cAnther.r,
      cAnther.g,
      cAnther.b,
      cAnther.r,
      cAnther.g,
      cAnther.b,
    );
    indices.push(
      baseIdx,
      baseIdx + 1,
      baseIdx + 2,
      baseIdx + 1,
      baseIdx + 3,
      baseIdx + 2,
      baseIdx + 2,
      baseIdx + 3,
      baseIdx + 4,
    );
  }

  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geo.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * TRUE 3D SCULPTED MULTI-LAYERED GARDEN ROSE / PEONY BLOOM!
 * 3 concentric spiral tiers of curved cupped 3D petals (15 individual sculpted
 * petals per flower!) baked with neutral inner-cup shading so `instanceColor`
 * tints every parterre rose crimson, blush, ivory, lavender, or gold naturally.
 */
function create3DGardenBloomGeometry(): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cCore = new Color("#8e808a");
  const cMid = new Color("#e2d8df");
  const cEdge = new Color("#ffffff");
  const tmp = new Color();

  const tiers = [
    {
      count: 4,
      rOut: 0.042,
      hCup: 0.056,
      openTilt: 0.42,
      rotOff: 0.0,
      shade: 0.2,
    },
    {
      count: 5,
      rOut: 0.072,
      hCup: 0.062,
      openTilt: 0.84,
      rotOff: 0.55,
      shade: 0.58,
    },
    {
      count: 6,
      rOut: 0.104,
      hCup: 0.052,
      openTilt: 1.24,
      rotOff: 0.25,
      shade: 0.92,
    },
  ];

  const segL = 3;
  const segW = 3;

  for (const tier of tiers) {
    for (let p = 0; p < tier.count; p++) {
      const ang = (p / tier.count) * Math.PI * 2 + tier.rotOff;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const baseIdx = positions.length / 3;

      for (let il = 0; il <= segL; il++) {
        const u = il / segL;
        for (let iw = 0; iw <= segW; iw++) {
          const w = (iw / segW) * 2 - 1;
          const absW = Math.abs(w);

          // Spiral cupped rose petal curving gently up then reflexing gracefully at the rim
          const rad =
            (0.008 + u * tier.rOut) * Math.sin(tier.openTilt + u * 0.35);
          const halfW =
            Math.sin(Math.pow(u, 0.65) * Math.PI * 0.9) * tier.rOut * 0.72;
          const lat = w * halfW;
          const cupZ = -absW * absW * tier.rOut * 0.26;
          const y =
            Math.pow(u, 0.85) * tier.hCup -
            Math.max(0, u - 0.7) * tier.openTilt * 0.024;

          const px = (rad + cupZ) * cosA - lat * sinA;
          const pz = (rad + cupZ) * sinA + lat * cosA;
          positions.push(px, y, pz);

          const lum = tier.shade * 0.55 + u * 0.45;
          if (lum < 0.5) {
            tmp.copy(cCore).lerp(cMid, lum * 2);
          } else {
            tmp.copy(cMid).lerp(cEdge, (lum - 0.5) * 2);
          }
          colors.push(tmp.r, tmp.g, tmp.b);
        }
      }

      const stride = segW + 1;
      for (let il = 0; il < segL; il++) {
        for (let iw = 0; iw < segW; iw++) {
          const a = baseIdx + il * stride + iw;
          const b = baseIdx + (il + 1) * stride + iw;
          const c = baseIdx + (il + 1) * stride + (iw + 1);
          const d = baseIdx + il * stride + (iw + 1);
          indices.push(a, d, b, b, d, c);
        }
      }
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geo.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeRand(seed: number) {
  let s = Math.max(1, Math.floor(seed * 9973) % 2147483647);
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Places a single 3D curved volumetric foliage/blossom puff (already 3-frond
 * domed with smooth spherical normal transfer — zero flat crossed-plane seams!).
 */
function pushVolumetricCluster(
  mats: Matrix4[],
  colors: Color[],
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  yaw: number,
  tilt: number,
  tintHex: string,
) {
  const m = new Matrix4();
  const q = new Quaternion().setFromEuler(
    new Euler(tilt, yaw, tilt * 0.4, "YXZ"),
  );
  m.compose(new Vector3(x, y, z), q, new Vector3(w, h, w));
  mats.push(m);
  colors.push(new Color(tintHex));
}

/**
 * Adds a realistic gnarled branching woody skeleton (flared root base, curved
 * main trunk, and 5–6 angled spreading limbs) into the shared wood InstancedMesh.
 */
function pushBranchingTrunk(
  woodMats: Matrix4[],
  x: number,
  z: number,
  scale: number,
  trunkH: number,
  baseR: number,
  branchCount: number,
  branchSpread: number,
  leanX: number,
  leanZ: number,
  rand: () => number,
): Vector3[] {
  const up = new Vector3(0, 1, 0);
  const dir = new Vector3();
  const pos = new Vector3();
  const quat = new Quaternion();
  const sc = new Vector3();

  const addLimb = (a: Vector3, b: Vector3, rad: number) => {
    dir.subVectors(b, a);
    const len = dir.length();
    if (len < 0.01) return;
    pos.addVectors(a, b).multiplyScalar(0.5);
    dir.multiplyScalar(1 / len);
    quat.setFromUnitVectors(up, dir);
    sc.set(rad, len, rad);
    const m = new Matrix4();
    m.compose(pos, quat, sc);
    woodMats.push(m);
  };

  // Flared root buttresses gripping the earth naturally
  const p0 = new Vector3(x, -0.05, z);
  const pMid = new Vector3(
    x + leanX * 0.45 * scale,
    trunkH * 0.48 * scale,
    z + leanZ * 0.45 * scale,
  );
  const pTop = new Vector3(
    x + leanX * scale,
    trunkH * scale,
    z + leanZ * scale,
  );
  addLimb(p0, pMid, baseR * 1.12 * scale);
  addLimb(pMid, pTop, baseR * 0.82 * scale);

  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + rand() * 0.4;
    const rootOut = new Vector3(
      x + Math.cos(a) * baseR * 1.9 * scale,
      -0.02,
      z + Math.sin(a) * baseR * 1.9 * scale,
    );
    const rootJoin = new Vector3(x, 0.55 * scale, z);
    addLimb(rootOut, rootJoin, baseR * 0.55 * scale);
  }

  // Spreading sculptural primary & secondary limbs holding the leafy crown
  const tips: Vector3[] = [];
  for (let b = 0; b < branchCount; b++) {
    const ang = (b / branchCount) * Math.PI * 2 + (rand() - 0.5) * 0.42;
    const elev = (0.85 + rand() * 0.72) * scale;
    const reach = branchSpread * (0.78 + rand() * 0.36) * scale;
    const bStart = pTop.clone().lerp(pMid, 0.12 + rand() * 0.2);
    const bTip = new Vector3(
      bStart.x + Math.cos(ang) * reach,
      bStart.y + elev,
      bStart.z + Math.sin(ang) * reach,
    );
    addLimb(bStart, bTip, baseR * 0.48 * scale);
    tips.push(bTip);

    // Secondary forked sub-branch for rich natural crown structure
    const subAng = ang + (b % 2 === 0 ? 0.55 : -0.55);
    const subTip = new Vector3(
      bTip.x + Math.cos(subAng) * reach * 0.52,
      bTip.y + (0.45 + rand() * 0.4) * scale,
      bTip.z + Math.sin(subAng) * reach * 0.52,
    );
    addLimb(bTip, subTip, baseR * 0.28 * scale);
    tips.push(subTip);
  }
  return tips;
}

/**
 * AAA-style procedural European Park Botanical System:
 * - Multi-branched gnarled European Oak / Linden shade trees with 3D curved
 *   spherical-normal volumetric leaf puffs (ZERO harsh flat-card seams!).
 * - Romantic lakeside Weeping Willows with arched wooden boughs & gently
 *   swaying cascading willow frond curtains.
 * - Branching Sakura & Magnolia blossom trees combining 512px painterly notched
 *   sakura sprays (with subsurface backlit translucency!) + hundreds of real 3D
 *   sculpted 5-petal cupped cherry blossom florets with golden stamens!
 * - Feathered organic Tuscan Italian Cypresses.
 * - Curved 3-fin botanical flower beds crowned with real 3D layered spiral
 *   garden roses & peonies!
 */
export const ParkBotanicals = memo(function ParkBotanicals({
  textures,
  oaks,
  willows,
  blossoms,
  cypresses,
  flowers,
  vines,
  shrubs = [],
}: {
  textures: ParkTextureSet;
  oaks: readonly TreePlacement[];
  willows: readonly TreePlacement[];
  blossoms: readonly TreePlacement[];
  cypresses: readonly TreePlacement[];
  flowers: readonly FlowerTuftSpec[];
  vines: readonly VineClusterSpec[];
  shrubs?: readonly ShrubSpec[];
}) {
  const woodRef = useRef<InstancedMesh>(null);
  const oakLeavesRef = useRef<InstancedMesh>(null);
  const blossomsRef = useRef<InstancedMesh>(null);
  const sakura3DRef = useRef<InstancedMesh>(null);
  const willowFrondsRef = useRef<InstancedMesh>(null);
  const cypressRef = useRef<InstancedMesh>(null);
  const flowersRef = useRef<InstancedMesh>(null);
  const blooms3DRef = useRef<InstancedMesh>(null);
  const shadowsRef = useRef<InstancedMesh>(null);
  const windTimeUniform = useMemo(() => ({ value: 0 }), []);

  const shared = useMemo(() => {
    const geos: BufferGeometry[] = [];
    const mats: Material[] = [];
    const regGeo = <T extends BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const regMat = <T extends Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    const woodGeo = regGeo(new CylinderGeometry(0.76, 1.0, 1.0, 8));
    // Soft 3D curved domed botanical puff with spherical outward normal transfer (ZERO X seams!)
    const puffGeo = regGeo(createVolumetricFoliagePuffGeometry());
    const puffLod1Geo = parkLod
      ? regGeo(createVolumetricFoliagePuffGeometry(2))
      : puffGeo;
    const puffLod2Geo = parkLod
      ? regGeo(createVolumetricFoliagePuffGeometry(1))
      : puffGeo;
    // Real 3D sculpted 5-petal cupped sakura cherry blossom floret with golden stamens
    const sakura3DGeo = regGeo(create3DSakuraFloretGeometry());
    // Real 3D sculpted 3-tier cupped garden rose / peony bloom
    const bloom3DGeo = regGeo(create3DGardenBloomGeometry());
    // Subdivided hanging willow curtain bends smoothly like silky weeping tendrils from top to tip
    const frondGeo = regGeo(new PlaneGeometry(1, 1, 1, 4));
    frondGeo.translate(0, -0.46, 0);
    // Curved 3-fin botanical flower tuft rooted at y = 0
    const flowerGeo = regGeo(createCurvedFlowerTuftGeometry());
    const shadowDiscGeo = regGeo(new PlaneGeometry(1, 1));
    shadowDiscGeo.rotateX(-Math.PI / 2);

    const woodMat = regMat(
      new MeshStandardMaterial({
        map: textures.barkMap,
        bumpMap: textures.barkBump,
        bumpScale: 0.055,
        roughness: 0.92,
      }),
    );
    const oakLeafMat = regMat(
      new MeshStandardMaterial({
        map: textures.oakLeafMap,
        alphaTest: 0.34,
        side: DoubleSide,
        roughness: 0.78,
      }),
    );
    attachFoliageWindShader(oakLeafMat, windTimeUniform, "canopy", 0.16, 0.06);

    const blossomMat = regMat(
      new MeshStandardMaterial({
        map: textures.blossomLeafMap,
        alphaTest: 0.32,
        side: DoubleSide,
        roughness: 0.64,
      }),
    );
    attachFoliageWindShader(blossomMat, windTimeUniform, "canopy", 0.19, 0.16);

    const sakura3DMat = regMat(
      new MeshStandardMaterial({
        vertexColors: true,
        side: DoubleSide,
        roughness: 0.56,
        metalness: 0.02,
      }),
    );
    attachFoliageWindShader(
      sakura3DMat,
      windTimeUniform,
      "floret3d",
      0.19,
      0.16,
    );

    const willowFrondMat = regMat(
      new MeshStandardMaterial({
        map: textures.willowFrondMap,
        alphaTest: 0.34,
        side: DoubleSide,
        roughness: 0.84,
      }),
    );
    attachFoliageWindShader(
      willowFrondMat,
      windTimeUniform,
      "willow",
      0.25,
      0.05,
    );

    const cypressMat = regMat(
      new MeshStandardMaterial({
        map: textures.cypressFoliageMap,
        alphaTest: 0.36,
        side: DoubleSide,
        roughness: 0.86,
      }),
    );
    attachFoliageWindShader(cypressMat, windTimeUniform, "cypress", 0.16, 0.04);

    const flowerMat = regMat(
      new MeshStandardMaterial({
        map: textures.flowerTuftMap,
        alphaTest: 0.34,
        side: DoubleSide,
        roughness: 0.68,
      }),
    );
    attachFoliageWindShader(flowerMat, windTimeUniform, "flower", 0.11, 0.1);

    const bloom3DMat = regMat(
      new MeshStandardMaterial({
        vertexColors: true,
        side: DoubleSide,
        roughness: 0.58,
        metalness: 0.02,
      }),
    );
    attachFoliageWindShader(bloom3DMat, windTimeUniform, "bloom3d", 0.11, 0.12);

    const shadowDiscMat = regMat(
      new MeshStandardMaterial({
        map: textures.treeShadowMap,
        transparent: true,
        opacity: 0.88,
        roughness: 0.98,
        depthWrite: false,
      }),
    );

    return {
      geos,
      mats,
      woodGeo,
      puffGeo,
      puffLod1Geo,
      puffLod2Geo,
      sakura3DGeo,
      bloom3DGeo,
      frondGeo,
      flowerGeo,
      shadowDiscGeo,
      woodMat,
      oakLeafMat,
      blossomMat,
      sakura3DMat,
      willowFrondMat,
      cypressMat,
      flowerMat,
      bloom3DMat,
      shadowDiscMat,
    };
  }, [textures, windTimeUniform]);

  useEffect(
    () => () => {
      shared.geos.forEach((g) => g.dispose());
      shared.mats.forEach((m) => m.dispose());
    },
    [shared],
  );

  // Precompute all organic tree skeletons, volumetric puffs, real 3D blossoms & flower tufts
  const batches = useMemo(() => {
    const woodMats: Matrix4[] = [];
    const oakMats: Matrix4[] = [];
    const oakCols: Color[] = [];
    const blossomMats: Matrix4[] = [];
    const blossomCols: Color[] = [];
    const sakura3DMats: Matrix4[] = [];
    const sakura3DCols: Color[] = [];
    const frondBases: {
      pos: Vector3;
      yaw: number;
      tilt: number;
      w: number;
      h: number;
      phase: number;
    }[] = [];
    const frondCols: Color[] = [];
    const cypMats: Matrix4[] = [];
    const cypCols: Color[] = [];
    const flwMats: Matrix4[] = [];
    const flwCols: Color[] = [];
    const bloom3DMats: Matrix4[] = [];
    const bloom3DCols: Color[] = [];
    const shadowMats: Matrix4[] = [];

    const pushGroundShadow = (x: number, z: number, diameter: number) => {
      const m = new Matrix4();
      m.compose(
        new Vector3(x, 0.036, z),
        new Quaternion(),
        new Vector3(diameter, 1, diameter),
      );
      shadowMats.push(m);
    };

    const push3DFloret = (
      x: number,
      y: number,
      z: number,
      sc: number,
      rx: number,
      ry: number,
      rz: number,
      tintHex: string,
    ) => {
      const m = new Matrix4();
      const q = new Quaternion().setFromEuler(new Euler(rx, ry, rz, "YXZ"));
      m.compose(new Vector3(x, y, z), q, new Vector3(sc, sc, sc));
      sakura3DMats.push(m);
      sakura3DCols.push(new Color(tintHex));
    };

    const oakSunPalette = [
      "#84a078",
      "#9fb88d",
      "#b7cd9f",
      "#cfe0b6",
      "#e4f0cc",
    ];
    const willowPalette = ["#a4c486", "#bad89b", "#cde5ab", "#93b577"];
    const blossomPalette = ["#ffe2ec", "#fff0f5", "#fff9fb", "#ffd2e2"];
    const floretTints = ["#ffffff", "#fff2f7", "#ffe4ee", "#ffd6e6"];

    // 1. Majestic European Oak / Linden Shade Trees (full layered canopy + soft AO ground shadow!)
    oaks.forEach((tree, idx) => {
      const sc = tree.scale ?? 1;
      const rand = makeRand((tree.seed ?? idx + 1) * 17);
      pushGroundShadow(tree.x, tree.z, 5.2 * sc);
      const tips = pushBranchingTrunk(
        woodMats,
        tree.x,
        tree.z,
        sc,
        2.5,
        0.24,
        6,
        1.55,
        tree.leanX ?? (rand() - 0.5) * 0.25,
        tree.leanZ ?? (rand() - 0.5) * 0.25,
        rand,
      );
      tips.forEach((tip, ti) => {
        for (let k = 0; k < 3; k++) {
          const jx = (rand() - 0.5) * 0.95 * sc;
          const jy = (rand() - 0.35) * 0.72 * sc;
          const jz = (rand() - 0.5) * 0.95 * sc;
          const cardSz = (1.72 + rand() * 0.72) * sc;
          const shadeIdx = Math.min(
            oakSunPalette.length - 1,
            Math.max(
              0,
              Math.floor(((tip.y + jy) / (5.2 * sc)) * oakSunPalette.length),
            ),
          );
          pushVolumetricCluster(
            oakMats,
            oakCols,
            tip.x + jx,
            tip.y + jy,
            tip.z + jz,
            cardSz,
            cardSz * 0.92,
            rand() * Math.PI * 2,
            (rand() - 0.5) * 0.55,
            oakSunPalette[(shadeIdx + ti) % oakSunPalette.length],
          );
        }
      });
      for (let c = 0; c < 8; c++) {
        const a = (c / 8) * Math.PI * 2 + rand() * 0.4;
        const r = (0.3 + rand() * 0.95) * sc;
        pushVolumetricCluster(
          oakMats,
          oakCols,
          tree.x + Math.cos(a) * r,
          (4.55 + rand() * 1.15) * sc,
          tree.z + Math.sin(a) * r,
          (1.9 + rand() * 0.52) * sc,
          (1.72 + rand() * 0.45) * sc,
          rand() * Math.PI * 2,
          (rand() - 0.5) * 0.42,
          oakSunPalette[3 + (c % 2)],
        );
      }
    });

    // 2. Romantic Cascading Lakeside Weeping Willows
    willows.forEach((tree, idx) => {
      const sc = tree.scale ?? 1;
      const rand = makeRand((tree.seed ?? idx + 1) * 31);
      pushGroundShadow(tree.x, tree.z, 4.6 * sc);
      const tips = pushBranchingTrunk(
        woodMats,
        tree.x,
        tree.z,
        sc,
        2.3,
        0.25,
        6,
        1.65,
        tree.leanX ?? 0,
        tree.leanZ ?? 0,
        rand,
      );
      tips.forEach((tip, ti) => {
        for (let k = 0; k < 2; k++) {
          pushVolumetricCluster(
            oakMats,
            oakCols,
            tip.x + (rand() - 0.5) * 0.5 * sc,
            tip.y + (0.28 + k * 0.25) * sc,
            tip.z + (rand() - 0.5) * 0.5 * sc,
            (1.66 + rand() * 0.55) * sc,
            (1.48 + rand() * 0.45) * sc,
            rand() * Math.PI * 2,
            (rand() - 0.5) * 0.45,
            willowPalette[(ti + k) % willowPalette.length],
          );
        }
      });
      for (let f = 0; f < 22; f++) {
        const ang = (f / 22) * Math.PI * 2 + (rand() - 0.5) * 0.2;
        const rad = (1.12 + (f % 3) * 0.44 + rand() * 0.25) * sc;
        const fy = (3.45 + rand() * 0.85) * sc;
        const fx = tree.x + (tree.leanX ?? 0) * sc + Math.cos(ang) * rad;
        const fz = tree.z + (tree.leanZ ?? 0) * sc + Math.sin(ang) * rad;
        const w = (1.1 + rand() * 0.38) * sc;
        const h = (2.3 + rand() * 0.85) * sc;
        frondBases.push({
          pos: new Vector3(fx, fy, fz),
          yaw: ang + Math.PI / 2,
          tilt: 0.14 + rand() * 0.12,
          w,
          h,
          phase: f * 0.65 + idx * 2.1,
        });
        frondCols.push(new Color(willowPalette[f % willowPalette.length]));
      }
    });

    // 3. Branching Sakura & Magnolia Cherry Blossom Trees
    //    (Curved spherical-normal blossom clouds + hundreds of REAL 3D sculpted 5-petal florets!)
    blossoms.forEach((tree, idx) => {
      const sc = tree.scale ?? 1;
      const rand = makeRand((tree.seed ?? idx + 1) * 53);
      pushGroundShadow(tree.x, tree.z, 4.1 * sc);
      const tips = pushBranchingTrunk(
        woodMats,
        tree.x,
        tree.z,
        sc,
        2.05,
        0.19,
        5,
        1.42,
        tree.leanX ?? (rand() - 0.5) * 0.28,
        tree.leanZ ?? (rand() - 0.5) * 0.28,
        rand,
      );
      tips.forEach((tip, ti) => {
        for (let k = 0; k < 3; k++) {
          const cx = tip.x + (rand() - 0.5) * 0.78 * sc;
          const cy = tip.y + (rand() - 0.28) * 0.56 * sc;
          const cz = tip.z + (rand() - 0.5) * 0.78 * sc;
          const cardSz = (1.52 + rand() * 0.62) * sc;
          pushVolumetricCluster(
            blossomMats,
            blossomCols,
            cx,
            cy,
            cz,
            cardSz,
            cardSz * 0.9,
            rand() * Math.PI * 2,
            (rand() - 0.5) * 0.52,
            blossomPalette[(ti + k) % blossomPalette.length],
          );

          // Scatter 2 real 3D cupped 5-petal sakura florets right around each outer blossom sprig!
          for (let fl = 0; fl < 2; fl++) {
            const fa = rand() * Math.PI * 2;
            const fr = (0.36 + rand() * 0.42) * sc;
            const fyOff = (rand() - 0.42) * 0.48 * sc;
            // Face blossoms naturally outward & gently downward so looking up reveals the stamens!
            push3DFloret(
              cx + Math.cos(fa) * fr,
              cy + fyOff,
              cz + Math.sin(fa) * fr,
              (0.95 + rand() * 0.65) * sc,
              Math.PI * 0.55 + (rand() - 0.5) * 0.9,
              fa + Math.PI * 0.5,
              (rand() - 0.5) * 0.8,
              floretTints[(ti + k + fl) % floretTints.length],
            );
          }
        }
      });
      for (let c = 0; c < 6; c++) {
        const a = (c / 6) * Math.PI * 2 + 0.5;
        const cx = tree.x + Math.cos(a) * 0.55 * sc;
        const cy = (3.75 + rand() * 0.65) * sc;
        const cz = tree.z + Math.sin(a) * 0.55 * sc;
        pushVolumetricCluster(
          blossomMats,
          blossomCols,
          cx,
          cy,
          cz,
          1.66 * sc,
          1.44 * sc,
          rand() * Math.PI * 2,
          (rand() - 0.5) * 0.35,
          blossomPalette[c % blossomPalette.length],
        );
      }
    });

    // 4. Climbing Pergola Wisteria & Rose Vines (volumetric sprays + real 3D florets!) + Park Shrubs
    vines.forEach((v, vi) => {
      const sz = v.scale ?? 0.95;
      const rand = makeRand((vi + 11) * 43);
      pushVolumetricCluster(
        blossomMats,
        blossomCols,
        v.x,
        v.y,
        v.z,
        sz,
        sz * 1.12,
        vi * 0.7,
        0.18,
        v.color,
      );
      // Add 3 sculpted 3D cupped blossoms clinging directly onto every trellis cluster!
      for (let k = 0; k < 3; k++) {
        const a = rand() * Math.PI * 2;
        const r = sz * (0.18 + rand() * 0.24);
        push3DFloret(
          v.x + Math.cos(a) * r,
          v.y + (rand() - 0.5) * sz * 0.36,
          v.z + Math.sin(a) * r,
          0.78 + rand() * 0.52,
          Math.PI * 0.65 + (rand() - 0.5) * 0.85,
          rand() * Math.PI * 2,
          (rand() - 0.5) * 0.7,
          v.color,
        );
      }
    });
    shrubs.forEach((sh, si) => {
      const sz = sh.scale ?? 0.95;
      pushVolumetricCluster(
        oakMats,
        oakCols,
        sh.x,
        (sh.y ?? 0) + sz * 0.42,
        sh.z,
        sz,
        sz * 0.82,
        si * 0.9,
        0.14,
        sh.color ?? oakSunPalette[1 + (si % 3)],
      );
    });

    // 5. Feathered Organic Tuscan Italian Cypresses
    cypresses.forEach((tree, idx) => {
      const sc = tree.scale ?? 1;
      const rand = makeRand((tree.seed ?? idx + 1) * 71);
      pushGroundShadow(tree.x, tree.z, 2.2 * sc);
      const stem = new Matrix4();
      stem.compose(
        new Vector3(tree.x, 1.8 * sc, tree.z),
        new Quaternion(),
        new Vector3(0.11 * sc, 3.6 * sc, 0.11 * sc),
      );
      woodMats.push(stem);

      const tiers = 10;
      for (let t = 0; t < tiers; t++) {
        const frac = t / (tiers - 1);
        const y = (0.9 + frac * 4.4) * sc;
        const widthProfile = Math.sin(
          Math.pow(frac, 0.72) * Math.PI * 0.88 + 0.22,
        );
        const w = (0.4 + widthProfile * 1.0) * sc;
        const h = (0.95 + (1 - frac * 0.35) * 0.55) * sc;
        pushVolumetricCluster(
          cypMats,
          cypCols,
          tree.x + (rand() - 0.5) * 0.12 * sc,
          y,
          tree.z + (rand() - 0.5) * 0.12 * sc,
          w,
          h,
          t * 0.85 + rand() * 0.5,
          (rand() - 0.5) * 0.18,
          t > 6 ? "#d8ebd0" : t > 3 ? "#bad1b2" : "#9db897",
        );
      }
    });

    // 6. Curved 3-Fin Botanical Flower Tufts + Real 3D Layered Spiral Garden Rose Blooms!
    const flwPos = new Vector3();
    const flwQuat = new Quaternion();
    const flwEuler = new Euler();
    const flwSc = new Vector3();
    flowers.forEach((fl, fi) => {
      const s = fl.scale ?? 0.62;
      const rand = makeRand((fi + 7) * 97);
      const baseYaw = (fi * 1.13) % Math.PI;
      const col = new Color(fl.color);

      flwPos.set(fl.x, fl.y, fl.z);
      flwEuler.set(0, baseYaw, 0);
      flwQuat.setFromEuler(flwEuler);
      flwSc.set(s, s * 0.95, s);
      const m = new Matrix4();
      m.compose(flwPos, flwQuat, flwSc);
      flwMats.push(m);
      flwCols.push(col);

      // Crown every flower tuft with 2 genuine 3D sculpted layered rose/peony blooms!
      for (let b = 0; b < 2; b++) {
        const ba = baseYaw + b * 2.8 + rand() * 0.7;
        const br = s * (0.14 + rand() * 0.18);
        const by = fl.y + s * (0.64 + rand() * 0.22);
        const bSc = s * (1.28 + rand() * 0.42);
        const bm = new Matrix4();
        const bq = new Quaternion().setFromEuler(
          new Euler(
            (rand() - 0.5) * 0.42,
            rand() * Math.PI * 2,
            (rand() - 0.5) * 0.42,
          ),
        );
        bm.compose(
          new Vector3(fl.x + Math.cos(ba) * br, by, fl.z + Math.sin(ba) * br),
          bq,
          new Vector3(bSc, bSc, bSc),
        );
        bloom3DMats.push(bm);
        bloom3DCols.push(col);
      }
    });

    return {
      woodMats,
      oakMats,
      oakCols,
      blossomMats,
      blossomCols,
      sakura3DMats,
      sakura3DCols,
      frondBases,
      frondCols,
      cypMats,
      cypCols,
      flwMats,
      flwCols,
      bloom3DMats,
      bloom3DCols,
      shadowMats,
    };
  }, [oaks, willows, blossoms, cypresses, flowers, vines, shrubs]);

  const oakChunks = useMemo(() => {
    if (!parkSpatialCellSize) return [];
    const instances = batches.oakMats.map((matrix, i) => ({
      x: matrix.elements[12],
      z: matrix.elements[14],
      matrix,
      color: batches.oakCols[i],
    }));
    return partitionSpatialInstances(instances, parkSpatialCellSize);
  }, [batches]);
  const oakChunkRefs = useRef<(InstancedMesh | null)[]>([]);

  useLayoutEffect(() => {
    const apply = (
      mesh: InstancedMesh | null,
      mats: Matrix4[],
      cols?: Color[],
    ) => {
      if (!mesh) return;
      mats.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        if (cols && cols[i]) mesh.setColorAt(i, cols[i]);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingBox();
      mesh.computeBoundingSphere();
    };
    apply(woodRef.current, batches.woodMats);
    apply(oakLeavesRef.current, batches.oakMats, batches.oakCols);
    apply(blossomsRef.current, batches.blossomMats, batches.blossomCols);
    apply(sakura3DRef.current, batches.sakura3DMats, batches.sakura3DCols);
    apply(cypressRef.current, batches.cypMats, batches.cypCols);
    apply(flowersRef.current, batches.flwMats, batches.flwCols);
    apply(blooms3DRef.current, batches.bloom3DMats, batches.bloom3DCols);
    apply(shadowsRef.current, batches.shadowMats);

    const fInst = willowFrondsRef.current;
    if (fInst) {
      const m = new Matrix4();
      const q = new Quaternion();
      const e = new Euler();
      const sc = new Vector3();
      batches.frondBases.forEach((fb, i) => {
        e.set(fb.tilt, fb.yaw, 0, "YXZ");
        q.setFromEuler(e);
        sc.set(fb.w, fb.h, 1);
        m.compose(fb.pos, q, sc);
        fInst.setMatrixAt(i, m);
        fInst.setColorAt(i, batches.frondCols[i]);
      });
      fInst.instanceMatrix.needsUpdate = true;
      if (fInst.instanceColor) fInst.instanceColor.needsUpdate = true;
      fInst.computeBoundingSphere();
    }
  }, [batches]);

  // Subtle living breeze swaying the hanging weeping willow frond curtains
  const swayScratch = useMemo(
    () => ({
      m: new Matrix4(),
      q: new Quaternion(),
      e: new Euler(),
      sc: new Vector3(),
    }),
    [],
  );
  const lastSwayUpdate = useRef(-Infinity);
  const foliageLodLevels = useRef<[0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2]>([0, 0, 0]);
  const oakChunkLodLevels = useRef<(0 | 1 | 2)[]>([]);
  useEffect(() => {
    oakChunkLodLevels.current = [];
  }, [oakChunks]);
  const willowBounds = useMemo(() => {
    const bounds = {
      minX: Infinity,
      minY: 0,
      minZ: Infinity,
      maxX: -Infinity,
      maxY: 8,
      maxZ: -Infinity,
    };
    for (const frond of batches.frondBases) {
      bounds.minX = Math.min(bounds.minX, frond.pos.x - frond.w);
      bounds.maxX = Math.max(bounds.maxX, frond.pos.x + frond.w);
      bounds.minZ = Math.min(bounds.minZ, frond.pos.z - frond.w);
      bounds.maxZ = Math.max(bounds.maxZ, frond.pos.z + frond.w);
    }
    return bounds;
  }, [batches]);

  useFrame(({ clock, camera, size }) => {
    if (localPlayerRuntime.indoor) return;
    const t = clock.elapsedTime;
    // Drive the live rolling GPU wind field across ALL oaks, blossoms, 3D florets, cypresses, vines & flowers!
    windTimeUniform.value = t;

    if (parkLod) {
      for (let i = 0; i < 3; i++) {
        const mesh =
          i === 0
            ? oakLeavesRef.current
            : i === 1
              ? blossomsRef.current
              : cypressRef.current;
        const box = mesh?.boundingBox;
        if (!mesh || !box) continue;
        const dx = Math.max(
          box.min.x - camera.position.x,
          0,
          camera.position.x - box.max.x,
        );
        const dz = Math.max(
          box.min.z - camera.position.z,
          0,
          camera.position.z - box.max.z,
        );
        const distanceSq = dx * dx + dz * dz;
        const distance = Math.max(1, Math.sqrt(distanceSq));
        const projectedDiameterPx =
          (4 * camera.projectionMatrix.elements[5] * size.height) /
          (2 * distance);
        const next = selectFoliageLod(
          distanceSq,
          projectedDiameterPx,
          foliageLodLevels.current[i],
        );
        if (next === foliageLodLevels.current[i]) continue;
        foliageLodLevels.current[i] = next;
        mesh.geometry =
          next === 0
            ? shared.puffGeo
            : next === 1
              ? shared.puffLod1Geo
              : shared.puffLod2Geo;
        mesh.computeBoundingSphere();
      }
      for (let i = 0; i < oakChunkRefs.current.length; i++) {
        const mesh = oakChunkRefs.current[i];
        const box = mesh?.boundingBox;
        if (!mesh || !box) continue;
        const dx = Math.max(
          box.min.x - camera.position.x,
          0,
          camera.position.x - box.max.x,
        );
        const dz = Math.max(
          box.min.z - camera.position.z,
          0,
          camera.position.z - box.max.z,
        );
        const distanceSq = dx * dx + dz * dz;
        const projectedDiameterPx =
          (2 * camera.projectionMatrix.elements[5] * size.height) /
          Math.max(1, Math.sqrt(distanceSq));
        const previous = oakChunkLodLevels.current[i] ?? 0;
        const next = selectFoliageLod(
          distanceSq,
          projectedDiameterPx,
          previous,
        );
        if (next === previous) continue;
        oakChunkLodLevels.current[i] = next;
        mesh.geometry =
          next === 0
            ? shared.puffGeo
            : next === 1
              ? shared.puffLod1Geo
              : shared.puffLod2Geo;
        mesh.computeBoundingSphere();
      }
    }

    const fInst = willowFrondsRef.current;
    if (!fInst || batches.frondBases.length === 0) return;
    if (
      parkAnimationSchedule &&
      !shouldUpdateCosmetic(
        t,
        lastSwayUpdate.current,
        distanceSqPointToAabbXZ(
          camera.position.x,
          camera.position.z,
          willowBounds,
        ),
      )
    ) {
      return;
    }
    lastSwayUpdate.current = t;
    const { m, q, e, sc } = swayScratch;
    for (let i = 0; i < batches.frondBases.length; i++) {
      const fb = batches.frondBases[i];
      const breeze = Math.sin(t * 1.4 + fb.phase) * 0.055;
      e.set(fb.tilt + breeze * 0.45, fb.yaw, breeze, "YXZ");
      q.setFromEuler(e);
      sc.set(fb.w, fb.h, 1);
      m.compose(fb.pos, q, sc);
      fInst.setMatrixAt(i, m);
    }
    fInst.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="EuropeanParkBotanicals">
      {batches.woodMats.length > 0 && (
        <instancedMesh
          ref={woodRef}
          args={[shared.woodGeo, shared.woodMat, batches.woodMats.length]}
          castShadow
          receiveShadow
        />
      )}
      {!parkSpatialCellSize && batches.oakMats.length > 0 && (
        <instancedMesh
          ref={oakLeavesRef}
          args={[shared.puffGeo, shared.oakLeafMat, batches.oakMats.length]}
        />
      )}
      {oakChunks.map((chunk, index) => (
        <OakChunk
          key={chunk.key}
          chunkKey={chunk.key}
          instances={chunk.items}
          geometry={shared.puffGeo}
          material={shared.oakLeafMat}
          meshRefs={oakChunkRefs}
          index={index}
        />
      ))}
      {batches.blossomMats.length > 0 && (
        <instancedMesh
          ref={blossomsRef}
          args={[shared.puffGeo, shared.blossomMat, batches.blossomMats.length]}
        />
      )}
      {batches.sakura3DMats.length > 0 && (
        <instancedMesh
          ref={sakura3DRef}
          args={[
            shared.sakura3DGeo,
            shared.sakura3DMat,
            batches.sakura3DMats.length,
          ]}
        />
      )}
      {batches.frondBases.length > 0 && (
        <instancedMesh
          ref={willowFrondsRef}
          args={[
            shared.frondGeo,
            shared.willowFrondMat,
            batches.frondBases.length,
          ]}
        />
      )}
      {batches.cypMats.length > 0 && (
        <instancedMesh
          ref={cypressRef}
          args={[shared.puffGeo, shared.cypressMat, batches.cypMats.length]}
        />
      )}
      {batches.flwMats.length > 0 && (
        <instancedMesh
          ref={flowersRef}
          args={[shared.flowerGeo, shared.flowerMat, batches.flwMats.length]}
        />
      )}
      {batches.bloom3DMats.length > 0 && (
        <instancedMesh
          ref={blooms3DRef}
          args={[
            shared.bloom3DGeo,
            shared.bloom3DMat,
            batches.bloom3DMats.length,
          ]}
        />
      )}
      {batches.shadowMats.length > 0 && (
        <instancedMesh
          ref={shadowsRef}
          args={[
            shared.shadowDiscGeo,
            shared.shadowDiscMat,
            batches.shadowMats.length,
          ]}
        />
      )}
    </group>
  );
});
