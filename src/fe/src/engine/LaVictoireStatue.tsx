import { memo, useEffect, useMemo, useState } from "react";
import {
  Box3,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  bakeCurvaturePatina,
  createAgedBronzeMaterial,
  createAgedBronzePBRTextures,
  createLaVictoireSculptureAssets,
  createParisianBronzeEnvMap,
} from "./laVictoireSculpt";

/**
 * Drop-in museum sculpture asset path (CC0 / CC-BY `.glb` from Sketchfab or
 * Blender). When this file is placed under `public/assets/3d/props/`, the
 * monument automatically auto-scales, auto-grounds, and shades it in Aged Cast
 * Bronze + Verdigris Patina PBR! Otherwise it seamlessly uses the procedural
 * Neoclassical sculpture.
 */
export const CUSTOM_LA_VICTOIRE_GLB_URL = "/assets/3d/props/la_victoire.glb";

const TARGET_CUSTOM_STATUE_HEIGHT = 4.65;
const GLB_MAGIC_UINT32 = 0x46546c67; // ASCII "glTF"
const MAX_VERTS_FOR_CURVATURE_BAKE = 140000;

interface LoadedCustomStatue {
  root: Group;

  applyNight: (night: boolean) => void;

  dispose: () => void;
}

/**
 * Loads an optional museum `.glb` statue if present at `CUSTOM_LA_VICTOIRE_GLB_URL`,
 * verifies binary glTF header (ignoring Vite SPA HTML fallback), auto-normalizes
 * its height & plinth grounding, and applies our Aged Bronze + Verdigris Patina PBR.
 */
function useOptionalCustomStatue(night: boolean): LoadedCustomStatue | null {
  const [rawBuffer, setRawBuffer] = useState<ArrayBuffer | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(CUSTOM_LA_VICTOIRE_GLB_URL)
      .then((res) => {
        const contentType = (
          res.headers.get("content-type") ?? ""
        ).toLowerCase();
        if (!res.ok || contentType.includes("text/html")) return null;
        return res.arrayBuffer();
      })
      .then((buf) => {
        if (cancelled || !buf || buf.byteLength < 12) return;
        const view = new DataView(buf);
        if (view.getUint32(0, true) !== GLB_MAGIC_UINT32) return;
        setRawBuffer(buf);
      })
      .catch(() => {
        // Optional drop-in model not present; stay cleanly on procedural statue
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const [loaded, setLoaded] = useState<LoadedCustomStatue | null>(null);

  useEffect(() => {
    if (!rawBuffer) return;
    let cancelled = false;
    const loader = new GLTFLoader();

    loader.parse(
      rawBuffer.slice(0),
      "",
      (gltf) => {
        if (cancelled) return;
        const pbr = createAgedBronzePBRTextures(false);
        const nightEnvMap = createParisianBronzeEnvMap(true);
        const createdGeos: BufferGeometry[] = [];
        const createdMats: Material[] = [];

        const model = gltf.scene;
        const box = new Box3().setFromObject(model);
        const size = new Vector3();
        const center = new Vector3();
        box.getSize(size);
        box.getCenter(center);

        const safeHeight = Math.max(size.y, 0.01);
        const scale = TARGET_CUSTOM_STATUE_HEIGHT / safeHeight;

        const wrapper = new Group();
        wrapper.name = "LaVictoireCustomGLB";

        // Domed cast-bronze plinth base anchoring the imported sculpture flush onto the marble drum
        const plinthGeo = new CylinderGeometry(0.96, 1.06, 0.24, 36);
        createdGeos.push(plinthGeo);
        const plinthMat = createAgedBronzeMaterial(pbr, false, false);
        createdMats.push(plinthMat);
        const plinth = new Mesh(plinthGeo, plinthMat);
        plinth.position.y = -0.1;
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        wrapper.add(plinth);

        model.scale.setScalar(scale);
        model.position.set(
          -center.x * scale,
          -box.min.y * scale + 0.01,
          -center.z * scale,
        );
        // Face North (-Z) toward viewers approaching from the Versailles Rose Garden
        model.rotation.y = Math.PI;

        model.traverse((node) => {
          if (!(node instanceof Mesh)) return;
          node.castShadow = true;
          node.receiveShadow = true;

          const srcMat = Array.isArray(node.material)
            ? node.material[0]
            : node.material;
          const normalMap =
            srcMat instanceof MeshStandardMaterial ? srcMat.normalMap : null;

          const geo = node.geometry.clone();
          createdGeos.push(geo);
          const posCount = geo.getAttribute("position")?.count ?? 0;
          const baked =
            posCount > 0 && posCount <= MAX_VERTS_FOR_CURVATURE_BAKE;
          if (baked) {
            bakeCurvaturePatina(geo, {
              baseExposure: 0.62,
              curvatureStrength: 2.2,
              verdigrisBias: 0.42,
              heightVerdigrisMaxY: box.min.y + size.y * 0.22,
            });
          }

          const bronzeMat = createAgedBronzeMaterial(pbr, false, baked);
          if (normalMap) {
            bronzeMat.normalMap = normalMap;
            bronzeMat.bumpMap = null;
          }
          createdMats.push(bronzeMat);
          node.geometry = geo;
          node.material = bronzeMat;
        });

        wrapper.add(model);

        setLoaded({
          root: wrapper,
          applyNight: (active) => {
            for (const material of createdMats) {
              if (!(material instanceof MeshStandardMaterial)) continue;
              material.envMap = active ? nightEnvMap : pbr.envMap;
              material.envMapIntensity = active ? 0.9 : 1.65;
              material.emissiveIntensity = active ? 0.34 : 0.14;
            }
          },
          dispose: () => {
            createdGeos.forEach((g) => g.dispose());
            createdMats.forEach((m) => m.dispose());
            pbr.dispose();
            nightEnvMap.dispose();
          },
        });
      },
      () => {
        // Ignore invalid GLB silently and retain procedural fallback
      },
    );

    return () => {
      cancelled = true;
    };
  }, [rawBuffer]);

  useEffect(() => loaded?.applyNight(night), [loaded, night]);

  useEffect(() => () => loaded?.dispose(), [loaded]);

  return loaded;
}

/**
 * Renders the hero Aged-Bronze *La Victoire* monument statue:
 * automatically uses `/assets/3d/props/la_victoire.glb` if dropped in, or
 * displays our sunlit Parisian-IBL procedural Neoclassical sculpture otherwise.
 */
export const LaVictoireStatue = memo(function LaVictoireStatue({
  night,
}: {
  night: boolean;
}) {
  const customStatue = useOptionalCustomStatue(night);
  const procedural = useMemo(() => createLaVictoireSculptureAssets(false), []);
  const nightEnvMap = useMemo(() => createParisianBronzeEnvMap(true), []);

  useEffect(() => {
    const material = procedural.bronzeMat;
    const dayEnvMap = material.envMap;
    material.envMap = night ? nightEnvMap : dayEnvMap;
    material.envMapIntensity = night ? 0.9 : 1.65;
    material.emissiveIntensity = night ? 0.34 : 0.14;
    return () => {
      material.envMap = dayEnvMap;
    };
  }, [night, nightEnvMap, procedural]);

  useEffect(
    () => () => {
      procedural.dispose();
      nightEnvMap.dispose();
    },
    [procedural, nightEnvMap],
  );

  if (customStatue) {
    return (
      <group position={[0, 4.7, 0]}>
        <primitive object={customStatue.root} dispose={null} />
      </group>
    );
  }

  return (
    <mesh
      position={[0, 4.7, 0]}
      scale={1.15}
      geometry={procedural.statueGeo}
      material={procedural.bronzeMat}
      castShadow
      receiveShadow
    />
  );
});
