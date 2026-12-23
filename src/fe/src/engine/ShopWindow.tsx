import { useLoader } from "@react-three/fiber";
import { Mesh, MeshBasicMaterial } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Building } from "./buildings";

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
