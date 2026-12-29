import {
  LoadingManager,
  TextureLoader,
  type Group,
  type Mesh,
  type Texture,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import type { AssetKind, StreamedAsset } from "./AssetTypes";
import { startPerformanceSpan } from "../performanceMarks";

const cleanupByScene = new WeakMap<Group, () => void>();

export function registerStreamedSceneCleanup(
  scene: Group,
  cleanup: () => void,
): void {
  cleanupByScene.set(scene, cleanup);
}

/** The signal cancels the primary transfer. Parsing and glTF dependencies may finish later. */
export async function loadStreamedAsset(
  kind: AssetKind,
  url: string,
  signal: AbortSignal,
): Promise<StreamedAsset> {
  const assetName =
    new URL(url, window.location.href).pathname.split("/").pop() ?? "asset";
  const endTransferSpan = startPerformanceSpan(`asset-transfer:${assetName}`);
  let response: Response;
  let bytes: ArrayBuffer;
  try {
    response = await fetch(url, { signal });
    if (!response.ok)
      throw new Error(`Asset request failed (${response.status}): ${url}`);
    bytes = await response.arrayBuffer();
  } finally {
    endTransferSpan();
  }
  signal.throwIfAborted();
  const manager = new LoadingManager();
  const abortDependencies = () => manager.abort();
  signal.addEventListener("abort", abortDependencies, { once: true });
  try {
    if (kind === "glb") {
      const base = new URL(
        ".",
        new URL(response.url || url, window.location.href),
      );
      const endParseSpan = startPerformanceSpan(
        `asset-gltf-parse:${assetName}`,
      );
      try {
        return await new GLTFLoader(manager).parseAsync(bytes, base.href);
      } finally {
        endParseSpan();
      }
    }
    const objectUrl = URL.createObjectURL(new Blob([bytes]));
    const endDecodeSpan = startPerformanceSpan(
      `asset-texture-decode:${assetName}`,
    );
    try {
      return await (
        kind === "texture"
          ? new TextureLoader(manager)
          : new RGBELoader(manager)
      ).loadAsync(objectUrl);
    } finally {
      endDecodeSpan();
      URL.revokeObjectURL(objectUrl);
    }
  } finally {
    signal.removeEventListener("abort", abortDependencies);
  }
}

/** Dispose only assets owned exclusively by the streaming cache. */
export function disposeStreamedAsset(asset: StreamedAsset): void {
  if ("isTexture" in asset) {
    asset.dispose();
    return;
  }
  const geometries = new Set<{ dispose(): void }>();
  const materials = new Set<{ dispose(): void }>();
  const textures = new Set<Texture>();
  for (const scene of asset.scenes) {
    cleanupByScene.get(scene)?.();
    cleanupByScene.delete(scene);
    scene.traverse((object) => {
      if (!("geometry" in object) || !("material" in object)) return;
      const mesh = object as Mesh;
      geometries.add(mesh.geometry);
      for (const material of Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]) {
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value && typeof value === "object" && "isTexture" in value)
            textures.add(value as Texture);
        }
      }
    });
  }
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}
