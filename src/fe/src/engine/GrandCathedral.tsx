import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Material,
  type Mesh,
} from "three";
import { CathedralChristmasDecor } from "./CathedralChristmasDecor";
import { CathedralFountain } from "./CathedralFountain";
import { StaticMeshBatcher } from "./spatial/StaticMeshBatcher";
import type { CathedralTextureSet } from "./cathedralTextures";
import { CHURCH_PRECINCT_BOUNDS } from "./southExtension";

const { centerZ } = CHURCH_PRECINCT_BOUNDS;

/** Creates an extruded steep European pitched gable roof prism. */
function createGableRoofGeometry(
  spanWidth: number,
  ridgeHeight: number,
  length: number,
): ExtrudeGeometry {
  const shape = new Shape();
  shape.moveTo(-spanWidth / 2, 0);
  shape.lineTo(0, ridgeHeight);
  shape.lineTo(spanWidth / 2, 0);
  shape.closePath();

  const geo = new ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -length / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Creates an authentic pointed Gothic Ogive Arch frame geometry. */
function createPointedArchGeometry(
  halfSpan: number,
  height: number,
  thickness: number,
  depth: number,
): ExtrudeGeometry {
  const outer = new Shape();
  outer.moveTo(-halfSpan, 0);
  outer.quadraticCurveTo(-halfSpan * 0.92, height * 0.72, 0, height);
  outer.quadraticCurveTo(halfSpan * 0.92, height * 0.72, halfSpan, 0);
  const ih = Math.max(0.2, height - thickness * 1.15);
  const iw = Math.max(0.2, halfSpan - thickness);
  outer.lineTo(iw, 0);
  outer.quadraticCurveTo(iw * 0.9, ih * 0.72, 0, ih);
  outer.quadraticCurveTo(-iw * 0.9, ih * 0.72, -iw, 0);
  outer.closePath();

  const geo = new ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Creates a triangular carved Gothic gable / wimperg wall. */
function createGablePedimentGeometry(
  width: number,
  height: number,
  thickness: number,
): ExtrudeGeometry {
  const shape = new Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(0, height);
  shape.lineTo(width / 2, 0);
  shape.closePath();

  const geo = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Breathtaking European Gothic Cathedral (`St. Maple Cathedral`) crafted with:
 * - Procedural Ashlar Limestone masonry, Scalloped Slate roof shingles,
 *   Cobblestone courtyard star mosaic, Carved Oak doors, Gilded Gothic Clock
 *   faces, and luminous 16-petal Rose & Lancet stained-glass windows.
 * - Twin 23.5m Bell Towers with swinging bronze bells, spire lucarnes,
 *   corner pinnacles, central octagonal lantern dome + Notre-Dame-style flèche,
 *   triple pointed Gothic portals, flying buttresses, and polygonal apse.
 * - Lush European Cathedral Square: animated tiered marble fountain, blooming
 *   rose & lavender parterres, arched rose garden trellises, Italian cypresses,
 *   flowering white ornamental trees, marble urns, benches, Victorian twin-globe
 *   lampposts, and an English Cathedral Notice Board.
 */
export const GrandCathedral = memo(function GrandCathedral({
  night,
  textures,
}: {
  night: boolean;
  textures: CathedralTextureSet;
}) {
  const bellLeftRef = useRef<Mesh>(null);
  const bellRightRef = useRef<Mesh>(null);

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

    // Architectural roofs, pediments & pointed Gothic arches
    const naveRoofGeo = regGeo(createGableRoofGeometry(8.2, 4.3, 15.0));
    naveRoofGeo.rotateY(Math.PI / 2);
    const transeptRoofGeo = regGeo(createGableRoofGeometry(5.6, 3.2, 13.0));
    const facadeGableGeo = regGeo(createGablePedimentGeometry(7.2, 3.6, 0.56));
    facadeGableGeo.rotateY(Math.PI / 2);
    const portalPedimentGeo = regGeo(
      createGablePedimentGeometry(4.1, 2.5, 0.42),
    );
    portalPedimentGeo.rotateY(Math.PI / 2);
    const transeptGableGeo = regGeo(
      createGablePedimentGeometry(5.2, 3.0, 0.48),
    );

    const mainArchOuterGeo = regGeo(
      createPointedArchGeometry(1.78, 2.45, 0.34, 0.56),
    );
    mainArchOuterGeo.rotateY(Math.PI / 2);
    const mainArchInnerGeo = regGeo(
      createPointedArchGeometry(1.48, 2.05, 0.26, 0.38),
    );
    mainArchInnerGeo.rotateY(Math.PI / 2);
    const sideArchGeo = regGeo(
      createPointedArchGeometry(0.95, 1.45, 0.22, 0.36),
    );
    sideArchGeo.rotateY(Math.PI / 2);
    const lancetHoodGeo = regGeo(
      createPointedArchGeometry(0.72, 1.12, 0.16, 0.22),
    );

    // Spires, pinnacles, bells, colonnettes & botanical geometries
    const mainSpireGeo = regGeo(new ConeGeometry(1.6, 8.2, 8));
    const flecheSpireGeo = regGeo(new ConeGeometry(0.66, 6.6, 8));
    const pinnacleShaftGeo = regGeo(new BoxGeometry(0.4, 1.6, 0.4));
    const pinnacleTipGeo = regGeo(new ConeGeometry(0.3, 1.5, 4));
    const apseRoofGeo = regGeo(new ConeGeometry(3.9, 4.0, 8));
    const bellGeo = regGeo(new ConeGeometry(0.46, 0.78, 14));
    const colonnetteGeo = regGeo(new CylinderGeometry(0.085, 0.095, 3.1, 10));
    const cypressTier1Geo = regGeo(new ConeGeometry(0.58, 2.4, 9));
    const cypressTier2Geo = regGeo(new ConeGeometry(0.45, 2.2, 9));
    const cypressTier3Geo = regGeo(new ConeGeometry(0.28, 1.6, 9));
    const trunkGeo = regGeo(new CylinderGeometry(0.11, 0.16, 0.9, 8));
    const flowerBloomGeo = regGeo(new SphereGeometry(0.145, 8, 6));
    const blossomCanopyGeo = regGeo(new SphereGeometry(1.05, 12, 10));
    const trellisArchGeo = regGeo(
      new TorusGeometry(1.15, 0.045, 6, 20, Math.PI),
    );

    // Textured European PBR Materials
    const stoneMainMat = regMat(
      new MeshStandardMaterial({
        map: textures.limestoneMap,
        bumpMap: textures.limestoneBump,
        bumpScale: 0.04,
        roughness: 0.84,
      }),
    );
    const stoneLightMat = regMat(
      new MeshStandardMaterial({
        color: "#f4eee0",
        bumpMap: textures.limestoneBump,
        bumpScale: 0.025,
        roughness: 0.76,
      }),
    );
    const stoneShadowMat = regMat(
      new MeshStandardMaterial({
        color: "#c8beaa",
        bumpMap: textures.limestoneBump,
        bumpScale: 0.035,
        roughness: 0.88,
      }),
    );
    const slateRoofMat = regMat(
      new MeshStandardMaterial({
        map: textures.slateRoofMap,
        bumpMap: textures.slateRoofBump,
        bumpScale: 0.05,
        roughness: 0.7,
        metalness: 0.18,
      }),
    );
    const cobbleStarMat = regMat(
      new MeshStandardMaterial({
        map: textures.plazaStarMap,
        bumpMap: textures.cobbleBump,
        bumpScale: 0.025,
        roughness: 0.84,
      }),
    );
    const oakDoorMat = regMat(
      new MeshStandardMaterial({
        map: textures.oakDoorMap,
        roughness: 0.72,
      }),
    );
    const clockFaceMat = regMat(
      new MeshStandardMaterial({
        map: textures.clockFaceMap,
        emissiveMap: textures.clockFaceMap,
        emissive: "#ffe494",
        emissiveIntensity: 0.35,
        roughness: 0.32,
      }),
    );
    const noticeMat = regMat(
      new MeshStandardMaterial({
        map: textures.noticeBoardMap,
        roughness: 0.45,
      }),
    );
    const copperPatinaMat = regMat(
      new MeshStandardMaterial({
        color: "#4a7f70",
        roughness: 0.52,
        metalness: 0.38,
      }),
    );
    const goldMat = regMat(
      new MeshStandardMaterial({
        color: "#e6c057",
        roughness: 0.24,
        metalness: 0.88,
      }),
    );
    const bronzeMat = regMat(
      new MeshStandardMaterial({
        color: "#856233",
        roughness: 0.38,
        metalness: 0.76,
      }),
    );
    const belfryDarkMat = regMat(
      new MeshStandardMaterial({ color: "#191e26", roughness: 0.92 }),
    );
    const ironMat = regMat(
      new MeshStandardMaterial({
        color: "#1b2126",
        roughness: 0.42,
        metalness: 0.76,
      }),
    );
    const cypressMat = regMat(
      new MeshStandardMaterial({ color: "#25502b", roughness: 0.88 }),
    );
    const hedgeMat = regMat(
      new MeshStandardMaterial({ color: "#366b35", roughness: 0.88 }),
    );
    const blossomMat = regMat(
      new MeshStandardMaterial({ color: "#f7e3eb", roughness: 0.82 }),
    );
    const blossomInnerMat = regMat(
      new MeshStandardMaterial({ color: "#f3c7d8", roughness: 0.84 }),
    );
    const trunkMat = regMat(
      new MeshStandardMaterial({ color: "#593e2b", roughness: 0.92 }),
    );
    const roseRedMat = regMat(
      new MeshStandardMaterial({ color: "#cf3449", roughness: 0.72 }),
    );
    const rosePinkMat = regMat(
      new MeshStandardMaterial({ color: "#f08fa8", roughness: 0.74 }),
    );
    const roseCreamMat = regMat(
      new MeshStandardMaterial({ color: "#faf0d4", roughness: 0.74 }),
    );
    const lavenderMat = regMat(
      new MeshStandardMaterial({ color: "#8c61c2", roughness: 0.76 }),
    );
    const benchWoodMat = regMat(
      new MeshStandardMaterial({ color: "#6e462b", roughness: 0.76 }),
    );

    return {
      geos,
      mats,
      naveRoofGeo,
      transeptRoofGeo,
      facadeGableGeo,
      portalPedimentGeo,
      transeptGableGeo,
      mainArchOuterGeo,
      mainArchInnerGeo,
      sideArchGeo,
      lancetHoodGeo,
      mainSpireGeo,
      flecheSpireGeo,
      pinnacleShaftGeo,
      pinnacleTipGeo,
      apseRoofGeo,
      bellGeo,
      colonnetteGeo,
      cypressTier1Geo,
      cypressTier2Geo,
      cypressTier3Geo,
      trunkGeo,
      flowerBloomGeo,
      blossomCanopyGeo,
      trellisArchGeo,
      stoneMainMat,
      stoneLightMat,
      stoneShadowMat,
      slateRoofMat,
      cobbleStarMat,
      oakDoorMat,
      clockFaceMat,
      noticeMat,
      copperPatinaMat,
      goldMat,
      bronzeMat,
      belfryDarkMat,
      ironMat,
      cypressMat,
      hedgeMat,
      blossomMat,
      blossomInnerMat,
      trunkMat,
      roseRedMat,
      rosePinkMat,
      roseCreamMat,
      lavenderMat,
      benchWoodMat,
    };
  }, [textures]);

  const dynamicMats = useMemo(() => {
    const roseGlassMat = new MeshStandardMaterial({
      map: textures.roseWindowMap,
      emissiveMap: textures.roseWindowMap,
      emissive: "#fff2cc",
      emissiveIntensity: night ? 1.65 : 0.38,
      roughness: 0.2,
      side: DoubleSide,
    });
    const lancetGlassMat = new MeshStandardMaterial({
      map: textures.lancetWindowMap,
      emissiveMap: textures.lancetWindowMap,
      emissive: "#ffebb5",
      emissiveIntensity: night ? 1.5 : 0.34,
      roughness: 0.22,
      side: DoubleSide,
    });
    const lampGlowMat = new MeshStandardMaterial({
      color: "#fff6d1",
      emissive: "#ffc254",
      emissiveIntensity: night ? 2.8 : 0.9,
      roughness: 0.2,
    });
    return { roseGlassMat, lancetGlassMat, lampGlowMat };
  }, [night, textures.roseWindowMap, textures.lancetWindowMap]);

  useEffect(
    () => () => {
      shared.geos.forEach((g) => g.dispose());
      shared.mats.forEach((m) => m.dispose());
    },
    [shared],
  );

  useEffect(
    () => () => {
      dynamicMats.roseGlassMat.dispose();
      dynamicMats.lancetGlassMat.dispose();
      dynamicMats.lampGlowMat.dispose();
    },
    [dynamicMats],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (bellLeftRef.current) {
      bellLeftRef.current.rotation.z = Math.sin(t * 1.45) * 0.14;
    }
    if (bellRightRef.current) {
      bellRightRef.current.rotation.z = Math.sin(t * 1.45 + 0.8) * 0.14;
    }
  });

  const buttressXs = [2.4, 0.2, -7.8, -10.2];
  const cypressSpots: [number, number, number][] = [
    [-16.0, 21.1, 1.2],
    [-16.0, 36.1, 1.2],
    [-11.6, 21.0, 1.1],
    [-11.6, 36.2, 1.1],
    [7.2, 21.1, 1.15],
    [7.2, 36.1, 1.15],
    [16.0, 21.0, 1.08],
    [16.0, 36.2, 1.08],
  ];

  return (
    <StaticMeshBatcher name="StMapleGrandCathedral" batchKey={night}>
      {/* Warm architectural night-lighting wash illuminating the Cathedral facade & fountain */}
      {night && (
        <>
          <pointLight
            position={[10.5, 6.2, centerZ]}
            color="#ffd382"
            intensity={32}
            distance={26}
            decay={2}
          />
          <pointLight
            position={[13.0, 3.8, centerZ]}
            color="#ffe5a3"
            intensity={16}
            distance={14}
            decay={2}
          />
        </>
      )}

      {/* =====================================================================
          1. MONUMENTAL EUROPEAN GOTHIC CATHEDRAL (facing +X toward East Gate)
         ===================================================================== */}
      <group position={[0, 0, centerZ]}>
        {/* Raised Ashlar Limestone Plinth Foundation */}
        <mesh
          position={[-3.0, 0.38, 0]}
          material={shared.stoneShadowMat}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[23.6, 0.76, 8.6]} />
        </mesh>
        <mesh
          position={[-4.2, 0.38, 0]}
          material={shared.stoneShadowMat}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[5.4, 0.76, 13.4]} />
        </mesh>

        {/* Grand Ceremonial Marble Steps descending East into the Forecourt */}
        {[0, 1, 2, 3].map((step) => (
          <mesh
            key={step}
            position={[8.75 + step * 0.44, 0.62 - step * 0.16, 0]}
            material={
              step % 2 === 0 ? shared.stoneLightMat : shared.stoneMainMat
            }
            receiveShadow
            castShadow
          >
            <boxGeometry args={[0.5, 0.18, 9.6 + step * 0.45]} />
          </mesh>
        ))}

        {/* Carved Stone Balustrades + Twin Bronze Entrance Candelabra Standards */}
        {[-4.95, 4.95].map((bz) => (
          <group key={bz} position={[9.48, 0, bz]}>
            <mesh
              position={[0, 0.44, 0]}
              material={shared.stoneMainMat}
              castShadow
            >
              <boxGeometry args={[2.05, 0.88, 0.48]} />
            </mesh>
            <mesh position={[0, 0.92, 0]} material={shared.stoneLightMat}>
              <boxGeometry args={[2.18, 0.12, 0.58]} />
            </mesh>
            {/* Victorian Twin-Globe Bronze Candelabra */}
            <mesh
              position={[0.75, 1.7, 0]}
              material={shared.ironMat}
              castShadow
            >
              <cylinderGeometry args={[0.055, 0.095, 1.55, 10]} />
            </mesh>
            <mesh position={[0.75, 2.38, 0]} material={shared.ironMat}>
              <boxGeometry args={[0.06, 0.06, 0.64]} />
            </mesh>
            {[-0.28, 0, 0.28].map((lz, li) => (
              <group key={lz} position={[0.75, li === 1 ? 2.66 : 2.52, lz]}>
                <mesh material={dynamicMats.lampGlowMat}>
                  <sphereGeometry args={[li === 1 ? 0.16 : 0.13, 10, 8]} />
                </mesh>
                <mesh position={[0, 0.18, 0]} material={shared.goldMat}>
                  <coneGeometry args={[0.14, 0.18, 6]} />
                </mesh>
              </group>
            ))}
          </group>
        ))}

        {/* === A. GRAND WESTWORK FACADE, TRIPLE POINTED PORTALS & ROSE WINDOW === */}
        <mesh
          position={[6.4, 6.0, 0]}
          material={shared.stoneMainMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[4.2, 10.6, 5.4]} />
        </mesh>
        {/* Horizontal Carved Stone Cornice Moldings across Facade */}
        {[5.1, 6.05, 10.95].map((cy) => (
          <mesh
            key={cy}
            position={[6.55, cy, 0]}
            material={shared.stoneLightMat}
            castShadow
          >
            <boxGeometry args={[4.5, 0.28, 11.1]} />
          </mesh>
        ))}
        {/* Gallery of Kings (Gothic stone arcade colonnade at y = 5.58m) */}
        {[-2.1, -1.5, -0.9, -0.3, 0.3, 0.9, 1.5, 2.1].map((gz) => (
          <group key={gz} position={[8.6, 5.58, gz]}>
            <mesh material={shared.stoneLightMat}>
              <cylinderGeometry args={[0.08, 0.09, 0.78, 8]} />
            </mesh>
            <mesh position={[0, 0.42, 0]} material={shared.goldMat}>
              <sphereGeometry args={[0.09, 6, 6]} />
            </mesh>
          </group>
        ))}

        {/* Central Deeply Recessed Pointed Gothic Cathedral Portal */}
        <group position={[8.52, 0.76, 0]}>
          {/* Stepped portal piers + 4 slender marble flanking colonnettes */}
          {[-1.72, 1.72].map((jz) => (
            <mesh
              key={jz}
              position={[0.2, 1.55, jz]}
              material={shared.stoneLightMat}
              castShadow
            >
              <boxGeometry args={[0.74, 3.1, 0.56]} />
            </mesh>
          ))}
          {[-1.38, -1.16, 1.16, 1.38].map((cz, ci) => (
            <mesh
              key={cz}
              position={[0.38 - (ci === 1 || ci === 2 ? 0.16 : 0), 1.55, cz]}
              geometry={shared.colonnetteGeo}
              material={shared.stoneLightMat}
            />
          ))}
          {/* Concentric Pointed Gothic Ogive Archivolts */}
          <mesh
            position={[0.32, 2.65, 0]}
            geometry={shared.mainArchOuterGeo}
            material={shared.stoneLightMat}
            castShadow
          />
          <mesh
            position={[0.18, 2.65, 0]}
            geometry={shared.mainArchInnerGeo}
            material={shared.stoneShadowMat}
          />
          {/* Carved Dark-Oak Double Cathedral Doors with Iron Hinges & Gold Rings */}
          <mesh position={[0.05, 1.55, 0]} material={shared.oakDoorMat}>
            <boxGeometry args={[0.16, 3.1, 2.48]} />
          </mesh>
          {[-0.26, 0.26].map((hz) => (
            <mesh
              key={hz}
              position={[0.16, 1.28, hz]}
              rotation={[0, Math.PI / 2, 0]}
              material={shared.goldMat}
            >
              <torusGeometry args={[0.1, 0.024, 6, 12]} />
            </mesh>
          ))}
          {/* Glowing Stained-Glass Pointed Tympanum above Doors */}
          <mesh
            position={[0.1, 2.95, 0]}
            rotation={[0, Math.PI / 2, 0]}
            material={dynamicMats.roseGlassMat}
          >
            <circleGeometry args={[1.18, 22, 0, Math.PI]} />
          </mesh>
          {/* Soaring Carved Gothic Gable Pediment (Wimperg) + Gold Cross */}
          <mesh
            position={[0.42, 3.72, 0]}
            geometry={shared.portalPedimentGeo}
            material={shared.stoneLightMat}
            castShadow
          />
          <mesh position={[0.48, 6.55, 0]} material={shared.goldMat}>
            <boxGeometry args={[0.08, 0.72, 0.08]} />
          </mesh>
          <mesh position={[0.48, 6.72, 0]} material={shared.goldMat}>
            <boxGeometry args={[0.08, 0.08, 0.42]} />
          </mesh>
        </group>

        {/* ICONIC LUMINOUS 16-PETAL GOTHIC ROSE WINDOW (Facade Centerpiece!) */}
        <group position={[8.62, 8.45, 0]}>
          <mesh
            rotation={[0, Math.PI / 2, 0]}
            material={shared.stoneLightMat}
            castShadow
          >
            <torusGeometry args={[2.02, 0.26, 10, 32]} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]} material={shared.goldMat}>
            <torusGeometry args={[1.82, 0.06, 8, 32]} />
          </mesh>
          <mesh
            position={[0.05, 0, 0]}
            rotation={[0, Math.PI / 2, 0]}
            material={dynamicMats.roseGlassMat}
          >
            <circleGeometry args={[1.88, 36]} />
          </mesh>
        </group>

        {/* Central Facade Carved Gable Peak + Golden Spire Cross */}
        <mesh
          position={[8.3, 11.15, 0]}
          geometry={shared.facadeGableGeo}
          material={shared.stoneLightMat}
          castShadow
        />
        <group position={[8.42, 15.35, 0]}>
          <mesh material={shared.goldMat} castShadow>
            <boxGeometry args={[0.11, 1.45, 0.11]} />
          </mesh>
          <mesh position={[0, 0.3, 0]} material={shared.goldMat} castShadow>
            <boxGeometry args={[0.11, 0.11, 0.86]} />
          </mesh>
        </group>

        {/* === B. SOARING TWIN 23.5M EUROPEAN GOTHIC BELL TOWERS & SPIRES === */}
        {[-3.68, 3.68].map((tz, ti) => (
          <group key={tz} position={[6.55, 0.76, tz]}>
            {/* Lower & Middle Textured Limestone Tower Shaft */}
            <mesh
              position={[0, 5.2, 0]}
              material={shared.stoneMainMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[3.55, 10.4, 3.55]} />
            </mesh>
            {/* Upper Belfry Gallery Level */}
            <mesh
              position={[0, 12.45, 0]}
              material={shared.stoneLightMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[3.24, 4.1, 3.24]} />
            </mesh>
            {/* Projecting Corner Buttress Pilasters & 4 Pointed Stone Pinnacles */}
            {[-1.76, 1.76].map((bx) =>
              [-1.76, 1.76].map((bz) => (
                <group key={`${bx},${bz}`} position={[bx, 0, bz]}>
                  <mesh
                    position={[0, 5.2, 0]}
                    material={shared.stoneLightMat}
                    castShadow
                  >
                    <boxGeometry args={[0.5, 10.4, 0.5]} />
                  </mesh>
                  <mesh
                    position={[0, 12.1, 0]}
                    material={shared.stoneLightMat}
                    castShadow
                  >
                    <boxGeometry args={[0.38, 3.6, 0.38]} />
                  </mesh>
                  <mesh
                    position={[0, 14.6, 0]}
                    geometry={shared.pinnacleShaftGeo}
                    material={shared.stoneLightMat}
                    castShadow
                  />
                  <mesh
                    position={[0, 16.05, 0]}
                    geometry={shared.pinnacleTipGeo}
                    material={shared.stoneLightMat}
                    castShadow
                  />
                  <mesh position={[0, 16.86, 0]} material={shared.goldMat}>
                    <sphereGeometry args={[0.085, 8, 6]} />
                  </mesh>
                </group>
              )),
            )}

            {/* Pointed Side Entrance Portal at Tower Base */}
            <mesh position={[1.79, 1.25, 0]} material={shared.oakDoorMat}>
              <boxGeometry args={[0.16, 2.45, 1.5]} />
            </mesh>
            <mesh
              position={[1.88, 2.0, 0]}
              geometry={shared.sideArchGeo}
              material={shared.stoneLightMat}
              castShadow
            />

            {/* Iconic Gilded European Gothic Clock Face on Front of Both Towers */}
            <group position={[1.82, 8.9, 0]}>
              <mesh rotation={[0, Math.PI / 2, 0]} material={shared.goldMat}>
                <torusGeometry args={[0.88, 0.08, 8, 24]} />
              </mesh>
              <mesh
                position={[0.03, 0, 0]}
                rotation={[0, Math.PI / 2, 0]}
                material={shared.clockFaceMat}
              >
                <circleGeometry args={[0.84, 24]} />
              </mesh>
            </group>

            {/* Stained-Glass Lancet Window below the Clock */}
            <mesh
              position={[1.8, 5.95, 0]}
              rotation={[0, Math.PI / 2, 0]}
              material={dynamicMats.lancetGlassMat}
            >
              <planeGeometry args={[1.15, 2.55]} />
            </mesh>

            {/* Recessed Gothic Belfry Louvers on all 4 faces + Swinging Bronze Bell */}
            {[
              { pos: [1.64, 12.45, 0] as const, rotY: Math.PI / 2 },
              { pos: [-1.64, 12.45, 0] as const, rotY: -Math.PI / 2 },
              { pos: [0, 12.45, 1.64] as const, rotY: 0 },
              { pos: [0, 12.45, -1.64] as const, rotY: Math.PI },
            ].map((face, fi) => (
              <group key={fi} position={face.pos} rotation={[0, face.rotY, 0]}>
                <mesh material={shared.belfryDarkMat}>
                  <planeGeometry args={[1.58, 2.65]} />
                </mesh>
                <mesh position={[0, 0, 0.04]} material={shared.stoneLightMat}>
                  <boxGeometry args={[0.15, 2.65, 0.09]} />
                </mesh>
                <mesh position={[0, 1.3, 0.04]} material={shared.stoneLightMat}>
                  <torusGeometry args={[0.8, 0.12, 6, 16, Math.PI]} />
                </mesh>
              </group>
            ))}
            {/* Gently Swinging Bronze Cathedral Bell */}
            <mesh
              ref={ti === 0 ? bellLeftRef : bellRightRef}
              userData={{ dynamic: true }}
              position={[0, 12.55, 0]}
              geometry={shared.bellGeo}
              material={shared.bronzeMat}
            />

            {/* Tower Parapet Crown + Scalloped Slate Octagonal Spire (23.5m!) */}
            <mesh
              position={[0, 14.65, 0]}
              material={shared.stoneLightMat}
              castShadow
            >
              <boxGeometry args={[3.62, 0.38, 3.62]} />
            </mesh>
            <mesh position={[0, 15.05, 0]} material={shared.copperPatinaMat}>
              <cylinderGeometry args={[1.52, 1.66, 0.58, 8]} />
            </mesh>
            <mesh
              position={[0, 19.0, 0]}
              geometry={shared.mainSpireGeo}
              material={shared.slateRoofMat}
              castShadow
            />
            {/* Spire Decorative Gilded Dormer Gables (Lucarnes) */}
            {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ang) => (
              <mesh
                key={ang}
                position={[Math.cos(ang) * 1.15, 16.45, Math.sin(ang) * 1.15]}
                rotation={[0, -ang, 0]}
                material={shared.stoneLightMat}
              >
                <coneGeometry args={[0.28, 1.05, 4]} />
              </mesh>
            ))}
            {/* Gleaming Golden Cathedral Cross atop each 23.5m Spire */}
            <group position={[0, 23.6, 0]}>
              <mesh position={[0, -0.55, 0]} material={shared.goldMat}>
                <sphereGeometry args={[0.2, 10, 8]} />
              </mesh>
              <mesh material={shared.goldMat} castShadow>
                <boxGeometry args={[0.12, 1.65, 0.12]} />
              </mesh>
              <mesh
                position={[0, 0.36, 0]}
                material={shared.goldMat}
                castShadow
              >
                <boxGeometry args={[0.12, 0.12, 0.94]} />
              </mesh>
            </group>
          </group>
        ))}

        {/* === C. GRAND NAVE, LATIN-CROSS TRANSEPT, LANTERN DOME, APSE & BUTTRESSES === */}
        <mesh
          position={[-3.2, 5.85, 0]}
          material={shared.stoneMainMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[15.0, 10.2, 7.2]} />
        </mesh>
        {/* Steep Textured Slate Pitched Nave Roof + Verdigris & Gold Ridge Cresting */}
        <mesh
          position={[-3.2, 10.9, 0]}
          geometry={shared.naveRoofGeo}
          material={shared.slateRoofMat}
          castShadow
        />
        <mesh position={[-3.2, 15.25, 0]} material={shared.copperPatinaMat}>
          <boxGeometry args={[14.9, 0.28, 0.24]} />
        </mesh>
        {[-9.4, -7.2, -1.4, 1.0, 3.4].map((rx) => (
          <mesh key={rx} position={[rx, 15.62, 0]} material={shared.goldMat}>
            <coneGeometry args={[0.1, 0.48, 4]} />
          </mesh>
        ))}

        {/* Crossing Transept Wings */}
        <mesh
          position={[-4.2, 5.65, 0]}
          material={shared.stoneMainMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[4.8, 9.8, 12.6]} />
        </mesh>
        <mesh
          position={[-4.2, 10.5, 0]}
          geometry={shared.transeptRoofGeo}
          material={shared.slateRoofMat}
          castShadow
        />

        {/* North & South Transept Gable Facades + Secondary Rose Windows */}
        {[-1, 1].map((dir) => (
          <group key={dir} position={[-4.2, 0, dir * 6.32]}>
            <mesh
              position={[0, 10.55, 0]}
              geometry={shared.transeptGableGeo}
              material={shared.stoneLightMat}
              castShadow
            />
            <mesh position={[0, 13.95, 0]} material={shared.goldMat} castShadow>
              <boxGeometry args={[0.09, 0.96, 0.09]} />
            </mesh>
            <mesh position={[0, 14.18, 0]} material={shared.goldMat}>
              <boxGeometry args={[0.52, 0.09, 0.09]} />
            </mesh>
            <mesh
              position={[0, 7.8, dir * 0.06]}
              material={shared.stoneLightMat}
            >
              <torusGeometry args={[1.45, 0.18, 8, 26]} />
            </mesh>
            <mesh
              position={[0, 7.8, dir * 0.1]}
              rotation={[0, dir > 0 ? 0 : Math.PI, 0]}
              material={dynamicMats.roseGlassMat}
            >
              <circleGeometry args={[1.34, 28]} />
            </mesh>
            {[-0.95, 0.95].map((lx) => (
              <group key={lx} position={[lx, 3.65, dir * 0.08]}>
                <mesh
                  rotation={[0, dir > 0 ? 0 : Math.PI, 0]}
                  material={dynamicMats.lancetGlassMat}
                >
                  <planeGeometry args={[1.08, 3.55]} />
                </mesh>
                <mesh
                  position={[0, 1.72, dir * 0.05]}
                  geometry={shared.lancetHoodGeo}
                  material={shared.stoneLightMat}
                />
              </group>
            ))}
          </group>
        ))}

        {/* Octagonal Crossing Lantern Drum + Verdigris Copper Notre-Dame Flèche (21.5m!) */}
        <group position={[-4.2, 13.8, 0]}>
          <mesh material={shared.stoneLightMat} castShadow>
            <cylinderGeometry args={[1.45, 1.55, 2.1, 8]} />
          </mesh>
          {/* Glowing clerestory windows wrapping the octagonal crossing lantern */}
          {Array.from({ length: 8 }, (_, wi) => {
            const ang = (wi / 8) * Math.PI * 2;
            return (
              <mesh
                key={wi}
                position={[Math.cos(ang) * 1.48, 0.05, Math.sin(ang) * 1.48]}
                rotation={[0, -ang + Math.PI / 2, 0]}
                material={dynamicMats.lancetGlassMat}
              >
                <planeGeometry args={[0.62, 1.25]} />
              </mesh>
            );
          })}
          <mesh
            position={[0, 1.35, 0]}
            material={shared.copperPatinaMat}
            castShadow
          >
            <cylinderGeometry args={[0.92, 1.48, 0.9, 8]} />
          </mesh>
          <mesh
            position={[0, 4.85, 0]}
            geometry={shared.flecheSpireGeo}
            material={shared.copperPatinaMat}
            castShadow
          />
          <mesh position={[0, 8.45, 0]} material={shared.goldMat}>
            <boxGeometry args={[0.09, 1.15, 0.09]} />
          </mesh>
          <mesh position={[0, 8.72, 0]} material={shared.goldMat}>
            <boxGeometry args={[0.09, 0.09, 0.62]} />
          </mesh>
        </group>

        {/* Polygonal Semicircular Chancel / Apse at West End */}
        <group position={[-10.9, 0.76, 0]}>
          <mesh
            position={[0, 4.75, 0]}
            material={shared.stoneMainMat}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[3.58, 3.72, 9.5, 8]} />
          </mesh>
          <mesh
            position={[0, 11.4, 0]}
            geometry={shared.apseRoofGeo}
            material={shared.slateRoofMat}
            castShadow
          />
          <mesh position={[0, 13.5, 0]} material={shared.goldMat}>
            <sphereGeometry args={[0.2, 10, 8]} />
          </mesh>
          {[-0.72, 0, 0.72].map((ang) => {
            const wx = -Math.cos(ang) * 3.66;
            const wz = Math.sin(ang) * 3.66;
            return (
              <mesh
                key={ang}
                position={[wx, 5.3, wz]}
                rotation={[0, -Math.PI / 2 - ang, 0]}
                material={dynamicMats.lancetGlassMat}
              >
                <planeGeometry args={[1.15, 4.3]} />
              </mesh>
            );
          })}
        </group>

        {/* Gothic Flying Buttresses, Pinnacles & Pointed Stained-Glass Lancet Bays */}
        {buttressXs.map((bx) =>
          [-1, 1].map((side) => (
            <group key={`${bx},${side}`}>
              <mesh
                position={[bx, 4.45, side * 4.28]}
                material={shared.stoneLightMat}
                castShadow
              >
                <boxGeometry args={[0.66, 7.5, 0.76]} />
              </mesh>
              <mesh
                position={[bx, 8.95, side * 4.28]}
                geometry={shared.pinnacleShaftGeo}
                material={shared.stoneLightMat}
              />
              <mesh
                position={[bx, 10.35, side * 4.28]}
                geometry={shared.pinnacleTipGeo}
                material={shared.stoneLightMat}
              />
              <mesh
                position={[bx, 11.15, side * 4.28]}
                material={shared.goldMat}
              >
                <sphereGeometry args={[0.07, 6, 6]} />
              </mesh>
              {/* Double-tier flying buttress arches */}
              <mesh
                position={[bx, 7.8, side * 3.85]}
                rotation={[side * 0.42, 0, 0]}
                material={shared.stoneLightMat}
                castShadow
              >
                <boxGeometry args={[0.38, 0.42, 1.38]} />
              </mesh>
              <mesh
                position={[bx, 5.7, side * 3.85]}
                rotation={[side * 0.36, 0, 0]}
                material={shared.stoneLightMat}
              >
                <boxGeometry args={[0.32, 0.32, 1.32]} />
              </mesh>
              {/* Recessed Tall Stained-Glass Lancet Window with Pointed Stone Hood */}
              <group position={[bx - 1.1, 5.5, side * 3.65]}>
                <mesh
                  rotation={[0, side > 0 ? 0 : Math.PI, 0]}
                  material={dynamicMats.lancetGlassMat}
                >
                  <planeGeometry args={[1.18, 4.6]} />
                </mesh>
                <mesh
                  position={[0, 2.25, side * 0.04]}
                  geometry={shared.lancetHoodGeo}
                  material={shared.stoneLightMat}
                />
                <mesh
                  position={[0, -2.36, side * 0.06]}
                  material={shared.stoneLightMat}
                >
                  <boxGeometry args={[1.4, 0.16, 0.24]} />
                </mesh>
              </group>
            </group>
          )),
        )}
      </group>

      {/* =====================================================================
          2. GRAND EUROPEAN CATHEDRAL PLAZA, FOUNTAIN, ROSE ARCHES & GARDENS
         ===================================================================== */}
      {/* St. Peter's-Style Radial Star Compass Mosaic beneath the Forecourt Fountain */}
      <mesh
        position={[13.0, 0.052, centerZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={shared.cobbleStarMat}
        receiveShadow
      >
        <circleGeometry args={[3.55, 36]} />
      </mesh>

      {/* Realistic Multi-Tier Flowing Water Octagonal Marble Fountain */}
      <group userData={{ dynamic: true }}>
        <CathedralFountain
          position={[13.0, 0, centerZ]}
          night={night}
          textures={textures}
        />

        {/* Luxury European Christmas (Noel) Trees, Wreaths, Garlands, Canopy Lights & Snow */}
        <CathedralChristmasDecor night={night} />
      </group>

      {/* Ornate Double-Sided Cathedral Notice & Christmas Mass Board inside North Forecourt */}
      <group position={[14.35, 0, 23.65]} rotation={[0, 0.82, 0]}>
        {[-0.55, 0.55].map((px) => (
          <mesh
            key={px}
            position={[px, 1.05, 0]}
            material={shared.ironMat}
            castShadow
          >
            <cylinderGeometry args={[0.045, 0.055, 2.1, 8]} />
          </mesh>
        ))}
        <mesh position={[0, 1.58, 0]} material={shared.ironMat} castShadow>
          <boxGeometry args={[1.38, 0.96, 0.1]} />
        </mesh>
        <mesh position={[0, 1.58, 0.06]} material={shared.noticeMat}>
          <planeGeometry args={[1.26, 0.84]} />
        </mesh>
        <mesh
          position={[0, 1.58, -0.06]}
          rotation={[0, Math.PI, 0]}
          material={shared.noticeMat}
        >
          <planeGeometry args={[1.26, 0.84]} />
        </mesh>
        <mesh position={[0, 2.12, 0]} material={shared.goldMat}>
          <boxGeometry args={[1.44, 0.08, 0.14]} />
        </mesh>
      </group>

      {/* Symmetrical Formal Rose Parterre Beds (West half holds Royal Christmas Trees; East half holds Festive Pergola) */}
      {[21.8, 35.4].map((gz, gi) => (
        <group key={gz} position={[12.5, 0, gz]}>
          <mesh
            position={[0, 0.22, 0]}
            material={shared.stoneMainMat}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[6.4, 0.44, 2.25]} />
          </mesh>
          <mesh position={[0, 0.46, 0]} material={shared.stoneLightMat}>
            <boxGeometry args={[6.56, 0.08, 2.38]} />
          </mesh>
          {/* Formal Boxwood Hedge & Holiday Poinsettia/Rose Bed on East Half (x = +1.45 -> world 13.95) */}
          <mesh
            position={[1.45, 0.62, 0]}
            material={shared.hedgeMat}
            castShadow
          >
            <boxGeometry args={[3.1, 0.48, 1.88]} />
          </mesh>
          {/* Decorative East Corner Marble Urn */}
          <group position={[2.85, 0.72, 0]}>
            <mesh material={shared.stoneLightMat} castShadow>
              <cylinderGeometry args={[0.24, 0.15, 0.42, 10]} />
            </mesh>
            <mesh
              position={[0, 0.3, 0]}
              geometry={shared.flowerBloomGeo}
              material={shared.roseRedMat}
              scale={1.45}
            />
          </group>
          {/* Blooming Crimson Poinsettia, Cream Rose & Lavender Clusters on East Half */}
          {[0.3, 1.05, 1.85, 2.45].map((fx, fi) => (
            <group key={fx} position={[fx, 0.9, 0]}>
              <mesh
                position={[0, 0, -0.4]}
                geometry={shared.flowerBloomGeo}
                material={
                  fi % 2 === 0 ? shared.roseRedMat : shared.roseCreamMat
                }
              />
              <mesh
                position={[0.12, 0.06, 0.02]}
                geometry={shared.flowerBloomGeo}
                material={
                  fi % 2 === 0 ? shared.roseCreamMat : shared.lavenderMat
                }
              />
              <mesh
                position={[-0.1, 0.03, 0.4]}
                geometry={shared.flowerBloomGeo}
                material={fi % 2 === 0 ? shared.roseRedMat : shared.rosePinkMat}
              />
            </group>
          ))}
          {/* Wrought-Iron Arched Pergola Trellis aligned at world x = 14.0 (local x = +1.5) */}
          <group position={[1.5, 0.5, 0]}>
            {[-1.15, 1.15].map((tx) => (
              <mesh
                key={tx}
                position={[tx, 1.0, 0]}
                material={shared.ironMat}
                castShadow
              >
                <cylinderGeometry args={[0.04, 0.045, 2.0, 8]} />
              </mesh>
            ))}
            <mesh
              position={[0, 2.0, 0]}
              geometry={shared.trellisArchGeo}
              material={shared.ironMat}
              castShadow
            />
            {[-0.95, -0.45, 0, 0.45, 0.95].map((ax, ai) => {
              const ay =
                2.0 + Math.sqrt(Math.max(0, 1.15 * 1.15 - ax * ax)) + 0.05;
              return (
                <mesh
                  key={ax}
                  position={[ax, ay, gi === 0 ? 0.06 : -0.06]}
                  geometry={shared.flowerBloomGeo}
                  material={
                    ai % 2 === 0 ? shared.roseRedMat : shared.roseCreamMat
                  }
                  scale={1.15}
                />
              );
            })}
          </group>
        </group>
      ))}

      {/* Classic Wrought-Iron & Teak Cathedral Garden Benches */}
      {[
        { x: 11.4, z: 23.75, rotY: 0 },
        { x: 11.4, z: 33.45, rotY: Math.PI },
        { x: 1.8, z: 21.15, rotY: 0 },
        { x: 1.8, z: 36.05, rotY: Math.PI },
      ].map((b, bi) => (
        <group key={bi} position={[b.x, 0, b.z]} rotation={[0, b.rotY, 0]}>
          <mesh
            position={[0, 0.46, 0]}
            material={shared.benchWoodMat}
            castShadow
          >
            <boxGeometry args={[1.65, 0.08, 0.48]} />
          </mesh>
          <mesh
            position={[0, 0.78, -0.22]}
            rotation={[-0.16, 0, 0]}
            material={shared.benchWoodMat}
            castShadow
          >
            <boxGeometry args={[1.65, 0.34, 0.07]} />
          </mesh>
          {[-0.68, 0.68].map((lx) => (
            <mesh key={lx} position={[lx, 0.24, 0]} material={shared.ironMat}>
              <boxGeometry args={[0.08, 0.48, 0.44]} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Victorian Garden Lampposts along the Side Promenades */}
      {[
        [4.5, 20.85],
        [4.5, 36.35],
        [-9.2, 20.85],
        [-9.2, 36.35],
      ].map(([lx, lz], li) => (
        <group key={li} position={[lx, 0, lz]}>
          <mesh position={[0, 1.45, 0]} material={shared.ironMat} castShadow>
            <cylinderGeometry args={[0.045, 0.08, 2.9, 8]} />
          </mesh>
          <mesh position={[0, 2.98, 0]} material={dynamicMats.lampGlowMat}>
            <sphereGeometry args={[0.16, 10, 8]} />
          </mesh>
          <mesh position={[0, 3.18, 0]} material={shared.goldMat}>
            <coneGeometry args={[0.17, 0.2, 6]} />
          </mesh>
        </group>
      ))}

      {/* Tall Slender Mediterranean Italian Cypress Trees framing the Cathedral */}
      {cypressSpots.map(([cx, cz, sc], ci) => (
        <group key={ci} position={[cx, 0, cz]} scale={sc}>
          <mesh
            position={[0, 0.45, 0]}
            geometry={shared.trunkGeo}
            material={shared.trunkMat}
            castShadow
          />
          <mesh
            position={[0, 1.8, 0]}
            geometry={shared.cypressTier1Geo}
            material={shared.cypressMat}
            castShadow
          />
          <mesh
            position={[0, 3.2, 0]}
            geometry={shared.cypressTier2Geo}
            material={shared.cypressMat}
            castShadow
          />
          <mesh
            position={[0, 4.35, 0]}
            geometry={shared.cypressTier3Geo}
            material={shared.cypressMat}
            castShadow
          />
        </group>
      ))}

      {/* Flowering Ornamental White/Blush Magnolia Trees at the West Sanctuary Corners */}
      {[
        [-15.6, 24.4],
        [-15.6, 32.8],
      ].map(([mx, mz], mi) => (
        <group key={mi} position={[mx, 0, mz]}>
          <mesh position={[0, 1.15, 0]} material={shared.trunkMat} castShadow>
            <cylinderGeometry args={[0.14, 0.2, 2.3, 8]} />
          </mesh>
          <mesh
            position={[0, 2.7, 0]}
            geometry={shared.blossomCanopyGeo}
            material={shared.blossomMat}
            scale={[1.15, 0.92, 1.15]}
            castShadow
          />
          <mesh
            position={[0.55, 2.45, 0.35]}
            geometry={shared.blossomCanopyGeo}
            material={shared.blossomInnerMat}
            scale={0.68}
          />
          <mesh
            position={[-0.48, 2.5, -0.32]}
            geometry={shared.blossomCanopyGeo}
            material={shared.blossomMat}
            scale={0.62}
          />
        </group>
      ))}
    </StaticMeshBatcher>
  );
});
