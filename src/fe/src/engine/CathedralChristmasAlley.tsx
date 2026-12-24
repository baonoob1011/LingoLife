import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture,
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  OctahedronGeometry,
  Quaternion,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import type { CathedralTextureSet } from "./cathedralTextures";

const ALLEY_Z_CENTER = 17.88;
const ARCH_XS = [-16.2, -12.0, -7.8, -3.6, 0.6, 4.8, 9.0, 13.2, 17.4];

type ChaletSpec = {
  x: number;
  title: string;
  subtitle: string;
  awningColor: string;
};

const CHALETS: readonly ChaletSpec[] = [
  {
    x: 11.1,
    title: "HOT COCOA & WAFFLES",
    subtitle: "WARM BELGIAN TREATS",
    awningColor: "#a81b2c",
  },
  {
    x: 2.7,
    title: "CHRISTMAS ORNAMENTS",
    subtitle: "HANDCRAFTED STARS",
    awningColor: "#18593c",
  },
  {
    x: -5.7,
    title: "MULLED CIDER & PIES",
    subtitle: "SPICED WINTER WARMERS",
    awningColor: "#a81b2c",
  },
  {
    x: -14.1,
    title: "CANDLES & WREATHS",
    subtitle: "PINE & BEESWAX",
    awningColor: "#18593c",
  },
];

function createAlleySignTexture(
  title: string,
  subtitle: string,
  bg = "#1a252b",
): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#e0bc5e";
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ctx.fillStyle = "#fae4a5";
  ctx.textAlign = "center";
  ctx.font = "bold 34px Georgia, serif";
  ctx.fillText(title, canvas.width / 2, 72, 464);

  ctx.fillStyle = "#dce5ea";
  ctx.font = "600 20px Arial, sans-serif";
  ctx.fillText(subtitle, canvas.width / 2, 112, 464);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Transforms the previously empty North alley (`z = 16.3..19.5`) and South/East
 * perimeter edges around St. Maple Cathedral into an enchanting, warm-lit
 * European Christmas Market Promenade:
 * - Full European cobblestone pavement + granite curbing replacing bare grass.
 * - 9 illuminated overhead pine-and-fairy-light arches with hanging golden
 *   star lanterns & catenary canopy lights creating a glowing Christmas tunnel.
 * - 4 cozy timber European Christmas Market chalets with snow-frosted roofs,
 *   striped awnings, glowing windows, festive wares & wooden signage.
 * - Frosted mini pines in barrels, teak benches, gift crates, South sidewalk
 *   cobblestones with warm brass bollard lights, and East curbside planters.
 */
export const CathedralChristmasAlley = memo(function CathedralChristmasAlley({
  night,
  textures,
}: {
  night: boolean;
  textures: CathedralTextureSet;
}) {
  const lightsARef = useRef<InstancedMesh>(null);
  const lightsBRef = useRef<InstancedMesh>(null);
  const baublesRef = useRef<InstancedMesh>(null);

  const canopyCurves = useMemo(() => {
    const list: CatmullRomCurve3[] = [];
    for (let i = 0; i < ARCH_XS.length - 1; i++) {
      const x1 = ARCH_XS[i];
      const x2 = ARCH_XS[i + 1];
      const midX = (x1 + x2) / 2;
      // Twin criss-crossing overhead warm fairy-light strands between arches
      list.push(
        new CatmullRomCurve3([
          new Vector3(x1, 3.42, ALLEY_Z_CENTER - 0.72),
          new Vector3(midX, 3.06, ALLEY_Z_CENTER),
          new Vector3(x2, 3.42, ALLEY_Z_CENTER + 0.72),
        ]),
      );
      list.push(
        new CatmullRomCurve3([
          new Vector3(x1, 3.42, ALLEY_Z_CENTER + 0.72),
          new Vector3(midX, 3.06, ALLEY_Z_CENTER),
          new Vector3(x2, 3.42, ALLEY_Z_CENTER - 0.72),
        ]),
      );
    }
    return list;
  }, []);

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

    const archIronGeo = regGeo(new TorusGeometry(1.36, 0.048, 6, 22, Math.PI));
    const archPineGeo = regGeo(new TorusGeometry(1.36, 0.092, 6, 22, Math.PI));
    const postGeo = regGeo(new CylinderGeometry(0.045, 0.055, 2.58, 8));
    const starGeo = regGeo(new OctahedronGeometry(0.16, 0));
    const bulbGeo = regGeo(new SphereGeometry(0.048, 6, 5));
    const baubleGeo = regGeo(new SphereGeometry(0.06, 7, 6));
    const miniPine1Geo = regGeo(new ConeGeometry(0.46, 0.78, 9));
    const miniPine2Geo = regGeo(new ConeGeometry(0.34, 0.68, 9));
    const miniPine3Geo = regGeo(new ConeGeometry(0.22, 0.56, 9));
    const barrelGeo = regGeo(new CylinderGeometry(0.32, 0.27, 0.48, 10));
    const wreathGeo = regGeo(new TorusGeometry(0.24, 0.065, 6, 14));
    const canopyWireGeos = canopyCurves.map((c) =>
      regGeo(new TubeGeometry(c, 12, 0.012, 4, false)),
    );
    const bollardPostGeo = regGeo(new CylinderGeometry(0.055, 0.07, 0.62, 8));
    const bollardLampGeo = regGeo(new CylinderGeometry(0.052, 0.052, 0.14, 8));
    const bollardCapGeo = regGeo(new ConeGeometry(0.085, 0.08, 8));

    const cobbleMat = regMat(
      new MeshStandardMaterial({
        map: textures.cobbleMap,
        bumpMap: textures.cobbleBump,
        bumpScale: 0.03,
        roughness: 0.85,
      }),
    );
    const curbMat = regMat(
      new MeshStandardMaterial({ color: "#b7afa0", roughness: 0.86 }),
    );
    const ironMat = regMat(
      new MeshStandardMaterial({
        color: "#1b2126",
        roughness: 0.42,
        metalness: 0.75,
      }),
    );
    const pineMat = regMat(
      new MeshStandardMaterial({ color: "#184d2c", roughness: 0.86 }),
    );
    const pineLushMat = regMat(
      new MeshStandardMaterial({ color: "#216138", roughness: 0.84 }),
    );
    const woodMat = regMat(
      new MeshStandardMaterial({ color: "#6e4226", roughness: 0.8 }),
    );
    const woodDarkMat = regMat(
      new MeshStandardMaterial({ color: "#4d2d18", roughness: 0.84 }),
    );
    const slateRoofMat = regMat(
      new MeshStandardMaterial({
        map: textures.slateRoofMap,
        roughness: 0.74,
      }),
    );
    const snowMat = regMat(
      new MeshStandardMaterial({
        color: "#f4f8fc",
        emissive: "#c6daf0",
        emissiveIntensity: night ? 0.14 : 0.04,
        roughness: 0.68,
      }),
    );
    const creamMat = regMat(
      new MeshStandardMaterial({ color: "#f4ead5", roughness: 0.72 }),
    );
    const redMat = regMat(
      new MeshStandardMaterial({ color: "#b81d2f", roughness: 0.56 }),
    );
    const greenMat = regMat(
      new MeshStandardMaterial({ color: "#17593b", roughness: 0.58 }),
    );
    const goldMat = regMat(
      new MeshStandardMaterial({
        color: "#e6c057",
        roughness: 0.25,
        metalness: 0.86,
      }),
    );
    const windowGlowMat = regMat(
      new MeshStandardMaterial({
        color: "#fff0c2",
        emissive: "#ffba4d",
        emissiveIntensity: night ? 2.1 : 0.55,
        roughness: 0.24,
      }),
    );
    const fairyGoldMat = regMat(
      new MeshStandardMaterial({
        color: "#ffe494",
        emissive: "#ffba3b",
        emissiveIntensity: night ? 3.2 : 1.05,
        roughness: 0.18,
      }),
    );
    const fairyWhiteMat = regMat(
      new MeshStandardMaterial({
        color: "#fffbef",
        emissive: "#ffe4a0",
        emissiveIntensity: night ? 3.0 : 0.95,
        roughness: 0.18,
      }),
    );
    const starMat = regMat(
      new MeshStandardMaterial({
        color: "#fff7d9",
        emissive: "#ffd159",
        emissiveIntensity: night ? 2.9 : 0.95,
        roughness: 0.2,
      }),
    );
    const stonePlanterMat = regMat(
      new MeshStandardMaterial({
        map: textures.limestoneMap,
        roughness: 0.84,
      }),
    );

    const welcomeTex = regTex(
      createAlleySignTexture("CHRISTMAS WALK", "ST. MAPLE MARKET LANE"),
    );
    const welcomeSignMat = regMat(
      new MeshStandardMaterial({ map: welcomeTex, roughness: 0.42 }),
    );
    const chaletSignMats = CHALETS.map((ch) => {
      const t = regTex(
        createAlleySignTexture(ch.title, ch.subtitle, "#2c1b12"),
      );
      return regMat(new MeshStandardMaterial({ map: t, roughness: 0.45 }));
    });

    return {
      geos,
      mats,
      texs,
      archIronGeo,
      archPineGeo,
      postGeo,
      starGeo,
      bulbGeo,
      baubleGeo,
      miniPine1Geo,
      miniPine2Geo,
      miniPine3Geo,
      barrelGeo,
      wreathGeo,
      canopyWireGeos,
      bollardPostGeo,
      bollardLampGeo,
      bollardCapGeo,
      cobbleMat,
      curbMat,
      ironMat,
      pineMat,
      pineLushMat,
      woodMat,
      woodDarkMat,
      slateRoofMat,
      snowMat,
      creamMat,
      redMat,
      greenMat,
      goldMat,
      windowGlowMat,
      fairyGoldMat,
      fairyWhiteMat,
      starMat,
      stonePlanterMat,
      welcomeSignMat,
      chaletSignMats,
    };
  }, [night, textures, canopyCurves]);

  useEffect(
    () => () => {
      shared.geos.forEach((g) => g.dispose());
      shared.mats.forEach((m) => m.dispose());
      shared.texs.forEach((t) => t.dispose());
    },
    [shared],
  );

  // Precompute all instanced arch fairy lights, canopy tunnel lights & ornaments
  const instances = useMemo(() => {
    const lightsA: Matrix4[] = [];
    const lightsB: Matrix4[] = [];
    const baubles: Matrix4[] = [];
    const pos = new Vector3();
    const quat = new Quaternion();
    const sc = new Vector3(1, 1, 1);

    const pushLight = (x: number, y: number, z: number, idx: number, s = 1) => {
      const m = new Matrix4();
      pos.set(x, y, z);
      sc.set(s, s, s);
      m.compose(pos, quat, sc);
      if (idx % 2 === 0) lightsA.push(m);
      else lightsB.push(m);
    };

    // 1. Fairy lights & ruby baubles studding all 9 overhead tunnel arches
    ARCH_XS.forEach((ax, ai) => {
      const steps = 12;
      for (let i = 0; i <= steps; i++) {
        const ang = (i / steps) * Math.PI;
        const z = ALLEY_Z_CENTER + Math.cos(ang) * 1.36;
        const y = 2.55 + Math.sin(ang) * 1.36;
        pushLight(ax + 0.08, y, z, i + ai, 1.05);
        pushLight(ax - 0.08, y, z, i + ai + 1, 1.05);
        if (i === 3 || i === 6 || i === 9) {
          const m = new Matrix4();
          pos.set(ax + 0.1, y - 0.08, z);
          sc.set(1.1, 1.1, 1.1);
          m.compose(pos, quat, sc);
          baubles.push(m);
        }
      }
    });

    // 2. Twinkling overhead canopy strands crisscrossing between all arches
    canopyCurves.forEach((curve, ci) => {
      const n = 9;
      for (let i = 1; i < n; i++) {
        const p = curve.getPoint(i / n);
        pushLight(p.x, p.y - 0.05, p.z, i + ci, 1.1);
      }
    });

    // 3. Eave icicle fairy lights lining the front roof edge of all 4 Christmas Chalets
    CHALETS.forEach((ch, ci) => {
      for (let k = -4; k <= 4; k++) {
        pushLight(ch.x + k * 0.38, 2.15, 17.56, k + 5 + ci, 0.9);
      }
    });

    // 4. Fairy lights on the 3 barrel mini pines between chalets & 4 East curbside planters
    [6.9, -1.5, -9.9].forEach((px, pi) => {
      for (let k = 0; k < 10; k++) {
        const t = k / 9;
        const a = t * 3.0 * Math.PI * 2;
        const r = 0.45 * (1 - t * 0.72);
        pushLight(
          px + Math.cos(a) * r,
          0.75 + t * 1.25,
          16.95 + Math.sin(a) * r,
          k + pi,
          0.85,
        );
      }
    });
    [21.8, 24.4, 32.8, 35.4].forEach((ez, ei) => {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        pushLight(
          18.08 + Math.cos(a) * 0.28,
          0.74,
          ez + Math.sin(a) * 0.28,
          k + ei,
          0.9,
        );
      }
    });

    return { lightsA, lightsB, baubles };
  }, [canopyCurves]);

  useLayoutEffect(() => {
    const apply = (mesh: InstancedMesh | null, list: Matrix4[]) => {
      if (!mesh) return;
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    apply(lightsARef.current, instances.lightsA);
    apply(lightsBRef.current, instances.lightsB);
    apply(baublesRef.current, instances.baubles);
  }, [instances]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const base = night ? 3.1 : 1.0;
    const amp = night ? 0.75 : 0.25;
    shared.fairyGoldMat.emissiveIntensity =
      base + Math.sin(t * 2.4 + 0.5) * amp;
    shared.fairyWhiteMat.emissiveIntensity = base + Math.cos(t * 2.4) * amp;
  });

  const vignetteXs = [6.9, -1.5, -9.9];
  const southBollardXs = [-14.0, -9.5, -5.0, -2.5, 2.5, 5.0, 9.5, 14.0];
  const eastCurbZs = [21.8, 24.4, 32.8, 35.4];

  return (
    <group name="CathedralChristmasAlley">
      {/* Warm night point-lights illuminating the entire North Christmas Market Tunnel */}
      {night &&
        [14.2, 5.2, -3.8, -12.8].map((lx, i) => (
          <pointLight
            key={`alley-light-${i}`}
            position={[lx, 3.15, ALLEY_Z_CENTER + 0.25]}
            color="#ffcf78"
            intensity={18}
            distance={15}
            decay={2}
          />
        ))}

      {/* =====================================================================
          1. NORTH CATHEDRAL CHRISTMAS MARKET PROMENADE (z = 16.32..19.44)
         ===================================================================== */}
      {/* European Cobblestone Pavement replacing the empty dark green strip */}
      <mesh
        position={[0.1, 0.028, ALLEY_Z_CENTER]}
        material={shared.cobbleMat}
        receiveShadow
      >
        <boxGeometry args={[36.6, 0.03, 3.14]} />
      </mesh>
      {/* Carved Granite Side Curbs */}
      {[16.34, 19.42].map((cz) => (
        <mesh
          key={cz}
          position={[0.1, 0.045, cz]}
          material={shared.curbMat}
          receiveShadow
        >
          <boxGeometry args={[36.6, 0.06, 0.14]} />
        </mesh>
      ))}

      {/* 9 Overhead Illuminated Pine & Fairy-Light Tunnel Arches */}
      {ARCH_XS.map((ax, idx) => (
        <group key={`arch-${idx}`} position={[ax, 0, ALLEY_Z_CENTER]}>
          {[-1.36, 1.36].map((pz) => (
            <mesh
              key={pz}
              position={[0, 1.29, pz]}
              geometry={shared.postGeo}
              material={shared.ironMat}
              castShadow
            />
          ))}
          <mesh
            position={[0, 2.55, 0]}
            rotation={[0, Math.PI / 2, 0]}
            geometry={shared.archIronGeo}
            material={shared.ironMat}
            castShadow
          />
          <mesh
            position={[0, 2.55, 0]}
            rotation={[0, Math.PI / 2, 0]}
            geometry={shared.archPineGeo}
            material={idx % 2 === 0 ? shared.pineMat : shared.pineLushMat}
          />
          {/* Glowing Hanging Golden Christmas Star centered under every arch */}
          <mesh position={[0, 3.62, 0]} material={shared.goldMat}>
            <cylinderGeometry args={[0.01, 0.01, 0.44, 5]} />
          </mesh>
          <mesh
            position={[0, 3.32, 0]}
            geometry={shared.starGeo}
            material={shared.starMat}
          />
        </group>
      ))}

      {/* East Entrance Sign Plaque facing Middle South Avenue ("CHRISTMAS WALK") */}
      <group position={[17.42, 3.72, ALLEY_Z_CENTER]}>
        <mesh material={shared.ironMat} castShadow>
          <boxGeometry args={[0.1, 0.56, 2.12]} />
        </mesh>
        <mesh
          position={[0.06, 0, 0]}
          rotation={[0, Math.PI / 2, 0]}
          material={shared.welcomeSignMat}
        >
          <planeGeometry args={[2.0, 0.48]} />
        </mesh>
        <mesh
          position={[-0.06, 0, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          material={shared.welcomeSignMat}
        >
          <planeGeometry args={[2.0, 0.48]} />
        </mesh>
      </group>

      {/* Overhead Crisscrossing Catenary Canopy Wires */}
      {shared.canopyWireGeos.map((geo, i) => (
        <mesh
          key={`alley-wire-${i}`}
          geometry={geo}
          material={shared.ironMat}
        />
      ))}

      {/* 4 Cozy Wooden European Christmas Market Chalet Stalls along the North Wall */}
      {CHALETS.map((ch, ci) => {
        const awningMat =
          ch.awningColor === "#a81b2c" ? shared.redMat : shared.greenMat;
        return (
          <group key={`chalet-${ci}`} position={[ch.x, 0, 16.92]}>
            {/* Timber Chalet Cabin Body */}
            <mesh
              position={[0, 1.05, -0.06]}
              material={shared.woodMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[3.2, 2.1, 1.0]} />
            </mesh>
            {/* Dark Timber Corner Trim Posts */}
            {[-1.56, 1.56].map((cx) => (
              <mesh
                key={cx}
                position={[cx, 1.05, 0.44]}
                material={shared.woodDarkMat}
              >
                <boxGeometry args={[0.12, 2.12, 0.12]} />
              </mesh>
            ))}
            {/* Warm Illuminated Serving Window Interior */}
            <mesh position={[0, 1.38, 0.45]} material={shared.windowGlowMat}>
              <planeGeometry args={[2.56, 0.86]} />
            </mesh>
            {/* Wooden Window Mullion Crossbars */}
            {[-0.85, 0, 0.85].map((mx) => (
              <mesh
                key={mx}
                position={[mx, 1.38, 0.46]}
                material={shared.woodDarkMat}
              >
                <boxGeometry args={[0.05, 0.88, 0.04]} />
              </mesh>
            ))}
            {/* Projecting Timber Serving Counter + Festive Display Items */}
            <mesh
              position={[0, 0.92, 0.56]}
              material={shared.woodDarkMat}
              castShadow
            >
              <boxGeometry args={[2.84, 0.1, 0.34]} />
            </mesh>
            {/* Cute Holiday Wares (cocoa mugs / gift boxes / glowing lantern) on counter */}
            <mesh position={[-0.95, 1.06, 0.58]} material={shared.redMat}>
              <cylinderGeometry args={[0.065, 0.055, 0.14, 8]} />
            </mesh>
            <mesh position={[-0.72, 1.05, 0.58]} material={shared.creamMat}>
              <cylinderGeometry args={[0.06, 0.055, 0.12, 8]} />
            </mesh>
            <mesh position={[0.1, 1.1, 0.58]} material={shared.redMat}>
              <boxGeometry args={[0.24, 0.24, 0.22]} />
            </mesh>
            <mesh position={[0.1, 1.1, 0.58]} material={shared.goldMat}>
              <boxGeometry args={[0.25, 0.06, 0.23]} />
            </mesh>
            <mesh position={[0.92, 1.1, 0.58]} material={shared.windowGlowMat}>
              <cylinderGeometry args={[0.07, 0.07, 0.22, 6]} />
            </mesh>
            <mesh position={[0.92, 1.24, 0.58]} material={shared.goldMat}>
              <coneGeometry args={[0.1, 0.09, 6]} />
            </mesh>

            {/* Striped Festive Market Awning */}
            {[-1.2, -0.72, -0.24, 0.24, 0.72, 1.2].map((ax, ai) => (
              <mesh
                key={ai}
                position={[ax, 1.9, 0.62]}
                rotation={[0.38, 0, 0]}
                material={ai % 2 === 0 ? awningMat : shared.creamMat}
                castShadow
              >
                <boxGeometry args={[0.48, 0.05, 0.54]} />
              </mesh>
            ))}

            {/* Steep Pitched Slate Roof + Crisp Snow Blanket Eaves */}
            <mesh
              position={[0, 2.38, 0.06]}
              rotation={[0.36, 0, 0]}
              material={shared.slateRoofMat}
              castShadow
            >
              <boxGeometry args={[3.56, 0.12, 1.56]} />
            </mesh>
            <mesh
              position={[0, 2.45, 0.08]}
              rotation={[0.36, 0, 0]}
              material={shared.snowMat}
            >
              <boxGeometry args={[3.6, 0.06, 1.52]} />
            </mesh>

            {/* Illuminated Wooden Chalet Fascia Sign */}
            <mesh
              position={[0, 2.28, 0.78]}
              material={shared.chaletSignMats[ci]}
            >
              <planeGeometry args={[1.9, 0.44]} />
            </mesh>

            {/* Mini Christmas Wreath beside Counter */}
            <mesh
              position={[-1.25, 0.52, 0.47]}
              geometry={shared.wreathGeo}
              material={shared.pineMat}
            />
          </group>
        );
      })}

      {/* Frosted Mini Christmas Pines in Wooden Barrels + Teak Benches between Chalets */}
      {vignetteXs.map((vx, vi) => (
        <group key={`vignette-${vi}`} position={[vx, 0, 16.95]}>
          {/* Mini Pine in Rustic Wooden Barrel */}
          <mesh
            position={[0, 0.24, 0]}
            geometry={shared.barrelGeo}
            material={shared.woodDarkMat}
            castShadow
          />
          <mesh position={[0, 0.44, 0]} material={shared.goldMat}>
            <cylinderGeometry args={[0.325, 0.325, 0.04, 10]} />
          </mesh>
          <mesh
            position={[0, 0.88, 0]}
            geometry={shared.miniPine1Geo}
            material={shared.pineMat}
            castShadow
          />
          <mesh
            position={[0, 1.38, 0]}
            geometry={shared.miniPine2Geo}
            material={shared.pineLushMat}
            castShadow
          />
          <mesh
            position={[0, 1.82, 0]}
            geometry={shared.miniPine3Geo}
            material={shared.pineMat}
            castShadow
          />
          <mesh
            position={[0, 2.18, 0]}
            geometry={shared.starGeo}
            material={shared.starMat}
            scale={0.75}
          />
          {/* Cozy Promenade Bench next to the Mini Pine */}
          <group position={[1.15, 0, 0]}>
            <mesh position={[0, 0.44, 0]} material={shared.woodMat} castShadow>
              <boxGeometry args={[1.28, 0.07, 0.42]} />
            </mesh>
            <mesh
              position={[0, 0.74, -0.18]}
              rotation={[-0.14, 0, 0]}
              material={shared.woodMat}
              castShadow
            >
              <boxGeometry args={[1.28, 0.3, 0.06]} />
            </mesh>
            {[-0.52, 0.52].map((lx) => (
              <mesh key={lx} position={[lx, 0.22, 0]} material={shared.ironMat}>
                <boxGeometry args={[0.07, 0.44, 0.38]} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* =====================================================================
          2. SOUTH SIDEWALK BORDER, WARM BOLLARD LIGHTS & EAST CURB PLANTERS
         ===================================================================== */}
      {/* South Cobblestone Sidewalk Strip between South Fence (37.6) & Row-2 Buildings (39.85) */}
      <mesh
        position={[0, 0.025, 38.78]}
        material={shared.cobbleMat}
        receiveShadow
      >
        <boxGeometry args={[35.4, 0.03, 1.92]} />
      </mesh>
      {/* 8 Warm Glowing Low Brass Bollard Path Lights along the South Promenade */}
      {southBollardXs.map((bx, bi) => (
        <group key={`bollard-${bi}`} position={[bx, 0, 38.32]}>
          <mesh
            position={[0, 0.31, 0]}
            geometry={shared.bollardPostGeo}
            material={shared.ironMat}
            castShadow
          />
          <mesh
            position={[0, 0.68, 0]}
            geometry={shared.bollardLampGeo}
            material={shared.fairyGoldMat}
          />
          <mesh
            position={[0, 0.79, 0]}
            geometry={shared.bollardCapGeo}
            material={shared.goldMat}
          />
        </group>
      ))}
      {/* Symmetrical Festive Stone Flower Planters flanking the Outer South Gate */}
      {[-2.9, 2.9].map((sx, si) => (
        <group key={`south-planter-${si}`} position={[sx, 0, 38.28]}>
          <mesh
            position={[0, 0.24, 0]}
            material={shared.stonePlanterMat}
            castShadow
          >
            <boxGeometry args={[1.2, 0.48, 0.66]} />
          </mesh>
          <mesh position={[0, 0.56, 0]} material={shared.pineLushMat}>
            <boxGeometry args={[1.05, 0.26, 0.5]} />
          </mesh>
          {[-0.32, 0, 0.32].map((fx) => (
            <mesh
              key={fx}
              position={[fx, 0.72, 0]}
              geometry={shared.baubleGeo}
              material={shared.redMat}
              scale={1.45}
            />
          ))}
        </group>
      ))}

      {/* Outer East Curbside Limestone & Evergreen Holiday Planters along Middle South Avenue */}
      {eastCurbZs.map((ez, ei) => (
        <group key={`east-curb-${ei}`} position={[18.08, 0, ez]}>
          <mesh
            position={[0, 0.24, 0]}
            material={shared.stonePlanterMat}
            castShadow
          >
            <boxGeometry args={[0.62, 0.48, 0.92]} />
          </mesh>
          <mesh position={[0, 0.58, 0]} material={shared.pineMat} castShadow>
            <boxGeometry args={[0.5, 0.3, 0.78]} />
          </mesh>
          {[-0.22, 0, 0.22].map((fz, fi) => (
            <mesh
              key={fi}
              position={[0.04, 0.76, fz]}
              geometry={shared.baubleGeo}
              material={fi === 1 ? shared.goldMat : shared.redMat}
              scale={1.4}
            />
          ))}
        </group>
      ))}

      {/* =====================================================================
          3. INSTANCED TWINKLING FAIRY LIGHTS & RUBY ORNAMENTS (3 DRAW CALLS)
         ===================================================================== */}
      <instancedMesh
        ref={lightsARef}
        args={[shared.bulbGeo, shared.fairyGoldMat, instances.lightsA.length]}
      />
      <instancedMesh
        ref={lightsBRef}
        args={[shared.bulbGeo, shared.fairyWhiteMat, instances.lightsB.length]}
      />
      <instancedMesh
        ref={baublesRef}
        args={[shared.baubleGeo, shared.redMat, instances.baubles.length]}
      />
    </group>
  );
});
