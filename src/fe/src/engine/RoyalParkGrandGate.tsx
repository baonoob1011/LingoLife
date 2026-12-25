import { memo, useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  LatheGeometry,
  MeshStandardMaterial,
  SRGBColorSpace,
  SphereGeometry,
  SpriteMaterial,
  TorusGeometry,
  Vector2,
  type Material,
} from "three";
import type { CathedralTextureSet } from "./cathedralTextures";

/* ============================================================================
   ROYAL BAROQUE CARTOUCHE SIGNBOARD TEXTURE (ALBEDO + NIGHT ILLUMINATED MAP)
   ============================================================================ */

function createRoyalGateSignTextures(): {
  map: CanvasTexture;
  emissiveMap: CanvasTexture;
} {
  const w = 1024;
  const h = 288;

  const paint = (emissiveOnly: boolean) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;

    if (emissiveOnly) {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, w, h);
    } else {
      // Deep Parisian Versailles emerald-lacquer enamel background with subtle vignette
      const bg = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        40,
        w * 0.5,
        h * 0.5,
        w * 0.56,
      );
      bg.addColorStop(0, "#173c30");
      bg.addColorStop(0.68, "#102b22");
      bg.addColorStop(1, "#0a1d17");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }

    // Ornate double-line gilded border with notched Baroque corners
    ctx.strokeStyle = emissiveOnly ? "#a88130" : "#e7c462";
    ctx.lineWidth = 10;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    ctx.strokeStyle = emissiveOnly ? "#6e531d" : "rgba(235, 200, 104, 0.65)";
    ctx.lineWidth = 3.5;
    ctx.strokeRect(32, 32, w - 64, h - 64);

    // Corner decorative gilded rosettes & filigree scrolls
    const corners: [number, number][] = [
      [50, 50],
      [w - 50, 50],
      [50, h - 50],
      [w - 50, h - 50],
    ];
    ctx.fillStyle = emissiveOnly ? "#c49a3c" : "#f3d782";
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = emissiveOnly ? "#8f6e27" : "#d9b454";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Small engraved golden royal fleur-de-lis / crown accent above title
    ctx.fillStyle = emissiveOnly ? "#f0c966" : "#fce59e";
    ctx.beginPath();
    ctx.moveTo(w / 2, 46);
    ctx.lineTo(w / 2 + 12, 68);
    ctx.lineTo(w / 2 + 26, 56);
    ctx.lineTo(w / 2 + 20, 76);
    ctx.lineTo(w / 2 - 20, 76);
    ctx.lineTo(w / 2 - 26, 56);
    ctx.lineTo(w / 2 - 12, 68);
    ctx.closePath();
    ctx.fill();

    // Primary gilded serif monument lettering
    ctx.textAlign = "center";
    if (!emissiveOnly) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 3;
    }
    ctx.fillStyle = emissiveOnly ? "#ffdf85" : "#fff0be";
    ctx.font = "bold 76px Georgia, 'Times New Roman', serif";
    ctx.fillText("JARDIN ROYAL", w / 2, 162, 860);

    // Ornate golden divider rule with central diamond
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = emissiveOnly ? "#b38c38" : "rgba(235, 200, 104, 0.72)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(210, 188);
    ctx.lineTo(w - 210, 188);
    ctx.stroke();

    ctx.fillStyle = emissiveOnly ? "#e8c264" : "#f7db89";
    ctx.beginPath();
    ctx.moveTo(w / 2, 180);
    ctx.lineTo(w / 2 + 10, 188);
    ctx.lineTo(w / 2, 196);
    ctx.lineTo(w / 2 - 10, 188);
    ctx.closePath();
    ctx.fill();

    // Subtitle
    ctx.fillStyle = emissiveOnly ? "#c7e0d2" : "#dcf0e4";
    ctx.font = "600 26px Georgia, 'Times New Roman', serif";
    ctx.fillText(
      "GRAND PARC EUROPÉEN  ·  SWAN LAKE & GARDENS  ·  EST. 1888",
      w / 2,
      234,
      880,
    );

    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  };

  return {
    map: paint(false),
    emissiveMap: paint(true),
  };
}

function createWarmHaloTexture(): CanvasTexture {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0.0, "rgba(255, 248, 214, 0.95)");
  g.addColorStop(0.26, "rgba(255, 214, 126, 0.56)");
  g.addColorStop(0.6, "rgba(255, 182, 76, 0.16)");
  g.addColorStop(1.0, "rgba(255, 168, 60, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/**
 * Palace-Grade Versailles / Parc Monceau Grand Triumphal Entrance Gate
 * (`JARDIN ROYAL`, `6.0m` clear span, `~8.6m` soaring sunburst crown height):
 * - **Twin Monumental Beaux-Arts Limestone & Carrara Marble Pylons**: 3-step
 *   plinth, rusticated ashlar core, 4 engaged marble Corinthian corner columns
 *   with gilded capitals, gilded bronze medallions, overhanging dentil cornice,
 *   and hidden warm night cornice cove lights.
 * - **Triple-Lantern Parisian Palace Candelabra** crowning BOTH pylons with
 *   glowing open-ribbed hexagonal glass lanterns & atmospheric halos.
 * - **Versailles Grille Royale Triple-Arch Wrought-Iron & Gilded-Bronze Lattice**:
 *   3 concentric arch ribs joined by 19 radial gilded balusters, C-scroll rings,
 *   wrought-iron suspension brackets, double-sided illuminated emerald-and-gold
 *   baroque cartouche signboard, and a 13-ray **Versailles Golden Sunburst &
 *   Royal Crown Finial** at the apex.
 * - **Wide-Open Swung Palace Wrought-Iron Gate Leaves** with gilded spearheads
 *   folded back neatly along the walk edges (preserving full 4.6m clear passage!).
 */
export const RoyalParkGrandGate = memo(function RoyalParkGrandGate({
  position,
  gateWidth,
  night,
  textures,
}: {
  position: [number, number, number];
  gateWidth: number;
  night: boolean;
  textures: CathedralTextureSet;
}) {
  const halfSpan = gateWidth / 2; // 3.0m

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

    const signTex = createRoyalGateSignTextures();
    regTex(signTex.map);
    regTex(signTex.emissiveMap);
    const haloTex = regTex(createWarmHaloTexture());

    // Reusable sculpted geometries
    const cornerColGeo = regGeo(new CylinderGeometry(0.115, 0.132, 3.16, 14));
    const colBaseGeo = regGeo(new CylinderGeometry(0.16, 0.18, 0.14, 14));
    const colCapGeo = regGeo(new CylinderGeometry(0.18, 0.12, 0.2, 14));
    const lanternGlassGeo = regGeo(new CylinderGeometry(0.145, 0.105, 0.34, 6));
    const lanternCapGeo = regGeo(new ConeGeometry(0.21, 0.18, 6));
    const lanternRibGeo = regGeo(new BoxGeometry(0.022, 0.34, 0.022));
    const scrollArmGeo = regGeo(new TorusGeometry(0.22, 0.024, 6, 16, Math.PI));
    const latticeRingGeo = regGeo(new TorusGeometry(0.15, 0.02, 6, 14));
    const pearlBulbGeo = regGeo(new SphereGeometry(0.052, 8, 6));
    const finialUrnGeo = regGeo(
      new LatheGeometry(
        [
          new Vector2(0.01, 0),
          new Vector2(0.22, 0),
          new Vector2(0.16, 0.1),
          new Vector2(0.12, 0.2),
          new Vector2(0.26, 0.44),
          new Vector2(0.24, 0.62),
          new Vector2(0.16, 0.72),
          new Vector2(0.24, 0.8),
          new Vector2(0.01, 0.84),
        ],
        16,
      ),
    );

    // Materials
    const limestoneMat = regMat(
      new MeshStandardMaterial({
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.04,
        color: "#efe6d6",
        roughness: 0.78,
      }),
    );
    const stonePlinthMat = regMat(
      new MeshStandardMaterial({
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.036,
        color: "#b7ab98",
        roughness: 0.86,
      }),
    );
    const marbleMat = regMat(
      new MeshStandardMaterial({
        color: "#f8f3e9",
        roughness: 0.46,
        metalness: 0.05,
      }),
    );
    const ironMat = regMat(
      new MeshStandardMaterial({
        color: "#16201c",
        roughness: 0.36,
        metalness: 0.82,
      }),
    );
    const goldMat = regMat(
      new MeshStandardMaterial({
        color: "#ecc45e",
        emissive: "#6b4b0d",
        emissiveIntensity: night ? 0.46 : 0.14,
        roughness: 0.24,
        metalness: 0.88,
      }),
    );
    const bronzeReliefMat = regMat(
      new MeshStandardMaterial({
        color: "#52432c",
        roughness: 0.38,
        metalness: 0.76,
      }),
    );
    const lanternGlowMat = regMat(
      new MeshStandardMaterial({
        color: "#fff8de",
        emissive: "#ffc452",
        emissiveIntensity: night ? 4.2 : 1.0,
        roughness: 0.14,
        toneMapped: !night,
      }),
    );
    const pearlGlowMat = regMat(
      new MeshStandardMaterial({
        color: "#fff6d4",
        emissive: "#ffbe48",
        emissiveIntensity: night ? 3.8 : 0.3,
        roughness: 0.2,
        toneMapped: !night,
      }),
    );
    const corniceLedMat = regMat(
      new MeshStandardMaterial({
        color: "#ffe8b4",
        emissive: "#ffba4a",
        emissiveIntensity: night ? 2.8 : 0.0,
        roughness: 0.3,
      }),
    );
    const signMat = regMat(
      new MeshStandardMaterial({
        map: signTex.map,
        emissive: "#ffffff",
        emissiveMap: signTex.emissiveMap,
        emissiveIntensity: night ? 1.45 : 0.16,
        roughness: 0.32,
        metalness: 0.25,
      }),
    );
    const haloMat = regMat(
      new SpriteMaterial({
        map: haloTex,
        color: "#ffd98c",
        transparent: true,
        opacity: 0.56,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );

    return {
      geos,
      mats,
      texs,
      cornerColGeo,
      colBaseGeo,
      colCapGeo,
      lanternGlassGeo,
      lanternCapGeo,
      lanternRibGeo,
      scrollArmGeo,
      latticeRingGeo,
      pearlBulbGeo,
      finialUrnGeo,
      limestoneMat,
      stonePlinthMat,
      marbleMat,
      ironMat,
      goldMat,
      bronzeReliefMat,
      lanternGlowMat,
      pearlGlowMat,
      corniceLedMat,
      signMat,
      haloMat,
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

  // 19 Radial gilded lattice spokes & decorative C-scroll rings bridging outer (3.0m) & inner (2.48m) arches
  const archSpokes = useMemo(() => {
    const count = 19;
    const midR = halfSpan - 0.26;
    return Array.from({ length: count }, (_, i) => {
      const ang = 0.1 + (i / (count - 1)) * (Math.PI - 0.2);
      return {
        ang,
        z: Math.cos(ang) * midR,
        y: Math.sin(ang) * midR,
      };
    });
  }, [halfSpan]);

  // 15 Warm glowing arch fairy-pearl lights tracing the inner gilded royal arch at night
  const archPearls = useMemo(() => {
    const count = 15;
    return Array.from({ length: count }, (_, i) => {
      const ang = 0.14 + (i / (count - 1)) * (Math.PI - 0.28);
      return {
        z: Math.cos(ang) * (halfSpan - 0.38),
        y: Math.sin(ang) * (halfSpan - 0.38),
      };
    });
  }, [halfSpan]);

  // Helper to render one hexagonal open-ribbed Parisian palace lantern
  const renderLantern = (
    key: string,
    pos: [number, number, number],
    scale = 1,
  ) => (
    <group key={key} position={pos} scale={scale}>
      <mesh
        geometry={shared.lanternGlassGeo}
        material={shared.lanternGlowMat}
      />
      {[0, 1, 2, 3, 4, 5].map((ri) => {
        const a = (ri / 6) * Math.PI * 2;
        return (
          <mesh
            key={ri}
            position={[Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12]}
            geometry={shared.lanternRibGeo}
            material={shared.ironMat}
          />
        );
      })}
      <mesh position={[0, -0.18, 0]} material={shared.goldMat}>
        <cylinderGeometry args={[0.12, 0.08, 0.06, 6]} />
      </mesh>
      <mesh
        position={[0, 0.22, 0]}
        geometry={shared.lanternCapGeo}
        material={shared.ironMat}
      />
      <mesh position={[0, 0.34, 0]} material={shared.goldMat}>
        <sphereGeometry args={[0.044, 8, 6]} />
      </mesh>
      {night && (
        <sprite
          position={[0, 0.02, 0]}
          scale={[1.85 / scale, 1.85 / scale, 1]}
          material={shared.haloMat}
          userData={{ mapExclude: true }}
        />
      )}
    </group>
  );

  // Arch center sits at y = 4.42m so peak iron arch reaches 7.42m & sunburst crown reaches ~8.55m!
  const archCenterY = 4.42;

  return (
    <group name="RoyalParkGrandGate" position={position}>
      {/* Dramatic Nighttime Architectural Gate Illumination (zero overhead in daytime) */}
      {night && (
        <group userData={{ mapExclude: true }}>
          {/* Street-side & Park-side warm spotlights washing the grand arch, signboard & sunburst crest */}
          <pointLight
            position={[-2.2, 5.8, 0]}
            color="#ffd88c"
            intensity={36}
            distance={18}
            decay={2}
          />
          <pointLight
            position={[2.2, 5.8, 0]}
            color="#ffd482"
            intensity={28}
            distance={16}
            decay={2}
          />
          {/* Twin golden pylon base uplights washing fluted columns & medallions */}
          <pointLight
            position={[-1.4, 2.2, -halfSpan]}
            color="#ffcf78"
            intensity={18}
            distance={12}
            decay={2}
          />
          <pointLight
            position={[-1.4, 2.2, halfSpan]}
            color="#ffcf78"
            intensity={18}
            distance={12}
            decay={2}
          />
        </group>
      )}

      {/* =====================================================================
          1. TWIN MONUMENTAL BEAUX-ARTS LIMESTONE & MARBLE GATE PYLONS (z = ±3.0)
         ===================================================================== */}
      {[-halfSpan, halfSpan].map((gz, gi) => {
        const sideSign = gi === 0 ? -1 : 1;
        return (
          <group key={`grand-pylon-${gi}`} position={[0, 0, gz]}>
            {/* 3-Tier Stepped Ashlar Granite & Limestone Foundation Plinth (y = 0 -> 0.88m) */}
            <mesh
              position={[0, 0.16, 0]}
              material={shared.stonePlinthMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[1.18, 0.32, 1.18]} />
            </mesh>
            <mesh
              position={[0, 0.46, 0]}
              material={shared.stonePlinthMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[1.06, 0.28, 1.06]} />
            </mesh>
            <mesh
              position={[0, 0.68, 0]}
              material={shared.marbleMat}
              castShadow
            >
              <boxGeometry args={[1.12, 0.16, 1.12]} />
            </mesh>

            {/* Rusticated Limestone Main Pylon Core (y = 0.76 -> 4.08m) */}
            <mesh
              position={[0, 2.42, 0]}
              material={shared.limestoneMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.92, 3.32, 0.92]} />
            </mesh>

            {/* 4 Engaged Classical Marble Corner Columns with Molded Bases & Gilded Corinthian Capitals */}
            {[
              [-0.42, -0.42],
              [0.42, -0.42],
              [-0.42, 0.42],
              [0.42, 0.42],
            ].map(([cx, cz], ci) => (
              <group key={`pcol-${ci}`} position={[cx, 0.76, cz]}>
                <mesh
                  position={[0, 0.07, 0]}
                  geometry={shared.colBaseGeo}
                  material={shared.marbleMat}
                />
                <mesh
                  position={[0, 1.66, 0]}
                  geometry={shared.cornerColGeo}
                  material={shared.marbleMat}
                  castShadow
                />
                <mesh
                  position={[0, 3.22, 0]}
                  geometry={shared.colCapGeo}
                  material={shared.goldMat}
                />
              </group>
            ))}

            {/* Street-Facing (-X) & Park-Facing (+X) Recessed Marble Frames & Gilded Royal Laurel Medallions */}
            {[-1, 1].map((faceX) => (
              <group
                key={`med-${faceX}`}
                position={[faceX * 0.47, 2.45, 0]}
                rotation={[0, faceX > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
              >
                {/* Raised carved marble panel border */}
                <mesh material={shared.marbleMat}>
                  <boxGeometry args={[0.56, 2.36, 0.04]} />
                </mesh>
                <mesh position={[0, 0, 0.022]} material={shared.limestoneMat}>
                  <boxGeometry args={[0.44, 2.2, 0.02]} />
                </mesh>
                {/* Gilded Royal Medallion Crest */}
                <mesh
                  position={[0, 0.22, 0.036]}
                  rotation={[Math.PI / 2, 0, 0]}
                  material={shared.bronzeReliefMat}
                >
                  <cylinderGeometry args={[0.19, 0.2, 0.03, 18]} />
                </mesh>
                <mesh position={[0, 0.22, 0.052]} material={shared.goldMat}>
                  <torusGeometry args={[0.16, 0.022, 8, 20]} />
                </mesh>
                <mesh position={[0, 0.22, 0.054]} material={shared.goldMat}>
                  <octahedronGeometry args={[0.075, 0]} />
                </mesh>
                {/* Gilded festoon ribbon accent below medallion */}
                <mesh
                  position={[0, -0.06, 0.042]}
                  rotation={[0, 0, Math.PI]}
                  material={shared.goldMat}
                >
                  <torusGeometry args={[0.18, 0.018, 6, 14, Math.PI]} />
                </mesh>
              </group>
            ))}

            {/* Stepped Overhanging Classical Entablature, Gold Trim & Carved Dentil Cornice (y = 4.08 -> 4.68m) */}
            <mesh
              position={[0, 4.16, 0]}
              material={shared.marbleMat}
              castShadow
            >
              <boxGeometry args={[1.14, 0.16, 1.14]} />
            </mesh>
            {/* Hidden Warm Cornice LED Wash Strip glowing softly at night */}
            <mesh position={[0, 4.26, 0]} material={shared.corniceLedMat}>
              <boxGeometry args={[1.18, 0.04, 1.18]} />
            </mesh>
            {/* Carved Classical Marble Dentil Blocks along all 4 cornice edges */}
            {[-0.42, -0.21, 0, 0.21, 0.42].map((d, di) => (
              <group key={`dent-${di}`}>
                <mesh position={[-0.6, 4.3, d]} material={shared.marbleMat}>
                  <boxGeometry args={[0.08, 0.09, 0.09]} />
                </mesh>
                <mesh position={[0.6, 4.3, d]} material={shared.marbleMat}>
                  <boxGeometry args={[0.08, 0.09, 0.09]} />
                </mesh>
                <mesh position={[d, 4.3, -0.6]} material={shared.marbleMat}>
                  <boxGeometry args={[0.09, 0.09, 0.08]} />
                </mesh>
                <mesh position={[d, 4.3, 0.6]} material={shared.marbleMat}>
                  <boxGeometry args={[0.09, 0.09, 0.08]} />
                </mesh>
              </group>
            ))}
            <mesh
              position={[0, 4.44, 0]}
              material={shared.marbleMat}
              castShadow
            >
              <boxGeometry args={[1.32, 0.2, 1.32]} />
            </mesh>
            <mesh position={[0, 4.56, 0]} material={shared.goldMat}>
              <boxGeometry args={[1.16, 0.05, 1.16]} />
            </mesh>
            {/* Stepped Lantern Pedestal Cap */}
            <mesh
              position={[0, 4.66, 0]}
              material={shared.limestoneMat}
              castShadow
            >
              <boxGeometry args={[0.88, 0.16, 0.88]} />
            </mesh>

            {/* TRIPLE-LANTERN PARISIAN PALACE CANDELABRUM CROWNING EACH PYLON (y = 4.74 -> 6.45m!) */}
            <group position={[0, 4.74, 0]}>
              <mesh position={[0, 0.12, 0]} material={shared.ironMat}>
                <cylinderGeometry args={[0.16, 0.24, 0.24, 8]} />
              </mesh>
              <mesh position={[0, 0.28, 0]} material={shared.goldMat}>
                <torusGeometry args={[0.16, 0.032, 8, 16]} />
              </mesh>
              <mesh
                position={[0, 0.72, 0]}
                material={shared.ironMat}
                castShadow
              >
                <cylinderGeometry args={[0.06, 0.1, 0.96, 10]} />
              </mesh>
              {/* Tall Central Royal Palace Lantern */}
              {renderLantern(`center-l-${gi}`, [0, 1.38, 0], 1.18)}
              {/* Twin Scrolled Side Arms holding Front (-X) & Rear (+X) Flanking Palace Lanterns! */}
              {[-1, 1].map((ax) => (
                <group key={`sarm-${ax}`}>
                  <mesh
                    position={[ax * 0.22, 0.94, 0]}
                    geometry={shared.scrollArmGeo}
                    material={shared.ironMat}
                  />
                  <mesh
                    position={[ax * 0.22, 0.94, 0]}
                    scale={0.86}
                    geometry={shared.scrollArmGeo}
                    material={shared.goldMat}
                  />
                  {renderLantern(
                    `side-l-${gi}-${ax}`,
                    [ax * 0.44, 1.12, 0],
                    0.82,
                  )}
                </group>
              ))}
            </group>

            {/* Outer Cheek Buttress Pedestal + Sculpted Classical Marble Medici Finial Urn (resting along balustrade line!) */}
            <group position={[0, 0, sideSign * 0.92]}>
              <mesh
                position={[0, 0.68, 0]}
                material={shared.limestoneMat}
                castShadow
              >
                <boxGeometry args={[0.64, 1.36, 0.64]} />
              </mesh>
              <mesh position={[0, 1.4, 0]} material={shared.marbleMat}>
                <boxGeometry args={[0.74, 0.1, 0.74]} />
              </mesh>
              <mesh
                position={[0, 1.45, 0]}
                geometry={shared.finialUrnGeo}
                material={shared.marbleMat}
                castShadow
              />
              <mesh position={[0, 2.34, 0]} material={shared.goldMat}>
                <sphereGeometry args={[0.1, 10, 8]} />
              </mesh>
            </group>
          </group>
        );
      })}

      {/* =====================================================================
          2. SOARING VERSAILLES GRILLE ROYALE TRIPLE-ARCH WROUGHT-IRON OVERTHROW,
             GILDED LATTICE, ILLUMINATED CARTOUCHE SIGN & SUNBURST CROWN!
         ===================================================================== */}
      <group position={[0, archCenterY, 0]}>
        {/* Outer Structural Forged-Iron Main Arch (R = 3.0m) */}
        <mesh
          rotation={[0, Math.PI / 2, 0]}
          material={shared.ironMat}
          castShadow
        >
          <torusGeometry args={[halfSpan, 0.1, 10, 42, Math.PI]} />
        </mesh>
        {/* Middle Gilded-Bronze Lattice Arch Rib (R = 2.66m) */}
        <mesh rotation={[0, Math.PI / 2, 0]} material={shared.goldMat}>
          <torusGeometry args={[halfSpan - 0.34, 0.044, 8, 42, Math.PI]} />
        </mesh>
        {/* Lower Delicate Forged-Iron Scrollwork Inner Arch (R = 2.48m) */}
        <mesh
          rotation={[0, Math.PI / 2, 0]}
          material={shared.ironMat}
          castShadow
        >
          <torusGeometry args={[halfSpan - 0.52, 0.042, 8, 42, Math.PI]} />
        </mesh>

        {/* 19 Radial Forged-Iron & Gilded Sunburst Lattice Balusters + Decorative Scroll Rings */}
        {archSpokes.map((sp, si) => (
          <group key={`spoke-${si}`}>
            <mesh
              position={[0, sp.y, sp.z]}
              rotation={[Math.PI / 2 - sp.ang, 0, 0]}
              material={si % 2 === 0 ? shared.goldMat : shared.ironMat}
            >
              <cylinderGeometry args={[0.022, 0.022, 0.52, 6]} />
            </mesh>
            {si % 2 === 0 && (
              <mesh
                position={[0, sp.y, sp.z]}
                rotation={[0, Math.PI / 2, 0]}
                geometry={shared.latticeRingGeo}
                material={shared.goldMat}
              />
            )}
          </group>
        ))}

        {/* 15 Warm Glowing Festival Arch Pearl Bulbs tracing the sweeping golden curve at night */}
        {archPearls.map((p, pi) => (
          <mesh
            key={`apearl-${pi}`}
            position={[0, p.y, p.z]}
            geometry={shared.pearlBulbGeo}
            material={shared.pearlGlowMat}
          />
        ))}

        {/* Twin Ornate Horizontal Iron & Gold Transom Tie-Beams anchoring the Royal Signboard solidly to BOTH Pylons! */}
        <mesh position={[0, 0.72, 0]} material={shared.ironMat} castShadow>
          <boxGeometry args={[0.12, 0.1, gateWidth - 0.5]} />
        </mesh>
        <mesh position={[0, 0.64, 0]} material={shared.goldMat}>
          <boxGeometry args={[0.14, 0.036, gateWidth - 0.6]} />
        </mesh>
        <mesh position={[0, -0.22, 0]} material={shared.ironMat} castShadow>
          <boxGeometry args={[0.12, 0.09, gateWidth - 0.5]} />
        </mesh>
        <mesh position={[0, -0.14, 0]} material={shared.goldMat}>
          <boxGeometry args={[0.14, 0.036, gateWidth - 0.6]} />
        </mesh>

        {/* 4 Vertical Wrought-Iron & Gold Suspension Rods + Corner Scroll Volutes tying the Signboard up into the Arch! */}
        {[-1.72, -0.78, 0.78, 1.72].map((sz, si) => {
          const archTopY = Math.sqrt(
            Math.max(0.1, (halfSpan - 0.34) ** 2 - sz * sz),
          );
          const rodH = Math.max(0.2, archTopY - 0.72);
          return (
            <group key={`srod-${si}`}>
              <mesh
                position={[0, 0.72 + rodH / 2, sz]}
                material={shared.ironMat}
              >
                <cylinderGeometry args={[0.026, 0.026, rodH, 6]} />
              </mesh>
              <mesh position={[0, 0.78, sz]} material={shared.goldMat}>
                <sphereGeometry args={[0.056, 8, 6]} />
              </mesh>
            </group>
          );
        })}

        {/* Flanking Gilded S-Scroll Bracket Rings bridging Signboard Ends to the Stone Pylons */}
        {[-2.28, 2.28].map((sz, bi) => (
          <group key={`sbr-${bi}`} position={[0, 0.25, sz]}>
            <mesh
              position={[0, 0.18, 0]}
              rotation={[0, Math.PI / 2, 0]}
              material={shared.goldMat}
            >
              <torusGeometry args={[0.24, 0.028, 6, 16]} />
            </mesh>
            <mesh
              position={[0, -0.18, 0]}
              rotation={[0, Math.PI / 2, 0]}
              material={shared.ironMat}
            >
              <torusGeometry args={[0.19, 0.026, 6, 16]} />
            </mesh>
          </group>
        ))}

        {/* HERO DOUBLE-SIDED ILLUMINATED BAROQUE CARTOUCHE SIGNBOARD ("JARDIN ROYAL") */}
        <group position={[0, 0.25, 0]}>
          {/* Forged Iron Outer Box + Beveled Gilded Frame */}
          <mesh material={shared.ironMat} castShadow>
            <boxGeometry args={[0.2, 1.06, 3.88]} />
          </mesh>
          <mesh material={shared.goldMat}>
            <boxGeometry args={[0.22, 0.96, 3.78]} />
          </mesh>
          {/* Street-Facing (-X) & Park-Facing (+X) Illuminated Royal Enamel Faces */}
          <mesh
            position={[-0.115, 0, 0]}
            rotation={[0, -Math.PI / 2, 0]}
            material={shared.signMat}
          >
            <planeGeometry args={[3.68, 0.88]} />
          </mesh>
          <mesh
            position={[0.115, 0, 0]}
            rotation={[0, Math.PI / 2, 0]}
            material={shared.signMat}
          >
            <planeGeometry args={[3.68, 0.88]} />
          </mesh>
          {/* Ornamental Gilded Pediment Scroll Crest atop Signboard Center */}
          <mesh
            position={[0, 0.58, 0]}
            rotation={[0, Math.PI / 2, 0]}
            material={shared.goldMat}
          >
            <torusGeometry args={[0.38, 0.04, 8, 18, Math.PI]} />
          </mesh>
        </group>

        {/* =====================================================================
            3. CROWNING VERSAILLES GOLDEN SUNBURST MEDALLION & ROYAL CROWN
               SEATED CLEANLY ABOVE THE ARCH APEX ON A KEYSTONE SADDLE (ZERO CLIPPING!)
           ===================================================================== */}
        {/* Sculpted Iron & Gilded Keystone Saddle hugging the top crown of the outer arch */}
        <mesh position={[0, halfSpan + 0.08, 0]} material={shared.ironMat}>
          <boxGeometry args={[0.24, 0.18, 0.48]} />
        </mesh>
        <mesh position={[0, halfSpan + 0.18, 0]} material={shared.goldMat}>
          <boxGeometry args={[0.26, 0.06, 0.54]} />
        </mesh>

        {/* Sunburst Medallion resting squarely above the keystone (`bottom at halfSpan + 0.21`) */}
        <group position={[0, halfSpan + 0.72, 0]}>
          {/* Sculpted Gilded Oval Wreath Ring framing the Sunburst */}
          <mesh rotation={[0, Math.PI / 2, 0]} material={shared.goldMat}>
            <torusGeometry args={[0.48, 0.05, 8, 28]} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]} material={shared.ironMat}>
            <torusGeometry args={[0.39, 0.032, 8, 24]} />
          </mesh>
          {/* Burnished Central Golden Sun Medallion Disc */}
          <mesh
            rotation={[0, 0, Math.PI / 2]}
            material={shared.goldMat}
            castShadow
          >
            <cylinderGeometry args={[0.24, 0.24, 0.1, 20]} />
          </mesh>
          <mesh material={shared.goldMat}>
            <sphereGeometry args={[0.14, 12, 10]} />
          </mesh>
          {/* Radiant Golden Spokes cleanly inside the wreath + upper-arc outer halo rays (ZERO poking into arch!) */}
          {Array.from({ length: 12 }, (_, ri) => {
            const ang = (ri / 12) * Math.PI * 2;
            const isUpperHalo = Math.cos(ang) > -0.15;
            const len = isUpperHalo ? (ri % 2 === 0 ? 0.36 : 0.26) : 0.18;
            return (
              <mesh
                key={`sray-${ri}`}
                position={[
                  0,
                  Math.cos(ang) * (0.24 + len * 0.45),
                  Math.sin(ang) * (0.24 + len * 0.45),
                ]}
                rotation={[ang, 0, 0]}
                material={shared.goldMat}
              >
                <coneGeometry args={[0.03, len, 4]} />
              </mesh>
            );
          })}
          {/* Soaring Royal Crown Spire Finial seated cleanly atop the wreath ring */}
          <mesh position={[0, 0.58, 0]} material={shared.goldMat}>
            <cylinderGeometry args={[0.14, 0.1, 0.13, 12]} />
          </mesh>
          <mesh position={[0, 0.8, 0]} material={shared.goldMat}>
            <coneGeometry args={[0.068, 0.32, 6]} />
          </mesh>
        </group>
      </group>
    </group>
  );
});
