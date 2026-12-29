import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Texture } from "three";

export type AssetKind = "glb" | "texture" | "hdri";

export type StreamedAsset = GLTF | Texture;
