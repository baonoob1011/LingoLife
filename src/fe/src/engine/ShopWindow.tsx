import { useEffect, useLayoutEffect, useRef } from "react";
import { Mesh, MeshBasicMaterial, type Group } from "three";
import type { Building } from "./buildings";
import { TGDD_BRAND } from "./tgddBrand";
import { getStreamingConfig } from "./streaming/StreamingConfig";
import {
  useProgressiveMount,
  useStreamedGltf,
} from "./streaming/useStreamedGltf";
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
  playerX,
  playerZ,
  quality,
}: {
  building: Building;
  night: boolean;
  playerX: number;
  playerZ: number;
  quality: number;
}) {
  const distance = Math.hypot(playerX - building.x, playerZ - building.z);
  const wasNearby = useRef(false);
  const nearby =
    distance <=
    building.previewVisibilityDistance +
      (wasNearby.current ? getStreamingConfig(quality).hysteresis : 0);
  useEffect(() => {
    wasNearby.current = nearby;
  }, [nearby]);
  const gltf = useStreamedGltf(
    building.storefrontPreviewAsset,
    `shop-window:${building.id}`,
    9_000 - distance,
    nearby,
  );
  const mounted = useProgressiveMount(
    `shop-window:${building.id}`,
    !!gltf,
    9_000 - distance,
    undefined,
    gltf?.scene,
  );
  // The exterior remains visible as the placeholder and owns the entrance interaction.
  if (!gltf || !mounted) return null;
  return (
    <LoadedShopWindow building={building} night={night} scene={gltf.scene} />
  );
}

function LoadedShopWindow({
  building,
  night,
  scene,
}: {
  building: Building;
  night: boolean;
  scene: Group;
}) {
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
