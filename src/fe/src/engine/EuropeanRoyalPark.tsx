import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshStandardMaterial,
  OctahedronGeometry,
  Path,
  Quaternion,
  SRGBColorSpace,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import type { CathedralTextureSet } from "./cathedralTextures";
import { EuropeanParkLake } from "./EuropeanParkLake";
import {
  ParkBotanicals,
  type FlowerTuftSpec,
  type ShrubSpec,
  type TreePlacement,
  type VineClusterSpec,
} from "./ParkBotanicals";
import type { ParkTextureSet } from "./parkTextures";
import { ParkWildlife } from "./ParkWildlife";
import { RoyalParkGrandGate } from "./RoyalParkGrandGate";
import { RoyalParkMonument } from "./RoyalParkMonument";
import { EUROPEAN_PARK_BOUNDS } from "./southExtension";
import { VersaillesReflectionFountain } from "./VersaillesReflectionFountain";
import { StaticMeshBatcher } from "./spatial/StaticMeshBatcher";

const {
  minX,
  maxX,
  minZ,
  maxZ,
  centerX,
  centerZ,
  southGardenZ,
  orangerieZ,
  westGateMinZ,
  westGateMaxZ,
  westSouthGateMinZ,
  westSouthGateMaxZ,
  westSouth2GateMinZ,
  westSouth2GateMaxZ,
  eastGateMinZ,
  eastGateMaxZ,
  eastSouthGateMinZ,
  eastSouthGateMaxZ,
  eastSouth2GateMinZ,
  eastSouth2GateMaxZ,
  lakeRx,
  lakeRz,
} = EUROPEAN_PARK_BOUNDS;

/** Builds a smooth curved elliptical promenade ring or stone edging hugging the oval Swan Lake. */
function createOvalRingGeometry(
  innerRx: number,
  innerRz: number,
  outerRx: number,
  outerRz: number,
  height: number,
): ExtrudeGeometry {
  const outer = new Shape();
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const x = Math.cos(a) * outerRx;
    const y = Math.sin(a) * outerRz;
    if (i === 0) outer.moveTo(x, y);
    else outer.lineTo(x, y);
  }
  outer.closePath();

  const hole = new Path();
  for (let i = steps; i >= 0; i--) {
    const a = (i / steps) * Math.PI * 2;
    const x = Math.cos(a) * innerRx;
    const y = Math.sin(a) * innerRz;
    if (i === steps) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  outer.holes.push(hole);

  const geo = new ExtrudeGeometry(outer, {
    depth: height,
    bevelEnabled: false,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a clean single-quadrant elliptical curb arc that stops cleanly at cardinal avenues (zero curb bars across walkways!). */
function createOvalArcCurbGeometry(
  innerRx: number,
  innerRz: number,
  outerRx: number,
  outerRz: number,
  height: number,
  startAng: number,
  endAng: number,
): ExtrudeGeometry {
  const steps = 18;
  const shape = new Shape();
  for (let i = 0; i <= steps; i++) {
    const a = startAng + (i / steps) * (endAng - startAng);
    const x = Math.cos(a) * outerRx;
    const y = Math.sin(a) * outerRz;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const a = startAng + (i / steps) * (endAng - startAng);
    const x = Math.cos(a) * innerRx;
    const y = Math.sin(a) * innerRz;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Striped cream-and-forest-green Parisian café parasol canvas texture. */
function createBistroParasolTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const stripes = 10;
  const sw = c.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#f7f0e0" : "#1c4d37";
    ctx.fillRect(i * sw, 0, sw + 1, c.height);
  }
  // Subtle scalloped gold trim along the parasol lower hem
  ctx.fillStyle = "#dfb959";
  ctx.fillRect(0, c.height - 10, c.width, 10);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Sculpted classical French Medici marble garden urn (`LatheGeometry` profile). */
function createMediciUrnGeometry(): LatheGeometry {
  const pts = [
    new Vector2(0.01, 0.0),
    new Vector2(0.22, 0.0),
    new Vector2(0.2, 0.06),
    new Vector2(0.11, 0.14),
    new Vector2(0.14, 0.22),
    new Vector2(0.26, 0.36),
    new Vector2(0.29, 0.48),
    new Vector2(0.35, 0.56),
    new Vector2(0.27, 0.56),
    new Vector2(0.21, 0.44),
  ];
  const geo = new LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

function createParkMapBoardTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#132e24";
  ctx.fillRect(0, 0, 768, 512);
  ctx.strokeStyle = "#e0bc5c";
  ctx.lineWidth = 12;
  ctx.strokeRect(18, 18, 732, 476);

  ctx.fillStyle = "#fae4a5";
  ctx.textAlign = "center";
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillText("JARDIN ROYAL PARK", 384, 90);

  ctx.fillStyle = "#cbe3d5";
  ctx.font = "600 24px Arial, sans-serif";
  ctx.fillText("GRAND EUROPEAN BOTANICAL GARDENS & SWAN LAKE", 384, 134);

  ctx.strokeStyle = "#e0bc5c88";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(96, 162);
  ctx.lineTo(672, 162);
  ctx.stroke();

  ctx.fillStyle = "#fff8e4";
  ctx.font = "27px Arial, sans-serif";
  ctx.fillText("• Swan Lake & Venetian Marble Footbridge", 384, 224);
  ctx.fillText("• Lakeside Belvedere Marble Rotunda Gazebo", 384, 274);
  ctx.fillText("• Sunken Versailles Rose & Reflection Fountain", 384, 324);
  ctx.fillText("• La Victoire Grand Classical Sculpture & Exedra", 384, 374);

  ctx.fillStyle = "#f2cf72";
  ctx.font = "italic 26px Georgia, serif";
  ctx.fillText("“Pause beneath the oaks and enjoy the serenity.”", 384, 448);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

type AmbientSpriteSeed = {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  yBase: number;
  speed: number;
  phase: number;
  size: number;
};

function createParkAmbientSeeds(count: number): AmbientSpriteSeed[] {
  const list: AmbientSpriteSeed[] = [];
  let s = 90517;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    list.push({
      cx: 31.6 + rand() * 32.0,
      cz: 20.6 + rand() * 45.8,
      rx: 0.7 + rand() * 1.6,
      rz: 0.6 + rand() * 1.4,
      yBase: 1.45 + rand() * 2.25,
      speed: 0.42 + rand() * 0.85,
      phase: rand() * Math.PI * 2,
      size: 0.032 + rand() * 0.026,
    });
  }
  return list;
}

type BalustradeSeg = {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
};

function PerimeterPiers({
  segment,
  gatePiers,
  geometry,
  materials,
}: {
  segment: BalustradeSeg;
  gatePiers: readonly [number, number][];
  geometry: readonly [BufferGeometry, BufferGeometry, BufferGeometry];
  materials: readonly [Material, Material, Material];
}) {
  const shaft = useRef<InstancedMesh>(null);
  const cap = useRef<InstancedMesh>(null);
  const glow = useRef<InstancedMesh>(null);
  const positions = useMemo(() => {
    const dx = segment.x2 - segment.x1;
    const dz = segment.z2 - segment.z1;
    const count = Math.max(2, Math.round(Math.hypot(dx, dz) / 3.6));
    const points: [number, number][] = [];
    for (let i = 0; i <= count; i++) {
      const x = segment.x1 + (dx * i) / count;
      const z = segment.z1 + (dz * i) / count;
      const tallGatePier =
        (Math.abs(x - minX) < 0.05 &&
          (Math.abs(z - westGateMinZ) < 0.1 ||
            Math.abs(z - westGateMaxZ) < 0.1)) ||
        gatePiers.some(
          ([gx, gz]) => Math.abs(x - gx) < 0.1 && Math.abs(z - gz) < 0.1,
        );
      if (!tallGatePier) points.push([x, z]);
    }
    return points;
  }, [segment, gatePiers]);

  useLayoutEffect(() => {
    const meshes = [shaft.current, cap.current, glow.current];
    const heights = [0.68, 1.4, 1.59];
    const matrix = new Matrix4();
    meshes.forEach((mesh, part) => {
      if (!mesh) return;
      positions.forEach(([x, z], i) => {
        mesh.setMatrixAt(i, matrix.makeTranslation(x, heights[part], z));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [positions]);

  return (
    <>
      <instancedMesh
        ref={shaft}
        args={[geometry[0], materials[0], positions.length]}
        castShadow
        dispose={null}
      />
      <instancedMesh
        ref={cap}
        args={[geometry[1], materials[1], positions.length]}
        dispose={null}
      />
      <instancedMesh
        ref={glow}
        args={[geometry[2], materials[2], positions.length]}
        dispose={null}
      />
    </>
  );
}

/**
 * Grand Expanded European Royal Park (`Jardin Royal · St. Maple Park`,
 * `34.8m × 48.4m`, spanning ALL 3 East South rows):
 * - Textured dappled turf, Parisian crushed-limestone gravel paths, procedural
 *   cobblestone avenues & crisp cut-stone walkway border curbs.
 * - Full instanced Parisian wrought-iron balustrade pickets with gilded spear
 *   finials, glowing globe piers, and tall lantern-crowned gate piers on all 6
 *   park entrances (+ rose-draped botanical entrance arches on Middle South Ave).
 * - Multi-branched European Oaks, swaying lakeside Weeping Willows, airy Sakura
 *   & Magnolia blossom trees, feathered Tuscan Cypresses, radial tree ground
 *   shadows, low ornamental shrubs & crossed multi-petal flower beds.
 * - North Zone: Sculpted Swan Lake, Lotus Fountain, 3 gliding white swans,
 *   Venetian Marble Footbridge & East Lakeside Marble Belvedere Rotunda.
 * - Middle Zone: Flowing Circular Versailles Reflection Fountain, 4 sunken rose
 *   parterres, Arched West Rose Colonnade Gallery, off-path Parisian Blossom
 *   Café Bistro alcoves & Wallace drinking fountain.
 * - South Zone: Versailles-style Crystal Orangerie Glass Conservatory (arched
 *   lattice mullions, visible indoor citrus trees in Versailles planters,
 *   hanging chandeliers & `ORANGERIE ROYALE` plaque) + Oak Arboretum & Obelisks.
 */
export const EuropeanRoyalPark = memo(function EuropeanRoyalPark({
  night,
  textures,
  parkTextures,
}: {
  night: boolean;
  textures: CathedralTextureSet;
  parkTextures: ParkTextureSet;
}) {
  const spritesRef = useRef<InstancedMesh>(null);
  const balPicketsRef = useRef<InstancedMesh>(null);
  const balFinialsRef = useRef<InstancedMesh>(null);
  const ambientSeeds = useMemo(() => createParkAmbientSeeds(156), []);

  const perimeterSegments = useMemo<BalustradeSeg[]>(
    () => [
      // West frontage with 3 grand entrances (Swan Lake, Rose Colonnade, South Arboretum)
      { x1: minX, z1: minZ, x2: minX, z2: westGateMinZ },
      { x1: minX, z1: westGateMaxZ, x2: minX, z2: westSouthGateMinZ },
      { x1: minX, z1: westSouthGateMaxZ, x2: minX, z2: westSouth2GateMinZ },
      { x1: minX, z1: westSouth2GateMaxZ, x2: minX, z2: maxZ },
      // East frontage with 3 open entrances
      { x1: maxX, z1: minZ, x2: maxX, z2: eastGateMinZ },
      { x1: maxX, z1: eastGateMaxZ, x2: maxX, z2: eastSouthGateMinZ },
      { x1: maxX, z1: eastSouthGateMaxZ, x2: maxX, z2: eastSouth2GateMinZ },
      { x1: maxX, z1: eastSouth2GateMaxZ, x2: maxX, z2: maxZ },
      // Continuous South Balustrade along z = 68.0 framing the Crystal Orangerie
      { x1: minX, z1: maxZ, x2: maxX, z2: maxZ },
    ],
    [],
  );

  // Secondary tall sculpted stone gate piers framing all 5 non-main park entrances
  const secondaryGatePiers = useMemo<[number, number][]>(
    () => [
      [minX, westSouthGateMinZ],
      [minX, westSouthGateMaxZ],
      [minX, westSouth2GateMinZ],
      [minX, westSouth2GateMaxZ],
      [maxX, eastGateMinZ],
      [maxX, eastGateMaxZ],
      [maxX, eastSouthGateMinZ],
      [maxX, eastSouthGateMaxZ],
      [maxX, eastSouth2GateMinZ],
      [maxX, eastSouth2GateMaxZ],
    ],
    [],
  );

  // Harmonious European botanical composition across ALL 3 Zones (60 trees, 100% inside green turf)
  const botanicalLayout = useMemo(() => {
    const oaks: TreePlacement[] = [
      // North lakeside outer turf flanking Swan Lake
      { x: 42.6, z: 20.4, scale: 0.96, seed: 15 },
      { x: 52.6, z: 20.4, scale: 0.96, seed: 16 },
      // Middle Zone outer & inner lawn flanks
      { x: 32.8, z: 38.6, scale: 1.06, seed: 11 },
      { x: 62.4, z: 38.6, scale: 1.08, seed: 22 },
      { x: 38.4, z: 38.4, scale: 0.92, seed: 77 },
      { x: 56.8, z: 38.4, scale: 0.92, seed: 88 },
      { x: 33.2, z: 51.0, scale: 1.12, seed: 33 },
      { x: 62.0, z: 51.0, scale: 1.1, seed: 44 },
      { x: 36.4, z: 51.8, scale: 0.96, seed: 55 },
      { x: 58.8, z: 51.8, scale: 0.96, seed: 66 },
      // South Arboretum inner & deep corner oak grove
      { x: 38.0, z: 53.6, scale: 1.06, seed: 93 },
      { x: 57.2, z: 53.6, scale: 1.06, seed: 94 },
      { x: 32.6, z: 65.6, scale: 1.22, seed: 91 },
      { x: 62.6, z: 65.6, scale: 1.22, seed: 92 },
      { x: 32.8, z: 63.1, scale: 1.04, seed: 95 },
      { x: 62.4, z: 63.1, scale: 1.04, seed: 96 },
    ];

    const willows: TreePlacement[] = [
      { x: 55.6, z: 22.3, scale: 1.04, seed: 101, leanX: -0.36, leanZ: 0.25 },
      { x: 55.6, z: 34.9, scale: 1.04, seed: 102, leanX: -0.36, leanZ: -0.25 },
      { x: 39.6, z: 22.3, scale: 0.96, seed: 103, leanX: 0.36, leanZ: 0.25 },
      { x: 39.6, z: 34.9, scale: 0.96, seed: 104, leanX: 0.36, leanZ: -0.25 },
    ];

    const blossoms: TreePlacement[] = [
      // North Zone outer corner Sakura blossoms
      { x: 31.3, z: 20.4, scale: 0.98, seed: 201 },
      { x: 31.3, z: 36.8, scale: 0.96, seed: 202 },
      { x: 63.9, z: 20.4, scale: 0.98, seed: 203 },
      { x: 63.9, z: 36.8, scale: 0.96, seed: 204 },
      // Transition blossoms framing Swan Lake -> Versailles Rose Garden
      { x: 41.4, z: 37.2, scale: 0.96, seed: 211 },
      { x: 53.8, z: 37.2, scale: 0.96, seed: 212 },
      // Middle Zone West & East Blossom Avenue flanks
      { x: 32.4, z: 40.8, scale: 0.98, seed: 213 },
      { x: 32.4, z: 48.8, scale: 0.98, seed: 214 },
      { x: 62.8, z: 40.8, scale: 1.0, seed: 205 },
      { x: 62.8, z: 48.8, scale: 1.0, seed: 206 },
      // Transition blossoms framing Rose Garden -> La Victoire Approach
      { x: 41.8, z: 52.4, scale: 0.98, seed: 215 },
      { x: 53.4, z: 52.4, scale: 0.98, seed: 216 },
      // South Arboretum outer flanks framing the Marble Obelisk lawns & South grove
      { x: 32.0, z: 54.8, scale: 1.02, seed: 207 },
      { x: 63.2, z: 54.8, scale: 1.02, seed: 208 },
      { x: 36.8, z: 65.8, scale: 0.98, seed: 209 },
      { x: 58.4, z: 65.8, scale: 0.98, seed: 210 },
    ];

    const cypresses: TreePlacement[] = [
      // 9 North Palace Hedge backdrop cypresses
      { x: 31.5, z: 17.4, scale: 1.15, seed: 301 },
      { x: 35.5, z: 17.4, scale: 1.1, seed: 302 },
      { x: 39.5, z: 17.4, scale: 1.18, seed: 303 },
      { x: 43.5, z: 17.4, scale: 1.12, seed: 304 },
      { x: 47.6, z: 17.4, scale: 1.22, seed: 305 },
      { x: 51.7, z: 17.4, scale: 1.12, seed: 306 },
      { x: 55.7, z: 17.4, scale: 1.18, seed: 307 },
      { x: 59.7, z: 17.4, scale: 1.1, seed: 308 },
      { x: 63.7, z: 17.4, scale: 1.15, seed: 309 },
      // 2 Central Axis approach cypresses (cleanly inside green turf!)
      { x: 44.0, z: 53.4, scale: 1.12, seed: 310 },
      { x: 51.2, z: 53.4, scale: 1.12, seed: 311 },
      // 6 Italian Villa cypresses flanking the outer green grass borders of the Monument Plaza (0 on cobbles!)
      { x: 38.2, z: 56.1, scale: 1.16, seed: 312 },
      { x: 57.0, z: 56.1, scale: 1.16, seed: 313 },
      { x: 38.2, z: 63.4, scale: 1.18, seed: 320 },
      { x: 57.0, z: 63.4, scale: 1.18, seed: 321 },
      { x: 38.2, z: 67.0, scale: 1.2, seed: 314 },
      { x: 57.0, z: 67.0, scale: 1.2, seed: 319 },
      // 4 Rear Exedra cypresses tucked strictly behind both the cobblestone edge (z > 67.35) & curved Exedra
      { x: 41.2, z: 67.42, scale: 1.24, seed: 315 },
      { x: 43.2, z: 67.46, scale: 1.28, seed: 316 },
      { x: 52.0, z: 67.46, scale: 1.28, seed: 317 },
      { x: 54.0, z: 67.42, scale: 1.24, seed: 318 },
      // 4 South Balustrade corner accent cypresses
      { x: 31.6, z: 67.1, scale: 1.14, seed: 322 },
      { x: 35.0, z: 67.1, scale: 1.16, seed: 323 },
      { x: 60.2, z: 67.1, scale: 1.16, seed: 324 },
      { x: 63.6, z: 67.1, scale: 1.14, seed: 325 },
    ];

    const flowers: FlowerTuftSpec[] = [];
    const palette = [
      "#ff667d",
      "#ffd95e",
      "#ffa6c4",
      "#bf94ff",
      "#fff4db",
      "#ff7b61",
    ];

    // 4 North Versailles Parterre beds + real blooming rose tufts inside all 4 Medici urns!
    const northBeds: [number, number][] = [
      [34.6, 22.0],
      [34.6, 35.2],
      [60.4, 22.0],
      [60.4, 35.2],
    ];
    northBeds.forEach(([bx, bz], bi) => {
      flowers.push({
        x: bx,
        y: 1.08,
        z: bz,
        scale: 0.66,
        color: bi % 2 === 0 ? "#ff5c78" : "#ffa6c4",
      });
      for (let ix = -2; ix <= 2; ix++) {
        if (ix === 0) continue;
        for (const iz of [-0.48, 0.0, 0.48]) {
          flowers.push({
            x: bx + ix * 0.86,
            y: 0.46,
            z: bz + iz,
            scale: 0.74 + ((Math.abs(ix) + bi) % 3) * 0.08,
            color:
              palette[
                (Math.abs(ix) * 2 + bi + (iz > 0 ? 1 : 0)) % palette.length
              ],
          });
        }
      }
    });

    // 4 Middle Sunken Rose Garden Parterres + real rose tufts inside all 4 Medici urns!
    const southBeds: [number, number][] = [
      [42.5, 40.7],
      [52.7, 40.7],
      [42.5, 48.9],
      [52.7, 48.9],
    ];
    southBeds.forEach(([bx, bz], bi) => {
      flowers.push({
        x: bx,
        y: 1.0,
        z: bz,
        scale: 0.62,
        color: bi % 2 === 0 ? "#ffd95e" : "#ff667d",
      });
      for (const ix of [-1.28, -0.68, 0.68, 1.28]) {
        for (const iz of [-0.66, 0.0, 0.66]) {
          flowers.push({
            x: bx + ix,
            y: 0.42,
            z: bz + iz,
            scale: 0.74,
            color:
              palette[
                (bi + Math.round(ix + 2) + (iz > 0 ? 2 : 0)) % palette.length
              ],
          });
        }
      }
    });

    // Lush North & Far-South Hydrangea Borders
    for (let i = 0; i < 20; i++) {
      flowers.push({
        x: 31.2 + i * 1.72,
        y: 0.44,
        z: 19.04,
        scale: 0.76,
        color: i % 2 === 0 ? "#f5f4ff" : "#a8c7ff",
      });
    }
    for (let i = 0; i < 16; i++) {
      const fx = 31.8 + i * 2.1;
      if (fx > 39.2 && fx < 56.0) continue; // clear behind Orangerie
      flowers.push({
        x: fx,
        y: 0.04,
        z: 67.2,
        scale: 0.72,
        color: i % 2 === 0 ? "#f5f4ff" : "#bf94ff",
      });
    }

    // Blooming grass-lawn wildflowers positioned strictly inside lush green turf
    // (100% clear of the oval lake gravel promenade, curbs, bistro pads & avenues!)
    const meadowSpots: [number, number, string][] = [
      [38.4, 22.0, "#bf94ff"],
      [38.4, 35.2, "#bf94ff"],
      [56.8, 22.0, "#ff99b8"],
      [56.8, 35.2, "#ff99b8"],
      [34.2, 41.0, "#ff758f"],
      [34.2, 48.6, "#ffd95e"],
      [56.5, 41.0, "#ffa6c4"],
      [56.5, 48.6, "#bf94ff"],
    ];
    meadowSpots.forEach(([mx, mz, col]) => {
      flowers.push({ x: mx, y: 0.02, z: mz, scale: 0.68, color: col });
      flowers.push({
        x: mx + 0.35,
        y: 0.02,
        z: mz + 0.22,
        scale: 0.56,
        color: "#fff4db",
      });
    });

    // Sunlit South Arboretum lawn floral rings framing the 2 relocated Marble Obelisks (z=55.4) & South lawns (z=63.8)
    [
      [35.2, 55.4, 1.32],
      [60.0, 55.4, 1.32],
      [35.2, 63.8, 1.12],
      [60.0, 63.8, 1.12],
    ].forEach(([ox, oz, ringR], oi) => {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        flowers.push({
          x: ox + Math.cos(a) * ringR,
          y: 0.02,
          z: oz + Math.sin(a) * ringR,
          scale: 0.68,
          color: palette[(k + oi * 2) % palette.length],
        });
      }
    });
    // Lush floral crescent flanking the outside grassy edge of the Monument Cobblestone Plaza (`x < 38.6` & `x > 56.6`)
    for (const side of [-1, 1]) {
      [62.4, 64.0, 65.6].forEach((fz, fi) => {
        flowers.push({
          x: centerX + side * 9.35,
          y: 0.02,
          z: fz,
          scale: 0.72,
          color: fi % 2 === 0 ? "#ff667d" : "#fff4db",
        });
      });
    }

    // Organic climbing wisteria & pink rose vines across Bridge Arbors, Rose Colonnade & West Gates
    const vines: VineClusterSpec[] = [];
    [20.95, 36.25].forEach((az) => {
      for (let i = 0; i < 7; i++) {
        const ang = ((i + 0.5) / 7) * Math.PI;
        vines.push({
          x: centerX + Math.cos(ang) * 1.62,
          y: 2.35 + Math.sin(ang) * 1.62,
          z: az,
          scale: 0.92,
          color: i % 2 === 0 ? "#cba8ff" : "#ffbfd4",
        });
      }
    });
    // Organic climbing green ivy + delicate climbing roses hugging the exact curved Rose Colonnade trellis arch!
    const colonnadeIvy: ShrubSpec[] = [];
    const roseTones = ["#ffc2d4", "#ffe8f0", "#f7a8c4", "#e3c7ff"];
    for (let xi = 0; xi < 7; xi++) {
      const cx = 32.6 + xi * 1.0;
      const archAngles = [0.22, 0.56, 0.96, 1.57, 2.18, 2.58, 2.92];
      archAngles.forEach((ang, ai) => {
        // Leave center apex clean right around the 3 hanging lanterns
        if (ai === 3 && xi % 2 === 1) return;
        const r = 1.56;
        const vy = 3.16 + Math.sin(ang) * r;
        const vz = southGardenZ + Math.cos(ang) * r;
        // Deep-emerald climbing rose-vine foliage hugging the iron trellis ribs
        colonnadeIvy.push({
          x: cx + ((ai % 2) - 0.5) * 0.14,
          y: vy - 0.24,
          z: vz,
          scale: 0.56 + ((xi + ai) % 3) * 0.08,
          color: (xi + ai) % 2 === 0 ? "#4d7d44" : "#5e9150",
        });
        // Delicate rose & wisteria blossoms nestled organically right into the green foliage!
        if ((xi + ai) % 2 === 0) {
          vines.push({
            x: cx + ((xi % 2) - 0.5) * 0.12,
            y: vy + 0.04,
            z: vz,
            scale: 0.58 + ((xi + ai) % 3) * 0.07,
            color: roseTones[(xi + ai) % roseTones.length],
          });
        }
      });
    }
    // Climbing ivy tendrils coiling organically up the 4 outer colonnade entry columns
    for (const cx of [32.6, 38.6]) {
      for (const side of [-1, 1]) {
        [1.1, 1.85, 2.55].forEach((hy, hi) => {
          colonnadeIvy.push({
            x: cx + (cx < 35 ? -0.14 : 0.14),
            y: hy - 0.18,
            z: southGardenZ + side * 1.48,
            scale: 0.48,
            color: hi % 2 === 0 ? "#44733d" : "#5a8c4e",
          });
        });
      }
    }
    // Climbing pink roses hugging the West Middle & West South botanical entrance arches!
    [southGardenZ, 59.5].forEach((gz) => {
      for (let i = 0; i < 7; i++) {
        const ang = ((i + 0.5) / 7) * Math.PI;
        vines.push({
          x: minX + 0.05,
          y: 2.68 + Math.sin(ang) * 2.15,
          z: gz + Math.cos(ang) * 2.15,
          scale: 0.85,
          color: i % 2 === 0 ? "#ffbfd4" : "#ffe6ef",
        });
      }
    });

    // Lush low park shrubs grouped strictly inside green grass along gate walls & Monument plaza outer edge
    const shrubs: ShrubSpec[] = [
      { x: 31.4, z: 24.4, scale: 1.05 },
      { x: 31.4, z: 32.8, scale: 1.05 },
      { x: 38.1, z: 62.4, scale: 1.15 },
      { x: 57.1, z: 62.4, scale: 1.15 },
      { x: 38.1, z: 65.65, scale: 1.15 },
      { x: 57.1, z: 65.65, scale: 1.15 },
      { x: 31.2, z: 41.8, scale: 1.05 },
      { x: 31.2, z: 47.8, scale: 1.05 },
      { x: 31.2, z: 56.6, scale: 1.05 },
      { x: 31.2, z: 62.4, scale: 1.05 },
      { x: 63.8, z: 41.8, scale: 1.05 },
      { x: 63.8, z: 47.8, scale: 1.05 },
      { x: 63.8, z: 56.6, scale: 1.05 },
      { x: 63.8, z: 62.4, scale: 1.05 },
      ...colonnadeIvy,
    ];

    return { oaks, willows, blossoms, cypresses, flowers, vines, shrubs };
  }, []);

  // Instanced Parisian wrought-iron balustrade pickets & gilded finials for ALL 9 perimeter segments
  const balustradeInstances = useMemo(() => {
    const picketMats: Matrix4[] = [];
    const finialMats: Matrix4[] = [];
    const pos = new Vector3();
    const quat = new Quaternion();
    const sc = new Vector3(1, 1, 1);
    const yAxis = new Vector3(0, 1, 0);

    for (const seg of perimeterSegments) {
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz);
      const usable = Math.max(0.2, len - 0.72);
      const count = Math.max(3, Math.floor(usable / 0.28));
      const yaw = Math.atan2(-dz, dx);
      quat.setFromAxisAngle(yAxis, yaw);

      for (let i = 0; i < count; i++) {
        const frac = (i + 0.5) / count;
        const dist = (len - usable) / 2 + frac * usable;
        const u = dist / len;
        const px = seg.x1 + dx * u;
        const pz = seg.z1 + dz * u;

        const mp = new Matrix4();
        pos.set(px, 0.9, pz);
        mp.compose(pos, quat, sc);
        picketMats.push(mp);

        const mf = new Matrix4();
        pos.set(px, 1.24, pz);
        mf.compose(pos, quat, sc);
        finialMats.push(mf);
      }
    }
    return { picketMats, finialMats };
  }, [perimeterSegments]);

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

    const columnGeo = regGeo(new CylinderGeometry(0.16, 0.19, 3.35, 12));
    const pergolaColGeo = regGeo(new CylinderGeometry(0.13, 0.16, 2.66, 14));
    const pergolaArchGeo = regGeo(
      new TorusGeometry(1.55, 0.052, 7, 24, Math.PI),
    );
    const pergolaInnerArchGeo = regGeo(
      new TorusGeometry(1.38, 0.026, 6, 24, Math.PI),
    );
    const pergolaGoldArchGeo = regGeo(
      new TorusGeometry(1.465, 0.018, 6, 24, Math.PI),
    );
    const domeGeo = regGeo(
      new SphereGeometry(2.62, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    );
    const domeRibGeo = regGeo(
      new TorusGeometry(2.64, 0.042, 6, 20, Math.PI / 2),
    );
    const lanternGlassGeo = regGeo(new CylinderGeometry(0.115, 0.088, 0.25, 6));
    const lanternCapGeo = regGeo(new ConeGeometry(0.175, 0.145, 6));
    const lanternRibGeo = regGeo(new BoxGeometry(0.02, 0.25, 0.02));
    const lampScrollGeo = regGeo(
      new TorusGeometry(0.17, 0.022, 6, 14, Math.PI),
    );
    const benchArmGeo = regGeo(new TorusGeometry(0.14, 0.02, 6, 12, Math.PI));
    const chairBackGeo = regGeo(new TorusGeometry(0.16, 0.016, 6, 14, Math.PI));
    const mediciUrnGeo = regGeo(createMediciUrnGeometry());
    const arborArchGeo = regGeo(new TorusGeometry(1.58, 0.055, 6, 22, Math.PI));
    const picketGeo = regGeo(new CylinderGeometry(0.015, 0.017, 0.62, 5));
    const spearGeo = regGeo(new ConeGeometry(0.028, 0.1, 4));
    const perimeterPierGeos = [
      regGeo(new BoxGeometry(0.46, 1.36, 0.46)),
      regGeo(new BoxGeometry(0.56, 0.1, 0.56)),
      regGeo(new SphereGeometry(0.13, 10, 8)),
    ] as const;
    const spriteGeo = regGeo(new OctahedronGeometry(1, 0));
    const lakeWalkwayGeo = regGeo(
      createOvalRingGeometry(
        lakeRx + 0.44,
        lakeRz + 0.44,
        lakeRx + 2.75,
        lakeRz + 2.55,
        0.028,
      ),
    );
    // 4 open quadrant oval curbs that terminate cleanly at West/East/North/South avenues (zero curb bars across paths!)
    const aH = 0.4;
    const aV = 0.2;
    const lakeWalkwayCurbGeos = [
      [aH, Math.PI / 2 - aV],
      [Math.PI / 2 + aV, Math.PI - aH],
      [Math.PI + aH, (3 * Math.PI) / 2 - aV],
      [(3 * Math.PI) / 2 + aV, Math.PI * 2 - aH],
    ].map(([sAng, eAng]) =>
      regGeo(
        createOvalArcCurbGeometry(
          lakeRx + 2.68,
          lakeRz + 2.48,
          lakeRx + 2.84,
          lakeRz + 2.64,
          0.056,
          sAng,
          eAng,
        ),
      ),
    );

    // Textured European PBR Materials
    const lawnMat = regMat(
      new MeshStandardMaterial({
        map: parkTextures.grassMap,
        bumpMap: parkTextures.grassBump,
        bumpScale: 0.03,
        roughness: 0.94,
      }),
    );
    const gravelPathMat = regMat(
      new MeshStandardMaterial({
        map: parkTextures.gravelMap,
        bumpMap: parkTextures.gravelBump,
        bumpScale: 0.028,
        roughness: 0.9,
      }),
    );
    const cobbleMat = regMat(
      new MeshStandardMaterial({
        map: textures.cobbleMap,
        bumpMap: textures.cobbleBump,
        bumpScale: 0.03,
        roughness: 0.85,
      }),
    );
    const plazaStarMat = regMat(
      new MeshStandardMaterial({
        map: textures.plazaStarMap,
        bumpMap: textures.cobbleBump,
        bumpScale: 0.02,
        roughness: 0.82,
      }),
    );
    const stoneMainMat = regMat(
      new MeshStandardMaterial({
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.035,
        roughness: 0.82,
      }),
    );
    const marbleMat = regMat(
      new MeshStandardMaterial({
        color: "#f6f0e4",
        bumpMap: textures.limestoneBump,
        bumpScale: 0.02,
        roughness: 0.68,
      }),
    );
    const curbStoneMat = regMat(
      new MeshStandardMaterial({
        color: "#e6decb",
        bumpMap: textures.limestoneBump,
        bumpScale: 0.022,
        roughness: 0.78,
      }),
    );
    const stoneDarkMat = regMat(
      new MeshStandardMaterial({ color: "#b9b09f", roughness: 0.88 }),
    );
    const copperPatinaMat = regMat(
      new MeshStandardMaterial({
        color: "#437d6f",
        roughness: 0.48,
        metalness: 0.4,
      }),
    );
    const goldMat = regMat(
      new MeshStandardMaterial({
        color: "#e6c057",
        roughness: 0.24,
        metalness: 0.88,
      }),
    );
    const ironMat = regMat(
      new MeshStandardMaterial({
        color: "#1b2621",
        roughness: 0.42,
        metalness: 0.74,
      }),
    );
    const parisGreenMat = regMat(
      new MeshStandardMaterial({ color: "#1d4f38", roughness: 0.52 }),
    );
    const woodMat = regMat(
      new MeshStandardMaterial({ color: "#734b2e", roughness: 0.78 }),
    );
    const soilMat = regMat(
      new MeshStandardMaterial({
        color: "#3d2c1e",
        bumpMap: parkTextures.gravelBump,
        bumpScale: 0.04,
        roughness: 0.96,
      }),
    );
    const hedgeMat = regMat(
      new MeshStandardMaterial({
        color: "#2b5e2e",
        bumpMap: parkTextures.grassBump,
        bumpScale: 0.04,
        roughness: 0.88,
      }),
    );
    const creamCanvasMat = regMat(
      new MeshStandardMaterial({
        map: regTex(createBistroParasolTexture()),
        roughness: 0.72,
      }),
    );
    const roseRedMat = regMat(
      new MeshStandardMaterial({ color: "#d93654", roughness: 0.52 }),
    );
    const lampGlowMat = regMat(
      new MeshStandardMaterial({
        color: "#fff5d1",
        emissive: "#ffc152",
        emissiveIntensity: night ? 3.2 : 0.9,
        roughness: 0.18,
      }),
    );
    const ledWashMat = regMat(
      new MeshStandardMaterial({
        color: "#ffe7a8",
        emissive: "#ffba42",
        emissiveIntensity: night ? 2.4 : 0.3,
        roughness: 0.25,
      }),
    );
    const spriteMat = regMat(
      new MeshStandardMaterial({
        color: night ? "#ffe985" : "#ffe6ef",
        emissive: night ? "#ffcc44" : "#ffd1e0",
        emissiveIntensity: night ? 3.6 : 0.55,
        roughness: 0.25,
      }),
    );

    const mapBoardTex = regTex(createParkMapBoardTexture());
    const mapBoardMat = regMat(
      new MeshStandardMaterial({ map: mapBoardTex, roughness: 0.44 }),
    );

    return {
      geos,
      mats,
      texs,
      columnGeo,
      pergolaColGeo,
      pergolaArchGeo,
      pergolaInnerArchGeo,
      pergolaGoldArchGeo,
      domeGeo,
      domeRibGeo,
      lanternGlassGeo,
      lanternCapGeo,
      lanternRibGeo,
      lampScrollGeo,
      benchArmGeo,
      chairBackGeo,
      mediciUrnGeo,
      arborArchGeo,
      picketGeo,
      spearGeo,
      perimeterPierGeos,
      spriteGeo,
      lakeWalkwayGeo,
      lakeWalkwayCurbGeos,
      lawnMat,
      gravelPathMat,
      cobbleMat,
      plazaStarMat,
      stoneMainMat,
      marbleMat,
      curbStoneMat,
      stoneDarkMat,
      copperPatinaMat,
      goldMat,
      ironMat,
      parisGreenMat,
      woodMat,
      soilMat,
      hedgeMat,
      creamCanvasMat,
      roseRedMat,
      lampGlowMat,
      ledWashMat,
      spriteMat,
      mapBoardMat,
    };
  }, [night, textures, parkTextures]);

  useEffect(
    () => () => {
      shared.geos.forEach((g) => g.dispose());
      shared.mats.forEach((m) => m.dispose());
      shared.texs.forEach((t) => t.dispose());
    },
    [shared],
  );

  useLayoutEffect(() => {
    const pInst = balPicketsRef.current;
    if (pInst) {
      balustradeInstances.picketMats.forEach((m, i) => pInst.setMatrixAt(i, m));
      pInst.instanceMatrix.needsUpdate = true;
      pInst.computeBoundingSphere();
    }
    const fInst = balFinialsRef.current;
    if (fInst) {
      balustradeInstances.finialMats.forEach((m, i) => fInst.setMatrixAt(i, m));
      fInst.instanceMatrix.needsUpdate = true;
      fInst.computeBoundingSphere();
    }
  }, [balustradeInstances]);

  const spriteScratch = useMemo(
    () => ({
      mat: new Matrix4(),
      pos: new Vector3(),
      euler: new Euler(),
      quat: new Quaternion(),
      sc: new Vector3(),
    }),
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const inst = spritesRef.current;
    if (!inst) return;
    const { mat, pos, euler, quat, sc } = spriteScratch;
    for (let i = 0; i < ambientSeeds.length; i++) {
      const a = ambientSeeds[i];
      const ang = t * a.speed + a.phase;
      const x = a.cx + Math.cos(ang) * a.rx;
      const z = a.cz + Math.sin(ang * 1.15) * a.rz;
      const y = a.yBase + Math.sin(t * 2.1 + a.phase) * 0.28;
      const pulse = night
        ? 0.55 + (Math.sin(t * 3.8 + a.phase * 2) * 0.5 + 0.5) * 0.8
        : 0.72 + Math.abs(Math.sin(t * 4.5 + a.phase)) * 0.32;
      const sz = a.size * pulse;
      pos.set(x, y, z);
      if (night) {
        quat.identity();
        sc.set(sz * 0.78, sz * 0.78, sz * 0.78);
      } else {
        // Delicate fluttering cherry blossom petals (tiny flat wafers, never giant diamonds!)
        euler.set(
          t * 1.4 + a.phase,
          t * 1.1 + a.phase * 2,
          Math.sin(t * 2.2 + a.phase) * 0.65,
        );
        quat.setFromEuler(euler);
        sc.set(sz * 0.56, sz * 0.14, sz * 0.38);
      }
      mat.compose(pos, quat, sc);
      inst.setMatrixAt(i, mat);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  const northParterres: [number, number][] = [
    [34.6, 22.0],
    [34.6, 35.2],
    [60.4, 22.0],
    [60.4, 35.2],
  ];

  const southParterres: [number, number][] = [
    [42.5, 40.7],
    [52.7, 40.7],
    [42.5, 48.9],
    [52.7, 48.9],
  ];

  // 36 Symmetrically spaced Victorian lampposts seated cleanly on green grass borders outside ALL curbs & walkways
  const lampSpots: [number, number][] = [
    // North Zone: Grand West & East Avenues + Swan Lake Oval Promenade
    [32.8, 25.1],
    [32.8, 32.1],
    [36.5, 25.1],
    [36.5, 32.1],
    [41.4, 21.4],
    [41.4, 35.8],
    [53.8, 21.4],
    [53.8, 35.8],
    [58.4, 24.4],
    [58.4, 32.8],
    [63.2, 25.1],
    [63.2, 32.1],
    // Middle Zone: West/East Rose & Blossom Avenues + Reflection Fountain Axis
    [32.0, 42.2],
    [32.0, 47.4],
    [36.5, 42.1],
    [36.5, 47.5],
    [44.8, 38.2],
    [50.4, 38.2],
    [44.8, 51.4],
    [50.4, 51.4],
    [56.6, 42.1],
    [56.6, 47.5],
    [63.0, 42.2],
    [63.0, 47.4],
    // Central Axis South Monument Approach
    [45.0, 54.8],
    [50.2, 54.8],
    // South Arboretum Cross-Promenade North & South grass borders (0 lamps inside gravel or cobble plaza!)
    [33.0, 57.2],
    [62.2, 57.2],
    [37.4, 57.2],
    [57.8, 57.2],
    [33.0, 61.8],
    [62.2, 61.8],
    [37.4, 61.8],
    [57.8, 61.8],
    // Outer grass flanks illuminating La Victoire Monument Plaza
    [38.3, 64.8],
    [56.9, 64.8],
  ];

  // 16 Symmetrically arranged Parisian benches backed neatly against curbs & vista edges
  // (every bench sits solidly on gravel/cobble, tangent to curves, facing scenic focal points!)
  const benchSpecs: { x: number; z: number; rotY: number }[] = useMemo(() => {
    const lakeBenchRx = 10.62;
    const lakeBenchRz = 7.1;
    const lakeNormalYaw = (dx: number, dz: number) =>
      Math.atan2(
        -dx / (lakeBenchRx * lakeBenchRx),
        -dz / (lakeBenchRz * lakeBenchRz),
      );
    const lakeAngles = [0.92, Math.PI - 0.92, -0.92, -(Math.PI - 0.92)];
    const lakeBenches = lakeAngles.map((a) => {
      const dx = Math.cos(a) * lakeBenchRx;
      const dz = Math.sin(a) * lakeBenchRz;
      return {
        x: centerX + dx,
        z: centerZ + dz,
        rotY: lakeNormalYaw(dx, dz),
      };
    });

    return [
      // 1. 4 Curved Swan Lake Promenade Benches tangent to the oval stone curb (lit by lampposts behind!)
      ...lakeBenches,
      // 2. 2 West Welcome Forecourt Benches flanking the Grand Entrance Avenue
      { x: 35.6, z: 26.24, rotY: 0 },
      { x: 35.6, z: 30.96, rotY: Math.PI },
      // 3. 2 East Blossom Avenue Benches framing the Middle Rose Garden Promenade
      { x: 56.8, z: 43.25, rotY: 0 },
      { x: 56.8, z: 46.35, rotY: Math.PI },
      // 4. 4 Versailles Reflection Fountain Corner Benches tucked cleanly beside the Rose Parterres
      { x: 45.15, z: 42.35, rotY: 0.78 },
      { x: 50.05, z: 42.35, rotY: -0.78 },
      { x: 45.15, z: 47.25, rotY: Math.PI - 0.78 },
      { x: 50.05, z: 47.25, rotY: -Math.PI + 0.78 },
      // 5. 2 Grand Central Axis Benches backed squarely along the N-S cobblestone curbs
      { x: 46.06, z: 53.4, rotY: Math.PI / 2 },
      { x: 49.14, z: 53.4, rotY: -Math.PI / 2 },
      // 6. 2 Formal La Victoire Monument Viewing Benches solidly seated on the Monument Cobblestone Plaza
      { x: 42.1, z: 56.85, rotY: 0.42 },
      { x: 53.1, z: 56.85, rotY: -0.42 },
    ];
  }, []);

  // Repositioned off-path Parisian Blossom Café Bistro alcoves (keeping East-West walkway 100% clear!)
  const bistroAlcoves: [number, number][] = [
    [59.6, 40.9],
    [59.6, 48.7],
  ];

  const westGateWidth = westGateMaxZ - westGateMinZ;

  return (
    <StaticMeshBatcher name="EuropeanRoyalPark" batchKey={night}>
      {/* Warm evening illumination across West Gate, Rotunda, Reflection Fountain, Colonnade & Orangerie */}
      {night && (
        <>
          <pointLight
            position={[33.0, 3.8, centerZ]}
            color="#ffd382"
            intensity={20}
            distance={18}
            decay={2}
          />
          <pointLight
            position={[60.4, 3.4, centerZ]}
            color="#ffda8c"
            intensity={24}
            distance={18}
            decay={2}
          />
          <pointLight
            position={[centerX, 3.2, southGardenZ]}
            color="#98e6ff"
            intensity={20}
            distance={16}
            decay={2}
          />
          <pointLight
            position={[35.5, 3.2, southGardenZ]}
            color="#ffd17a"
            intensity={18}
            distance={15}
            decay={2}
          />
          <pointLight
            position={[60.0, 3.2, southGardenZ]}
            color="#ffd68a"
            intensity={16}
            distance={15}
            decay={2}
          />
          <pointLight
            position={[35.2, 3.4, 59.5]}
            color="#ffd482"
            intensity={18}
            distance={17}
            decay={2}
          />
          <pointLight
            position={[60.0, 3.4, 59.5]}
            color="#ffd482"
            intensity={18}
            distance={17}
            decay={2}
          />
        </>
      )}

      {/* =====================================================================
          1. TEXTURED EUROPEAN PALACE TURF, PARISIAN GRAVEL, COBBLES & CURBS
         ===================================================================== */}
      {/* Full dappled-turf European park lawn spanning ALL 3 East Rows (z = 16.4..68.4) */}
      <mesh
        position={[centerX, 0.014, 42.4]}
        material={shared.lawnMat}
        receiveShadow
      >
        <boxGeometry args={[35.8, 0.028, 52.0]} />
      </mesh>
      {/* Clean West Curbside Cobblestone Apron tying Park seamlessly to Middle South Ave */}
      <mesh
        position={[29.75, 0.022, 43.8]}
        material={shared.cobbleMat}
        receiveShadow
      >
        <boxGeometry args={[0.9, 0.024, 48.8]} />
      </mesh>

      {/* North Zone: Clean West & East Cobblestone Avenues meeting the Curved Oval Promenade (ZERO water overlap!) */}
      <mesh
        position={[33.8, 0.03, centerZ]}
        material={shared.cobbleMat}
        receiveShadow
      >
        <boxGeometry args={[7.4, 0.028, 5.4]} />
      </mesh>
      <mesh
        position={[61.4, 0.03, centerZ]}
        material={shared.cobbleMat}
        receiveShadow
      >
        <boxGeometry args={[7.4, 0.028, 5.4]} />
      </mesh>
      {[-2.76, 2.76].map((dz) => (
        <group key={`ncurb-${dz}`}>
          <mesh
            position={[33.4, 0.044, centerZ + dz]}
            material={shared.curbStoneMat}
          >
            <boxGeometry args={[6.2, 0.056, 0.14]} />
          </mesh>
          <mesh
            position={[61.8, 0.044, centerZ + dz]}
            material={shared.curbStoneMat}
          >
            <boxGeometry args={[6.2, 0.056, 0.14]} />
          </mesh>
        </group>
      ))}

      {/* True Curved Oval Parisian Gravel Promenade & 4 Clean Quadrant Stone Edgings (zero curb bars across avenues!) */}
      <mesh
        position={[centerX, 0.024, centerZ]}
        geometry={shared.lakeWalkwayGeo}
        material={shared.gravelPathMat}
        receiveShadow
      />
      {shared.lakeWalkwayCurbGeos.map((geo, qi) => (
        <mesh
          key={`lcurb-${qi}`}
          position={[centerX, 0.024, centerZ]}
          geometry={geo}
          material={shared.curbStoneMat}
          receiveShadow
        />
      ))}

      {/* Grand Central North-to-South Cobblestone Axis Promenade meeting South Bridge Ramp seamlessly */}
      <mesh
        position={[centerX, 0.029, 47.78]}
        material={shared.cobbleMat}
        receiveShadow
      >
        <boxGeometry args={[3.8, 0.028, 26.05]} />
      </mesh>
      {[-1.96, 1.96].map((dx) => (
        <group key={`axis-curb-${dx}`}>
          <mesh
            position={[centerX + dx, 0.044, 38.2]}
            material={shared.curbStoneMat}
          >
            <boxGeometry args={[0.14, 0.056, 3.6]} />
          </mesh>
          <mesh
            position={[centerX + dx, 0.044, 53.6]}
            material={shared.curbStoneMat}
          >
            <boxGeometry args={[0.14, 0.056, 7.6]} />
          </mesh>
        </group>
      ))}

      {/* Middle Zone: Grand West-to-East Botanical Avenue, Circular Fountain Ring & Curbs */}
      <mesh
        position={[centerX, 0.027, southGardenZ]}
        material={shared.gravelPathMat}
        receiveShadow
      >
        <boxGeometry args={[34.6, 0.026, 3.8]} />
      </mesh>
      <mesh
        position={[35.6, 0.032, southGardenZ]}
        material={shared.cobbleMat}
        receiveShadow
      >
        <boxGeometry args={[7.4, 0.028, 3.4]} />
      </mesh>
      <mesh
        position={[centerX, 0.031, southGardenZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={shared.gravelPathMat}
        receiveShadow
      >
        <circleGeometry args={[5.45, 36]} />
      </mesh>
      {/* 4 Clean Quadrant Circular Stone Curbs framing the Reflection Fountain Plaza (zero bars across walkways!) */}
      {[0, 1, 2, 3].map((qi) => (
        <group
          key={`fcurb-${qi}`}
          position={[centerX, 0.046, southGardenZ]}
          rotation={[0, qi * (Math.PI / 2) + 0.37, 0]}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} material={shared.curbStoneMat}>
            <torusGeometry args={[5.48, 0.065, 6, 16, Math.PI / 2 - 0.74]} />
          </mesh>
        </group>
      ))}

      {/* Off-Path Circular Cobblestone Parisian Café Bistro Pads */}
      {bistroAlcoves.map(([bx, bz], bi) => (
        <group key={`cafepad-${bi}`} position={[bx, 0, bz]}>
          <mesh
            position={[0, 0.032, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            material={shared.cobbleMat}
            receiveShadow
          >
            <circleGeometry args={[2.05, 24]} />
          </mesh>
          <mesh
            position={[0, 0.046, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            material={shared.curbStoneMat}
          >
            <torusGeometry args={[2.06, 0.055, 6, 24]} />
          </mesh>
        </group>
      ))}

      {/* South Zone: Arboretum Cross-Promenade & Grand Monument Cobblestone Plaza */}
      <mesh
        position={[centerX, 0.027, 59.5]}
        material={shared.gravelPathMat}
        receiveShadow
      >
        <boxGeometry args={[34.6, 0.026, 3.4]} />
      </mesh>
      <mesh
        position={[centerX, 0.032, 61.4]}
        material={shared.cobbleMat}
        receiveShadow
      >
        <boxGeometry args={[17.2, 0.028, 11.2]} />
      </mesh>
      <mesh
        position={[centerX, 0.048, 57.5]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={shared.plazaStarMat}
        receiveShadow
      >
        <circleGeometry args={[1.95, 32]} />
      </mesh>

      {/* Radial Star Compass Mosaic centered cleanly inside the West Welcome Forecourt */}
      <mesh
        position={[33.7, 0.052, centerZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={shared.plazaStarMat}
        receiveShadow
      >
        <circleGeometry args={[2.22, 32]} />
      </mesh>

      {/* =====================================================================
          2. CENTERPIECE SWAN LAKE, FOUNTAIN, 3 SWANS, KOI & VENETIAN BRIDGE
         ===================================================================== */}
      <group userData={{ dynamic: true }}>
        <EuropeanParkLake night={night} textures={textures} />
        <ParkWildlife night={night} />

        {/* =====================================================================
            3. REALISTIC BRANCHING TREES, WILLOWS, SHRUBS, SHADOWS & FLOWERS
           ===================================================================== */}
        <ParkBotanicals
          textures={parkTextures}
          oaks={botanicalLayout.oaks}
          willows={botanicalLayout.willows}
          blossoms={botanicalLayout.blossoms}
          cypresses={botanicalLayout.cypresses}
          flowers={botanicalLayout.flowers}
          vines={botanicalLayout.vines}
          shrubs={botanicalLayout.shrubs}
        />
      </group>

      {/* =====================================================================
          4. EAST LAKESIDE CLASSICAL MARBLE BELVEDERE ROTUNDA GAZEBO
         ===================================================================== */}
      <group position={[60.4, 0, centerZ]}>
        <mesh
          position={[0, 0.09, 0]}
          material={shared.stoneMainMat}
          receiveShadow
          castShadow
        >
          <cylinderGeometry args={[3.22, 3.32, 0.18, 24]} />
        </mesh>
        <mesh
          position={[0, 0.22, 0]}
          material={shared.marbleMat}
          receiveShadow
          castShadow
        >
          <cylinderGeometry args={[2.9, 2.98, 0.12, 24]} />
        </mesh>
        <mesh
          position={[0, 0.29, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={shared.plazaStarMat}
          receiveShadow
        >
          <circleGeometry args={[2.76, 32]} />
        </mesh>
        {Array.from({ length: 8 }, (_, ci) => {
          const ang = (ci / 8) * Math.PI * 2 + Math.PI / 8;
          const cx = Math.cos(ang) * 2.52;
          const cz = Math.sin(ang) * 2.52;
          return (
            <group key={`col-${ci}`} position={[cx, 0.28, cz]}>
              <mesh position={[0, 0.14, 0]} material={shared.marbleMat}>
                <boxGeometry args={[0.46, 0.28, 0.46]} />
              </mesh>
              <mesh
                position={[0, 1.88, 0]}
                geometry={shared.columnGeo}
                material={shared.marbleMat}
                castShadow
              />
              <mesh position={[0, 3.6, 0]} material={shared.goldMat}>
                <cylinderGeometry args={[0.25, 0.18, 0.16, 10]} />
              </mesh>
              <mesh position={[0, 3.74, 0]} material={shared.marbleMat}>
                <boxGeometry args={[0.48, 0.14, 0.48]} />
              </mesh>
            </group>
          );
        })}
        <mesh position={[0, 4.16, 0]} material={shared.marbleMat} castShadow>
          <cylinderGeometry args={[2.82, 2.74, 0.46, 24]} />
        </mesh>
        <mesh position={[0, 4.44, 0]} material={shared.goldMat}>
          <cylinderGeometry args={[2.88, 2.86, 0.1, 24]} />
        </mesh>
        <mesh
          position={[0, 4.44, 0]}
          geometry={shared.domeGeo}
          material={shared.copperPatinaMat}
          castShadow
        />
        {Array.from({ length: 8 }, (_, ri) => (
          <mesh
            key={`rib-${ri}`}
            position={[0, 4.44, 0]}
            rotation={[0, (ri / 8) * Math.PI * 2, 0]}
            geometry={shared.domeRibGeo}
            material={shared.goldMat}
          />
        ))}
        <mesh position={[0, 7.18, 0]} material={shared.goldMat}>
          <cylinderGeometry args={[0.12, 0.28, 0.42, 8]} />
        </mesh>
        <mesh position={[0, 7.62, 0]} material={shared.goldMat}>
          <coneGeometry args={[0.14, 0.65, 8]} />
        </mesh>
        <group position={[0, 3.3, 0]}>
          <mesh position={[0, 0.72, 0]} material={shared.goldMat}>
            <cylinderGeometry args={[0.025, 0.025, 1.4, 6]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={shared.goldMat}>
            <torusGeometry args={[0.56, 0.035, 6, 18]} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((li) => {
            const a = (li / 6) * Math.PI * 2;
            return (
              <mesh
                key={li}
                position={[Math.cos(a) * 0.56, 0.12, Math.sin(a) * 0.56]}
                material={shared.lampGlowMat}
              >
                <sphereGeometry args={[0.09, 8, 8]} />
              </mesh>
            );
          })}
        </group>
      </group>

      {/* =====================================================================
          5. MIDDLE ZONE: FLOWING VERSAILLES FOUNTAIN, ARCHED COLONNADE & CAFÉ
         ===================================================================== */}
      <group userData={{ dynamic: true }}>
        <VersaillesReflectionFountain
          position={[centerX, 0, southGardenZ]}
          night={night}
          textures={textures}
        />
      </group>

      {/* West Classical Marble & Parisian Wrought-Iron Rose Colonnade Gallery */}
      <group position={[35.6, 0, southGardenZ]}>
        {/* Stepped Ashlar Stone Plinth Curbs with Overhanging Carrara Marble Cap Lips */}
        {[-1.55, 1.55].map((cz) => (
          <group key={`colcurb-${cz}`} position={[0, 0, cz]}>
            <mesh
              position={[0, 0.14, 0]}
              material={shared.stoneMainMat}
              receiveShadow
              castShadow
            >
              <boxGeometry args={[6.68, 0.28, 0.48]} />
            </mesh>
            <mesh
              position={[0, 0.305, 0]}
              material={shared.marbleMat}
              receiveShadow
            >
              <boxGeometry args={[6.78, 0.055, 0.56]} />
            </mesh>
          </group>
        ))}

        {/* 4 Classical Column Bays with Attic Bases, Gilded Capitals, Double Arched Iron Trellis & Grounded Hanging Lanterns */}
        {[-3.0, -1.0, 1.0, 3.0].map((px, pi) => (
          <group key={`pcol-${pi}`}>
            {[-1.55, 1.55].map((pz) => (
              <group key={pz} position={[px, 0, pz]}>
                {/* Classical Attic Square Plinth & Torus Base Ring */}
                <mesh position={[0, 0.39, 0]} material={shared.marbleMat}>
                  <boxGeometry args={[0.42, 0.12, 0.42]} />
                </mesh>
                <mesh position={[0, 0.48, 0]} material={shared.marbleMat}>
                  <cylinderGeometry args={[0.175, 0.2, 0.07, 14]} />
                </mesh>
                {/* Tapered Marble Column Shaft */}
                <mesh
                  position={[0, 1.78, 0]}
                  geometry={shared.pergolaColGeo}
                  material={shared.marbleMat}
                  castShadow
                />
                {/* Gilded Neck Collar + Flared Classical Capital + Overhanging Abacus */}
                <mesh position={[0, 3.02, 0]} material={shared.goldMat}>
                  <cylinderGeometry args={[0.17, 0.145, 0.08, 12]} />
                </mesh>
                <mesh position={[0, 3.12, 0]} material={shared.marbleMat}>
                  <cylinderGeometry args={[0.22, 0.16, 0.12, 12]} />
                </mesh>
                <mesh position={[0, 3.22, 0]} material={shared.marbleMat}>
                  <boxGeometry args={[0.48, 0.1, 0.48]} />
                </mesh>
              </group>
            ))}

            {/* Double Concentric Parisian Wrought-Iron & Gold Decorative Overhead Arch */}
            <group position={[px, 3.16, 0]} rotation={[0, Math.PI / 2, 0]}>
              <mesh
                geometry={shared.pergolaArchGeo}
                material={shared.ironMat}
                castShadow
              />
              <mesh
                geometry={shared.pergolaInnerArchGeo}
                material={shared.ironMat}
              />
              <mesh
                geometry={shared.pergolaGoldArchGeo}
                material={shared.goldMat}
              />
              {/* 7 Radial Trellis Lattice Spokes linking Outer & Inner Arches + Subtle Warm Micro-Bulbs */}
              {[1, 2, 3, 4, 5, 6, 7].map((si) => {
                const ang = (si / 8) * Math.PI;
                return (
                  <group key={`sp-${si}`}>
                    <mesh
                      position={[
                        Math.cos(ang) * 1.465,
                        Math.sin(ang) * 1.465,
                        0,
                      ]}
                      rotation={[0, 0, ang - Math.PI / 2]}
                      material={shared.ironMat}
                    >
                      <boxGeometry args={[0.024, 0.17, 0.024]} />
                    </mesh>
                    {si % 2 === 0 && (
                      <mesh
                        position={[
                          Math.cos(ang) * 1.33,
                          Math.sin(ang) * 1.33,
                          0,
                        ]}
                        material={shared.lampGlowMat}
                      >
                        <sphereGeometry args={[0.032, 6, 5]} />
                      </mesh>
                    )}
                  </group>
                );
              })}
            </group>

            {/* 3 Grounded Hanging Victorian Iron-Cage Lanterns suspended ALL THE WAY from the top ridge beam (y = 4.72m)! */}
            {pi < 3 && (
              <group position={[px + 1.0, 0, 0]}>
                {/* Top ridge mounting rosette + continuous iron suspension rod (y = 4.72 -> 3.92m) */}
                <mesh position={[0, 4.72, 0]} material={shared.goldMat}>
                  <sphereGeometry args={[0.045, 8, 6]} />
                </mesh>
                <mesh position={[0, 4.32, 0]} material={shared.ironMat}>
                  <cylinderGeometry args={[0.016, 0.016, 0.82, 6]} />
                </mesh>
                {/* Open-Ribbed Hexagonal Hanging Victorian Glass Lantern at y = 3.72m */}
                <group position={[0, 3.72, 0]} scale={0.96}>
                  <mesh
                    geometry={shared.lanternGlassGeo}
                    material={shared.lampGlowMat}
                  />
                  {[0, 1, 2, 3].map((ri) => {
                    const a = (ri / 4) * Math.PI * 2 + Math.PI / 4;
                    return (
                      <mesh
                        key={ri}
                        position={[Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1]}
                        geometry={shared.lanternRibGeo}
                        material={shared.ironMat}
                      />
                    );
                  })}
                  <mesh
                    position={[0, 0.18, 0]}
                    geometry={shared.lanternCapGeo}
                    material={shared.ironMat}
                  />
                  <mesh position={[0, 0.27, 0]} material={shared.goldMat}>
                    <sphereGeometry args={[0.03, 6, 5]} />
                  </mesh>
                </group>
              </group>
            )}
          </group>
        ))}

        {/* 7 Curved Longitudinal Wrought-Iron Trellis Purlin Bars wrapping the entire Barrel Vault */}
        {[0.0, 0.42, 0.84, 1.24, 1.57, 1.9, 2.3, 2.72, 3.14].map((ang, bi) => (
          <mesh
            key={`purlin-${bi}`}
            position={[0, 3.16 + Math.sin(ang) * 1.55, Math.cos(ang) * 1.55]}
            material={shared.ironMat}
          >
            <boxGeometry
              args={[
                6.56,
                bi === 0 || bi === 8 ? 0.08 : 0.042,
                bi === 0 || bi === 8 ? 0.08 : 0.042,
              ]}
            />
          </mesh>
        ))}

        {/* Grounded Sculpted Classical Carrara Marble Benches with Carved Pedestal Legs (ZERO floating slabs!) */}
        {[-1.08, 1.08].map((bz, bi) => (
          <group key={`colbench-${bi}`} position={[0, 0, bz]}>
            {/* Two solid sculpted stone pedestal supports resting squarely on the cobblestones (y = 0.03 -> 0.40m) */}
            {[-0.58, 0.58].map((lx) => (
              <group key={lx} position={[lx, 0, 0]}>
                <mesh
                  position={[0, 0.075, 0]}
                  material={shared.stoneMainMat}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[0.24, 0.09, 0.46]} />
                </mesh>
                <mesh
                  position={[0, 0.24, 0]}
                  material={shared.marbleMat}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[0.16, 0.26, 0.36]} />
                </mesh>
                <mesh position={[0, 0.37, 0]} material={shared.marbleMat}>
                  <boxGeometry args={[0.22, 0.06, 0.42]} />
                </mesh>
              </group>
            ))}
            {/* Recessed marble under-apron + overhanging sculpted seat slab */}
            <mesh
              position={[0, 0.38, 0]}
              material={shared.stoneMainMat}
              castShadow
            >
              <boxGeometry args={[1.46, 0.055, 0.34]} />
            </mesh>
            <mesh
              position={[0, 0.44, 0]}
              material={shared.marbleMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[1.68, 0.085, 0.46]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Off-Path Parisian Blossom Bistro Café Alcoves (Striped Parasols, Espresso Cups, Rose Vase & Scrolled Chairs!) */}
      {bistroAlcoves.map(([tx, tz], ti) => (
        <group key={`bistro-${ti}`} position={[tx, 0, tz]}>
          {/* Cast-iron tripod base + Carrara marble tabletop with gleaming brass rim */}
          <mesh position={[0, 0.04, 0]} material={shared.ironMat}>
            <cylinderGeometry args={[0.26, 0.3, 0.08, 8]} />
          </mesh>
          <mesh position={[0, 0.42, 0]} material={shared.ironMat} castShadow>
            <cylinderGeometry args={[0.036, 0.052, 0.72, 8]} />
          </mesh>
          <mesh position={[0, 0.8, 0]} material={shared.marbleMat} castShadow>
            <cylinderGeometry args={[0.49, 0.49, 0.055, 18]} />
          </mesh>
          <mesh
            position={[0, 0.8, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            material={shared.goldMat}
          >
            <torusGeometry args={[0.495, 0.018, 6, 20]} />
          </mesh>
          {/* Miniature porcelain espresso cups on saucers + single red rose bud vase */}
          {[-0.22, 0.22].map((cx) => (
            <group key={`cup-${cx}`} position={[cx, 0.835, cx * 0.3]}>
              <mesh material={shared.marbleMat}>
                <cylinderGeometry args={[0.065, 0.05, 0.012, 10]} />
              </mesh>
              <mesh position={[0, 0.03, 0]} material={shared.marbleMat}>
                <cylinderGeometry args={[0.038, 0.028, 0.052, 10]} />
              </mesh>
            </group>
          ))}
          <group position={[0.06, 0.835, -0.14]}>
            <mesh position={[0, 0.06, 0]} material={shared.goldMat}>
              <cylinderGeometry args={[0.022, 0.032, 0.12, 8]} />
            </mesh>
            <mesh position={[0, 0.15, 0]} material={shared.roseRedMat}>
              <sphereGeometry args={[0.035, 8, 6]} />
            </mesh>
          </group>
          {/* Wooden parasol mast + Striped Parisian Forest-Green & Cream Canvas Canopy */}
          <mesh position={[0, 1.58, 0]} material={shared.woodMat}>
            <cylinderGeometry args={[0.03, 0.034, 1.6, 8]} />
          </mesh>
          <mesh
            position={[0, 2.42, 0]}
            material={shared.creamCanvasMat}
            castShadow
          >
            <coneGeometry args={[1.24, 0.44, 10]} />
          </mesh>
          <mesh position={[0, 2.65, 0]} material={shared.goldMat}>
            <sphereGeometry args={[0.06, 8, 6]} />
          </mesh>
          {/* Twin Curved Wrought-Iron Parisian Café Bistro Chairs */}
          {[-0.76, 0.76].map((cx) => (
            <group key={cx} position={[cx, 0, 0]}>
              <mesh position={[0, 0.45, 0]} material={shared.parisGreenMat}>
                <cylinderGeometry args={[0.21, 0.21, 0.036, 12]} />
              </mesh>
              {[
                [-0.14, -0.14],
                [0.14, -0.14],
                [-0.14, 0.14],
                [0.14, 0.14],
              ].map(([lx, lz], li) => (
                <mesh
                  key={li}
                  position={[lx, 0.22, lz]}
                  material={shared.ironMat}
                >
                  <cylinderGeometry args={[0.012, 0.012, 0.45, 5]} />
                </mesh>
              ))}
              {/* Curved wrought-iron Parisian backrest arch + slender slats */}
              <group
                position={[cx > 0 ? 0.18 : -0.18, 0.46, 0]}
                rotation={[0, Math.PI / 2, 0]}
              >
                <mesh position={[-0.16, 0.18, 0]} material={shared.ironMat}>
                  <cylinderGeometry args={[0.013, 0.013, 0.36, 5]} />
                </mesh>
                <mesh position={[0.16, 0.18, 0]} material={shared.ironMat}>
                  <cylinderGeometry args={[0.013, 0.013, 0.36, 5]} />
                </mesh>
                <mesh
                  position={[0, 0.36, 0]}
                  geometry={shared.chairBackGeo}
                  material={shared.ironMat}
                />
                <mesh position={[0, 0.24, 0]} material={shared.parisGreenMat}>
                  <boxGeometry args={[0.29, 0.055, 0.018]} />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      ))}

      {/* Classical Marble Sundial Pedestal tucked beside the Blossom Bistro Alcove */}
      <group position={[62.3, 0, 42.1]}>
        <mesh position={[0, 0.1, 0]} material={shared.stoneMainMat}>
          <cylinderGeometry args={[0.42, 0.48, 0.2, 8]} />
        </mesh>
        <mesh position={[0, 0.62, 0]} material={shared.marbleMat} castShadow>
          <cylinderGeometry args={[0.16, 0.24, 0.88, 10]} />
        </mesh>
        <mesh position={[0, 1.1, 0]} material={shared.goldMat}>
          <cylinderGeometry args={[0.28, 0.24, 0.06, 12]} />
        </mesh>
        <mesh
          position={[0, 1.24, 0]}
          rotation={[0.35, 0, 0]}
          material={shared.goldMat}
        >
          <coneGeometry args={[0.03, 0.28, 4]} />
        </mesh>
      </group>
      {/* Iconic Parisian Emerald-Green Cast-Iron Wallace Fountain near Lakeside Crossing */}
      <group position={[39.4, 0, 36.8]}>
        <mesh
          position={[0, 0.42, 0]}
          material={shared.parisGreenMat}
          castShadow
        >
          <cylinderGeometry args={[0.3, 0.4, 0.84, 8]} />
        </mesh>
        {[0, 1, 2, 3].map((ci) => {
          const a = (ci / 4) * Math.PI * 2 + Math.PI / 4;
          return (
            <mesh
              key={ci}
              position={[Math.cos(a) * 0.2, 1.26, Math.sin(a) * 0.2]}
              material={shared.parisGreenMat}
            >
              <cylinderGeometry args={[0.045, 0.055, 0.84, 6]} />
            </mesh>
          );
        })}
        <mesh
          position={[0, 1.82, 0]}
          material={shared.parisGreenMat}
          castShadow
        >
          <sphereGeometry
            args={[0.34, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]}
          />
        </mesh>
        <mesh position={[0, 2.22, 0]} material={shared.goldMat}>
          <coneGeometry args={[0.06, 0.24, 6]} />
        </mesh>
      </group>

      {/* =====================================================================
          5B. GRAND MONUMENTAL SCULPTURE ("LA VICTOIRE") & CORINTHIAN EXEDRA
         ===================================================================== */}
      <RoyalParkMonument
        position={[centerX, 0, orangerieZ]}
        night={night}
        textures={textures}
      />

      {/* West & East South-Arboretum Classical White-Marble Garden Obelisk Monuments (centered inside manicured floral rings on open green lawn!) */}
      {[
        [35.2, 55.4],
        [60.0, 55.4],
      ].map(([ox, oz], oi) => (
        <group key={`obelisk-${oi}`} position={[ox, 0, oz]}>
          <mesh
            position={[0, 0.16, 0]}
            material={shared.stoneMainMat}
            castShadow
          >
            <boxGeometry args={[1.4, 0.32, 1.4]} />
          </mesh>
          <mesh position={[0, 0.78, 0]} material={shared.marbleMat} castShadow>
            <boxGeometry args={[0.92, 0.96, 0.92]} />
          </mesh>
          <mesh
            position={[0, 2.35, 0]}
            rotation={[0, Math.PI / 4, 0]}
            material={shared.marbleMat}
            castShadow
          >
            <cylinderGeometry args={[0.16, 0.34, 2.25, 4]} />
          </mesh>
          <mesh
            position={[0, 3.68, 0]}
            rotation={[0, Math.PI / 4, 0]}
            material={shared.goldMat}
          >
            <coneGeometry args={[0.18, 0.42, 4]} />
          </mesh>
        </group>
      ))}

      {/* =====================================================================
          6. ALL 6 FRAMED PARK ENTRANCE GATES & PARISIAN BALUSTRADE PERIMETER
         ===================================================================== */}
      {/* Hero Versailles / Parc Monceau Main West Park Entrance Gate (x = 30.2, z = 28.6) */}
      <RoyalParkGrandGate
        position={[minX, 0, centerZ]}
        gateWidth={westGateWidth}
        night={night}
        textures={textures}
      />

      {/* Sculpted Tall Lantern Gate Piers framing ALL 5 Secondary Entrances */}
      {secondaryGatePiers.map(([gx, gz], gi) => (
        <group key={`sgate-pier-${gi}`} position={[gx, 0, gz]}>
          <mesh
            position={[0, 0.2, 0]}
            material={shared.stoneDarkMat}
            castShadow
          >
            <boxGeometry args={[0.76, 0.4, 0.76]} />
          </mesh>
          <mesh
            position={[0, 1.44, 0]}
            material={shared.stoneMainMat}
            castShadow
          >
            <boxGeometry args={[0.6, 2.38, 0.6]} />
          </mesh>
          <mesh position={[0, 2.68, 0]} material={shared.marbleMat}>
            <boxGeometry args={[0.76, 0.16, 0.76]} />
          </mesh>
          <group position={[0, 2.94, 0]} scale={1.15}>
            <mesh
              geometry={shared.lanternGlassGeo}
              material={shared.lampGlowMat}
            />
            {[0, 1, 2, 3].map((ri) => {
              const a = (ri / 4) * Math.PI * 2 + Math.PI / 4;
              return (
                <mesh
                  key={ri}
                  position={[Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1]}
                  geometry={shared.lanternRibGeo}
                  material={shared.ironMat}
                />
              );
            })}
            <mesh
              position={[0, 0.18, 0]}
              geometry={shared.lanternCapGeo}
              material={shared.ironMat}
            />
          </group>
        </group>
      ))}
      {/* Ornate Versailles Double-Lattice Iron & Gold Arches over West Middle & West South Gates */}
      {[southGardenZ, 59.5].map((gz, gi) => (
        <group key={`wsarch-${gi}`} position={[minX, 2.68, gz]}>
          <mesh
            rotation={[0, Math.PI / 2, 0]}
            material={shared.ironMat}
            castShadow
          >
            <torusGeometry args={[2.16, 0.078, 8, 28, Math.PI]} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]} material={shared.goldMat}>
            <torusGeometry args={[1.92, 0.032, 6, 28, Math.PI]} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]} material={shared.ironMat}>
            <torusGeometry args={[1.82, 0.03, 6, 28, Math.PI]} />
          </mesh>
          {Array.from({ length: 11 }, (_, si) => {
            const ang = 0.16 + (si / 10) * (Math.PI - 0.32);
            return (
              <mesh
                key={si}
                position={[0, Math.sin(ang) * 1.99, Math.cos(ang) * 1.99]}
                rotation={[Math.PI / 2 - ang, 0, 0]}
                material={si % 2 === 0 ? shared.goldMat : shared.ironMat}
              >
                <cylinderGeometry args={[0.018, 0.018, 0.34, 6]} />
              </mesh>
            );
          })}
          {/* Gilded Sunburst Medallion crowning each Secondary West Gate */}
          <group position={[0, 2.28, 0]}>
            <mesh rotation={[0, Math.PI / 2, 0]} material={shared.goldMat}>
              <torusGeometry args={[0.28, 0.032, 6, 18]} />
            </mesh>
            <mesh material={shared.goldMat}>
              <octahedronGeometry args={[0.14, 0]} />
            </mesh>
            <mesh position={[0, 0.36, 0]} material={shared.goldMat}>
              <coneGeometry args={[0.045, 0.24, 5]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Low Classical European Stone Balustrade, Instanced Wrought-Iron Pickets & Glowing Piers */}
      {perimeterSegments.map((seg, idx) => {
        const mx = (seg.x1 + seg.x2) / 2;
        const mz = (seg.z1 + seg.z2) / 2;
        const dx = seg.x2 - seg.x1;
        const dz = seg.z2 - seg.z1;
        const len = Math.hypot(dx, dz);
        const yaw = Math.atan2(-dz, dx);
        return (
          <group key={`bal-${idx}`}>
            <group position={[mx, 0, mz]} rotation={[0, yaw, 0]}>
              <mesh
                position={[0, 0.28, 0]}
                material={shared.stoneMainMat}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[len, 0.56, 0.34]} />
              </mesh>
              <mesh
                position={[0, 0.59, 0]}
                material={shared.marbleMat}
                castShadow
              >
                <boxGeometry args={[len, 0.08, 0.42]} />
              </mesh>
              <mesh position={[0, 0.54, 0]} material={shared.ledWashMat}>
                <boxGeometry args={[len - 0.16, 0.03, 0.37]} />
              </mesh>
              {[0.72, 1.14].map((ry) => (
                <mesh key={ry} position={[0, ry, 0]} material={shared.ironMat}>
                  <boxGeometry args={[len, 0.04, 0.04]} />
                </mesh>
              ))}
            </group>
            <PerimeterPiers
              segment={seg}
              gatePiers={secondaryGatePiers}
              geometry={shared.perimeterPierGeos}
              materials={[
                shared.stoneMainMat,
                shared.marbleMat,
                shared.lampGlowMat,
              ]}
            />
          </group>
        );
      })}
      {/* Instanced Vertical Wrought-Iron Balustrade Pickets & Gilded Spear Tips */}
      <instancedMesh
        ref={balPicketsRef}
        args={[
          shared.picketGeo,
          shared.ironMat,
          balustradeInstances.picketMats.length,
        ]}
      />
      <instancedMesh
        ref={balFinialsRef}
        args={[
          shared.spearGeo,
          shared.goldMat,
          balustradeInstances.finialMats.length,
        ]}
      />

      {/* Ornate Double-Sided Park Welcome Information Board tucked neatly off the Vista */}
      <group position={[32.8, 0, 24.8]} rotation={[0, -0.52, 0]}>
        {[-0.55, 0.55].map((px) => (
          <mesh
            key={px}
            position={[px, 1.02, 0]}
            material={shared.ironMat}
            castShadow
          >
            <cylinderGeometry args={[0.045, 0.055, 2.04, 8]} />
          </mesh>
        ))}
        <mesh position={[0, 1.56, 0]} material={shared.ironMat} castShadow>
          <boxGeometry args={[1.38, 0.96, 0.1]} />
        </mesh>
        <mesh position={[0, 1.56, 0.06]} material={shared.mapBoardMat}>
          <planeGeometry args={[1.26, 0.84]} />
        </mesh>
        <mesh
          position={[0, 1.56, -0.06]}
          rotation={[0, Math.PI, 0]}
          material={shared.mapBoardMat}
        >
          <planeGeometry args={[1.26, 0.84]} />
        </mesh>
        <mesh position={[0, 2.1, 0]} material={shared.goldMat}>
          <boxGeometry args={[1.44, 0.08, 0.14]} />
        </mesh>
      </group>

      {/* =====================================================================
          7. VERSAILLES BOXWOOD-BORDERED SOIL PARTERRES, MEDICI URNS, LAMPS & BENCHES
         ===================================================================== */}
      {northParterres.map(([px, pz], idx) => (
        <group key={`nparterre-${idx}`} position={[px, 0, pz]}>
          <mesh
            position={[0, 0.2, 0]}
            material={shared.stoneMainMat}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[5.0, 0.4, 2.4]} />
          </mesh>
          <mesh position={[0, 0.42, 0]} material={shared.marbleMat}>
            <boxGeometry args={[5.14, 0.07, 2.54]} />
          </mesh>
          {/* Rich dark garden topsoil framed cleanly by 4 trimmed Versailles boxwood hedges */}
          <mesh position={[0, 0.44, 0]} material={shared.soilMat} receiveShadow>
            <boxGeometry args={[4.5, 0.06, 1.9]} />
          </mesh>
          {[-0.86, 0.86].map((hz) => (
            <mesh
              key={`nhz-${hz}`}
              position={[0, 0.56, hz]}
              material={shared.hedgeMat}
              castShadow
            >
              <boxGeometry args={[4.64, 0.28, 0.26]} />
            </mesh>
          ))}
          {[-2.2, 2.2].map((hx) => (
            <mesh
              key={`nhx-${hx}`}
              position={[hx, 0.56, 0]}
              material={shared.hedgeMat}
              castShadow
            >
              <boxGeometry args={[0.26, 0.28, 1.98]} />
            </mesh>
          ))}
          {/* Sculpted Classical Marble Medici Garden Urn */}
          <mesh position={[0, 0.52, 0]} material={shared.marbleMat} castShadow>
            <boxGeometry args={[0.56, 0.16, 0.56]} />
          </mesh>
          <mesh
            position={[0, 0.6, 0]}
            geometry={shared.mediciUrnGeo}
            material={shared.marbleMat}
            castShadow
          />
        </group>
      ))}

      {southParterres.map(([px, pz], idx) => (
        <group key={`sparterre-${idx}`} position={[px, 0, pz]}>
          <mesh
            position={[0, 0.18, 0]}
            material={shared.stoneMainMat}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[4.0, 0.36, 2.8]} />
          </mesh>
          <mesh position={[0, 0.38, 0]} material={shared.marbleMat}>
            <boxGeometry args={[4.14, 0.06, 2.94]} />
          </mesh>
          {/* Dark garden soil bed + 4 sculpted perimeter boxwood border hedges */}
          <mesh position={[0, 0.4, 0]} material={shared.soilMat} receiveShadow>
            <boxGeometry args={[3.55, 0.06, 2.35]} />
          </mesh>
          {[-1.08, 1.08].map((hz) => (
            <mesh
              key={`shz-${hz}`}
              position={[0, 0.51, hz]}
              material={shared.hedgeMat}
              castShadow
            >
              <boxGeometry args={[3.68, 0.26, 0.26]} />
            </mesh>
          ))}
          {[-1.72, 1.72].map((hx) => (
            <mesh
              key={`shx-${hx}`}
              position={[hx, 0.51, 0]}
              material={shared.hedgeMat}
              castShadow
            >
              <boxGeometry args={[0.26, 0.26, 2.42]} />
            </mesh>
          ))}
          {/* Sculpted Classical Marble Medici Urn */}
          <mesh position={[0, 0.48, 0]} material={shared.marbleMat} castShadow>
            <boxGeometry args={[0.52, 0.14, 0.52]} />
          </mesh>
          <mesh
            position={[0, 0.55, 0]}
            scale={0.94}
            geometry={shared.mediciUrnGeo}
            material={shared.marbleMat}
            castShadow
          />
        </group>
      ))}

      {/* 2 Wrought-Iron Bridge Arbors draped with lush climbing vines in ParkBotanicals */}
      {[20.95, 36.25].map((az, ai) => (
        <group key={`arbor-${ai}`} position={[centerX, 0, az]}>
          {[-1.58, 1.58].map((ax) => (
            <mesh
              key={ax}
              position={[ax, 1.15, 0]}
              material={shared.ironMat}
              castShadow
            >
              <cylinderGeometry args={[0.045, 0.055, 2.3, 8]} />
            </mesh>
          ))}
          <mesh
            position={[0, 2.3, 0]}
            geometry={shared.arborArchGeo}
            material={shared.ironMat}
            castShadow
          />
          {[0, 1, 2, 3, 4, 5, 6].map((bi) => {
            const ang = ((bi + 0.5) / 7) * Math.PI;
            return (
              <mesh
                key={bi}
                position={[
                  Math.cos(ang) * 1.58,
                  2.18 + Math.sin(ang) * 1.58,
                  0,
                ]}
                material={shared.lampGlowMat}
              >
                <sphereGeometry args={[0.048, 6, 5]} />
              </mesh>
            );
          })}
        </group>
      ))}

      {/* Lush North Palace Hedge Wall & Stone Planter Curb */}
      <mesh
        position={[centerX, 0.85, 18.25]}
        material={shared.hedgeMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[34.8, 1.7, 1.15]} />
      </mesh>
      <mesh
        position={[centerX, 0.32, 19.05]}
        material={shared.stoneMainMat}
        receiveShadow
      >
        <boxGeometry args={[34.8, 0.42, 0.56]} />
      </mesh>

      {/* 36 Haussmann Parisian Double-Lantern Cast-Iron Park Streetlamps */}
      {lampSpots.map(([lx, lz], li) => (
        <group key={`plamp-${li}`} position={[lx, 0, lz]}>
          {/* Stepped fluted cast-iron base plinth & ornate collar */}
          <mesh position={[0, 0.18, 0]} material={shared.ironMat} castShadow>
            <cylinderGeometry args={[0.13, 0.17, 0.36, 8]} />
          </mesh>
          <mesh position={[0, 0.5, 0]} material={shared.ironMat} castShadow>
            <cylinderGeometry args={[0.088, 0.125, 0.32, 8]} />
          </mesh>
          <mesh position={[0, 1.82, 0]} material={shared.ironMat} castShadow>
            <cylinderGeometry args={[0.044, 0.078, 2.52, 8]} />
          </mesh>
          <mesh position={[0, 3.08, 0]} material={shared.goldMat}>
            <sphereGeometry args={[0.065, 8, 6]} />
          </mesh>
          {/* Twin Graceful Curved Scroll Brackets holding Open-Glass Hexagonal Lanterns */}
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh
                position={[side * 0.17, 2.88, 0]}
                geometry={shared.lampScrollGeo}
                material={shared.ironMat}
              />
              <group position={[side * 0.34, 3.04, 0]} scale={1.06}>
                <mesh
                  geometry={shared.lanternGlassGeo}
                  material={shared.lampGlowMat}
                />
                {[0, 1, 2, 3].map((ri) => {
                  const a = (ri / 4) * Math.PI * 2 + Math.PI / 4;
                  return (
                    <mesh
                      key={ri}
                      position={[Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1]}
                      geometry={shared.lanternRibGeo}
                      material={shared.ironMat}
                    />
                  );
                })}
                <mesh
                  position={[0, 0.18, 0]}
                  geometry={shared.lanternCapGeo}
                  material={shared.ironMat}
                />
                <mesh position={[0, 0.27, 0]} material={shared.goldMat}>
                  <sphereGeometry args={[0.032, 6, 5]} />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      ))}

      {/* 16 Authentic Parisian Slatted-Teak & Scrolled Cast-Iron Park Benches */}
      {benchSpecs.map((b, bi) => (
        <group
          key={`pbench-${bi}`}
          position={[b.x, 0, b.z]}
          rotation={[0, b.rotY, 0]}
        >
          {/* 3 Contoured Teakwood Seat Slats with realistic sunlit air gaps */}
          {[-0.15, 0.0, 0.15].map((sz, si) => (
            <mesh
              key={`seat-${si}`}
              position={[0, 0.45 + (si === 1 ? -0.008 : 0), sz]}
              material={shared.woodMat}
              castShadow
            >
              <boxGeometry args={[1.68, 0.038, 0.11]} />
            </mesh>
          ))}
          {/* 3 Angled Teakwood Backrest Slats */}
          {[0.64, 0.77, 0.9].map((by, bi2) => (
            <mesh
              key={`back-${bi2}`}
              position={[0, by, -0.22 - bi2 * 0.024]}
              rotation={[-0.18, 0, 0]}
              material={shared.woodMat}
              castShadow
            >
              <boxGeometry args={[1.68, 0.095, 0.032]} />
            </mesh>
          ))}
          {/* Sculpted Parisian Cast-Iron Side Frames, Legs & Curved Scroll Armrests */}
          {[-0.72, 0.72].map((lx) => (
            <group key={lx} position={[lx, 0, 0]}>
              <mesh
                position={[0, 0.22, 0.16]}
                rotation={[0.08, 0, 0]}
                material={shared.ironMat}
              >
                <boxGeometry args={[0.045, 0.45, 0.05]} />
              </mesh>
              <mesh
                position={[0, 0.22, -0.18]}
                rotation={[-0.08, 0, 0]}
                material={shared.ironMat}
              >
                <boxGeometry args={[0.045, 0.45, 0.05]} />
              </mesh>
              <mesh position={[0, 0.42, 0]} material={shared.ironMat}>
                <boxGeometry args={[0.045, 0.045, 0.44]} />
              </mesh>
              <mesh
                position={[0, 0.7, -0.24]}
                rotation={[-0.18, 0, 0]}
                material={shared.ironMat}
              >
                <boxGeometry args={[0.04, 0.56, 0.045]} />
              </mesh>
              {/* Graceful curved Parisian scrolled armrest loop */}
              <mesh
                position={[0, 0.5, 0.02]}
                rotation={[0, Math.PI / 2, 0]}
                geometry={shared.benchArmGeo}
                material={shared.ironMat}
              />
            </group>
          ))}
        </group>
      ))}

      {/* 156 Living Animated Sprites (Sakura Petals & Butterflies by Day / Golden Fireflies by Night!) */}
      <instancedMesh
        ref={spritesRef}
        args={[shared.spriteGeo, shared.spriteMat, ambientSeeds.length]}
        frustumCulled={false}
      />
    </StaticMeshBatcher>
  );
});
