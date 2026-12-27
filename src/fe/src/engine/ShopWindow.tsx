import { useLayoutEffect, useRef } from "react";
import { useLoader } from "@react-three/fiber";
import { Mesh, MeshBasicMaterial, type Group } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Building } from "./buildings";
import { TGDD_BRAND } from "./tgddBrand";
import {
  registerStaticWorldObject,
  unregisterStaticWorldObject,
} from "./spatial/VisibilityRegistry";

const paints = new Map<string, MeshBasicMaterial>();
function bakedLight(color: string) {
  const cached = paints.get(color);
  if (cached) return cached;
  const material = new MeshBasicMaterial({ vertexColors: true, color });
  paints.set(color, material);
  return material;
}
export function ShopWindow({
  building,
  night,
}: {
  building: Building;
  night: boolean;
}) {
  const { scene } = useLoader(GLTFLoader, building.storefrontPreviewAsset);
  const rootRef = useRef<Group>(null);
  useLayoutEffect(() => {
    const id = `shop-window:${building.id}`;
    if (rootRef.current) {
      registerStaticWorldObject(id, rootRef.current, "shop-window", {
        shadowCaster: false,
        detailMaxDistance: building.previewVisibilityDistance,
      });
    }
    return () => unregisterStaticWorldObject(id);
  }, [building.id, building.previewVisibilityDistance, scene]);

  // The electronics display uses multiple material batches and a textured sign.
  if (building.id === TGDD_BRAND.buildingId) {
    return (
      <group
        ref={rootRef}
        position={[building.x, 0, building.z]}
        rotation-y={building.side > 0 ? Math.PI : 0}
      >
        <primitive object={scene} dispose={null} />
      </group>
    );
  }
  const display = scene.children[0] as Mesh;
  return (
    <group
      ref={rootRef}
      position={[building.x, 0, building.z]}
      rotation-y={building.side > 0 ? Math.PI : 0}
    >
      <mesh
        geometry={display.geometry}
        material={bakedLight(
          building.previewLightingProfile[night ? "night" : "day"],
        )}
        dispose={null}
      />
    </group>
  );
}
