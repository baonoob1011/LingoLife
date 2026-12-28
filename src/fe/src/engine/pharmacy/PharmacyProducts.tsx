import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import {
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { pharmacyZones, type PharmacyProduct } from "./layout";

const PROD_GLB = "/assets/3d/products/pharmacy-products.glb";
const ATLAS_URL = "/assets/brands/longchau/textures/product-atlas.png";

function createAtlasMaterial(map: ReturnType<TextureLoader["load"]>) {
  const mat = new MeshStandardMaterial({
    map,
    roughness: 0.34,
    metalness: 0.05,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute vec2 labelCell;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
vec2 pTile = vec2(
  (labelCell.x + 0.02 + 0.96 * uv.x) / 16.0,
  1.0 - (labelCell.y + 0.02 + 0.96 * uv.y) / 12.0
);
vMapUv = pTile;`,
      );
  };
  return mat;
}

interface Placement {
  x: number;

  y: number;

  z: number;

  yaw: number;

  product: PharmacyProduct;
}

function buildPlacements(): Placement[] {
  const list: Placement[] = [];
  const tierHeights = [0.5, 0.96, 1.42, 1.86];

  for (const zone of pharmacyZones) {
    if (zone.prescriptionOnly) {
      // Stock prescription medicine cabinets behind consultation counter (Z = -24.15)
      const cabXs = [-6.6, -4.4, -2.2, 0.0, 2.2];
      const rxTiers = [0.47, 0.92, 1.37, 1.82];
      let idx = 0;
      for (const cx of cabXs) {
        for (const ty of rxTiers) {
          for (let c = -3; c <= 3; c++) {
            const product = zone.items[idx % zone.items.length];
            list.push({
              x: cx + c * 0.25,
              y: ty,
              z: -24.18,
              yaw: 0,
              product,
            });
            idx++;
          }
        }
      }
      continue;
    }

    if (zone.vertical) {
      // Medical Equipment glass display cabinet along right wall (X = 8.45, Z in [-15.2, -10.8])
      const eqTiers = [0.64, 1.14, 1.64];
      let idx = 0;
      for (const ty of eqTiers) {
        for (let k = 0; k < 12; k++) {
          const product = zone.items[idx % zone.items.length];
          list.push({
            x: 8.42,
            y: ty,
            z: -10.8 - k * 0.4,
            yaw: -Math.PI / 2,
            product,
          });
          idx++;
        }
      }
      continue;
    }

    // Standard double-sided white metal pharmacy gondola (4 tiers x 2 sides x 10 facings)
    let idx = 0;
    for (const side of [-1, 1]) {
      for (const ty of tierHeights) {
        for (let k = 0; k < 10; k++) {
          const product = zone.items[idx % zone.items.length];
          list.push({
            x: zone.x - zone.w / 2 + 0.32 + k * ((zone.w - 0.64) / 9),
            y: ty,
            z: zone.z + side * 0.24,
            yaw: side > 0 ? 0 : Math.PI,
            product,
          });
          idx++;
        }
      }
    }
  }
  return list;
}

/**
 * Renders ~650 stocked 3D pharmacy products across all 8 departments using
 * InstancedMesh (1 draw call per packaging family) and a single 192-SKU texture atlas.
 */
export function PharmacyShelfProducts() {
  const { scene } = useLoader(GLTFLoader, PROD_GLB);
  const atlas = useLoader(TextureLoader, ATLAS_URL);

  const built = useMemo(() => {
    atlas.colorSpace = SRGBColorSpace;
    atlas.anisotropy = 4;
    const mat = createAtlasMaterial(atlas);
    const placements = buildPlacements();
    const byFamily = new Map<string, Placement[]>();
    for (const p of placements) {
      const arr = byFamily.get(p.product.family) ?? [];
      arr.push(p);
      byFamily.set(p.product.family, arr);
    }

    const root = new Group();
    const disposables: { dispose: () => void }[] = [mat];
    const matrix = new Matrix4();
    const quat = new Quaternion();
    const pos = new Vector3();
    const scale = new Vector3(1, 1, 1);
    const up = new Vector3(0, 1, 0);

    for (const [family, items] of byFamily) {
      const src = scene.getObjectByName(family);
      if (!(src instanceof Mesh)) continue;
      const geo = src.geometry.clone();
      const cells = new Float32Array(items.length * 2);
      const mesh = new InstancedMesh(geo, mat, items.length);
      items.forEach((item, i) => {
        pos.set(item.x, item.y, item.z);
        quat.setFromAxisAngle(up, item.yaw);
        matrix.compose(pos, quat, scale);
        mesh.setMatrixAt(i, matrix);
        cells[i * 2] = item.product.cellX;
        cells[i * 2 + 1] = item.product.cellY;
      });
      geo.setAttribute("labelCell", new InstancedBufferAttribute(cells, 2));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      root.add(mesh);
      disposables.push(geo);
    }

    return { root, disposables };
  }, [scene, atlas]);

  useEffect(
    () => () => {
      for (const d of built.disposables) d.dispose();
    },
    [built],
  );

  return <primitive object={built.root} dispose={null} />;
}

/**
 * High-detail rotatable 3D product preview loaded lazily ONLY when inspecting a product.
 */
export function PharmacyProductPreview({
  product,
  rotationY = 0,
}: {
  product: PharmacyProduct;
  rotationY?: number;
}) {
  const { scene } = useLoader(GLTFLoader, PROD_GLB);
  const atlas = useLoader(TextureLoader, ATLAS_URL);
  const groupRef = useRef<Group>(null);

  const preview = useMemo(() => {
    atlas.colorSpace = SRGBColorSpace;
    atlas.anisotropy = 8;
    const src = scene.getObjectByName(product.family);
    if (!(src instanceof Mesh)) return null;
    const geo = src.geometry.clone();
    const uv = geo.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      const u = (product.cellX + 0.02 + 0.96 * uv.getX(i)) / 16;
      const v = 1 - (product.cellY + 0.02 + 0.96 * uv.getY(i)) / 12;
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    const mat = new MeshStandardMaterial({
      map: atlas,
      roughness: 0.3,
      metalness: 0.06,
    });
    return { geo, mat };
  }, [scene, atlas, product]);

  useEffect(
    () => () => {
      preview?.geo.dispose();
      preview?.mat.dispose();
    },
    [preview],
  );

  useFrame((_, dt) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += dt * 0.55;
    }
  });

  if (!preview) return null;
  return (
    <group
      ref={groupRef}
      rotation={[0.12, rotationY, 0]}
      position={[0, -0.42, 0]}
      scale={5.2}
    >
      <mesh geometry={preview.geo} material={preview.mat} />
    </group>
  );
}
