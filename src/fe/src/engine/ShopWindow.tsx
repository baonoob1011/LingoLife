import { useLoader } from "@react-three/fiber";
import { Mesh, MeshBasicMaterial } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Building } from "./buildings";
import { TGDD_BRAND } from "./tgddBrand";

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
  // The electronics display uses multiple material batches and a textured sign.
  if (building.id === TGDD_BRAND.buildingId) {
    return (
      <primitive
        object={scene}
        dispose={null}
        position={[building.x, 0, building.z]}
        rotation-y={building.side > 0 ? Math.PI : 0}
      />
    );
  }
  const display = scene.children[0] as Mesh;
  return (
    <mesh
      geometry={display.geometry}
      material={bakedLight(
        building.previewLightingProfile[night ? "night" : "day"],
      )}
      dispose={null}
      position={[building.x, 0, building.z]}
      rotation-y={building.side > 0 ? Math.PI : 0}
    />
  );
}
