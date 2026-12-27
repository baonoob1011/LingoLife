import { Box3, Group, Matrix4, Mesh } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DEFAULT_SPATIAL_CELL_SIZE } from "../src/engine/spatial/WorldSpatialIndex.ts";

/** Builds a disposable GLB pilot from the existing Venetian bridge geometry. */
export async function bakeStaticBridge(scene) {
  const lake = scene.getObjectByName("EuropeanSwanLake");
  const bridge = lake?.getObjectByName("VenetianMarbleBridge");
  if (!lake || !bridge) throw new Error("Lake bridge is not mounted");
  lake.updateWorldMatrix(true, true);
  const lakeInverse = lake.matrixWorld.clone().invert();
  const instanceMatrix = new Matrix4();
  const worldMatrix = new Matrix4();
  const localMatrix = new Matrix4();
  const worldBox = new Box3();
  const cells = new Map();
  let sourceMeshes = 0;
  let expandedInstances = 0;

  bridge.traverse((object) => {
    if (!object.isMesh || !object.visible || object.isSkinnedMesh) return;
    if (object.userData.dynamic || object.morphTargetInfluences) return;
    if (!object.geometry?.attributes?.position) return;
    sourceMeshes++;
    const count = object.isInstancedMesh ? object.count : 1;
    if (object.isInstancedMesh) expandedInstances += count;
    if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
    for (let i = 0; i < count; i++) {
      worldMatrix.copy(object.matrixWorld);
      if (object.isInstancedMesh) {
        object.getMatrixAt(i, instanceMatrix);
        worldMatrix.multiply(instanceMatrix);
      }
      worldBox.copy(object.geometry.boundingBox).applyMatrix4(worldMatrix);
      const cellX = Math.floor(
        (worldBox.min.x + worldBox.max.x) / 2 / DEFAULT_SPATIAL_CELL_SIZE,
      );
      const cellZ = Math.floor(
        (worldBox.min.z + worldBox.max.z) / 2 / DEFAULT_SPATIAL_CELL_SIZE,
      );
      const cellKey = `${cellX}:${cellZ}`;
      let cell = cells.get(cellKey);
      if (!cell) {
        cell = {
          group: new Group(),
          buckets: new Map(),
          worldBounds: new Box3(),
        };
        cell.group.name = `LakeBridgeCell_${cellX}_${cellZ}`;
        cell.worldBounds.makeEmpty();
        cells.set(cellKey, cell);
      }
      cell.worldBounds.union(worldBox);
      localMatrix.multiplyMatrices(lakeInverse, worldMatrix);
      const geometry = object.geometry.clone().applyMatrix4(localMatrix);
      const material = object.material;
      const mergeable =
        !Array.isArray(material) &&
        !material.transparent &&
        object.renderOrder === 0;
      const attributes = Object.entries(geometry.attributes)
        .map(([name, attr]) => `${name}:${attr.itemSize}:${attr.normalized}`)
        .sort()
        .join(",");
      const key = mergeable
        ? `${material.uuid}|${attributes}|${Boolean(geometry.index)}|${object.castShadow}|${object.receiveShadow}`
        : `${object.uuid}:${i}`;
      let bucket = cell.buckets.get(key);
      if (!bucket) {
        bucket = {
          geometries: [],
          material,
          castShadow: object.castShadow,
          receiveShadow: object.receiveShadow,
          renderOrder: object.renderOrder,
        };
        cell.buckets.set(key, bucket);
      }
      bucket.geometries.push(geometry);
    }
  });

  const exporter = new GLTFExporter();
  const chunks = [];
  for (const [cellKey, cell] of cells) {
    let bakedMeshes = 0;
    for (const bucket of cell.buckets.values()) {
      const merged =
        bucket.geometries.length > 1
          ? mergeGeometries(bucket.geometries, false)
          : null;
      const geometries = merged ? [merged] : bucket.geometries;
      if (merged) bucket.geometries.forEach((geometry) => geometry.dispose());
      for (const geometry of geometries) {
        const mesh = new Mesh(geometry, bucket.material);
        mesh.castShadow = bucket.castShadow;
        mesh.receiveShadow = bucket.receiveShadow;
        mesh.renderOrder = bucket.renderOrder;
        mesh.userData.source = "VenetianMarbleBridge";
        mesh.userData.cell = cellKey;
        cell.group.add(mesh);
        bakedMeshes++;
      }
    }
    const countAttributes = (root) => {
      const result = { meshes: 0, triangles: 0, normalMeshes: 0, uvMeshes: 0 };
      root.traverse((object) => {
        if (!object.isMesh) return;
        result.meshes++;
        result.triangles += object.geometry.index
          ? object.geometry.index.count / 3
          : (object.geometry.attributes.position?.count ?? 0) / 3;
        if (object.geometry.attributes.normal) result.normalMeshes++;
        if (object.geometry.attributes.uv) result.uvMeshes++;
      });
      return result;
    };
    const source = countAttributes(cell.group);
    try {
      const buffer = await exporter.parseAsync(cell.group, {
        binary: true,
        onlyVisible: true,
        includeCustomExtensions: true,
      });
      const loaded = await new Promise((resolve, reject) => {
        new GLTFLoader().parse(buffer, "", resolve, reject);
      });
      const roundtrip = countAttributes(loaded.scene);
      for (const key of Object.keys(source)) {
        if (source[key] !== roundtrip[key]) {
          throw new Error(
            `GLB ${cellKey} changed ${key}: ${source[key]} to ${roundtrip[key]}`,
          );
        }
      }
      loaded.scene.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry.dispose();
        for (const material of Array.isArray(object.material)
          ? object.material
          : [object.material]) {
          for (const value of Object.values(material)) {
            if (value?.isTexture) value.dispose();
          }
          material.dispose();
        }
      });
      const blob = new Blob([buffer], { type: "model/gltf-binary" });
      chunks.push({
        cell: cellKey,
        file: `lake-bridge-cell-${cellKey.replace(":", "-")}.glb`,
        byteLength: blob.size,
        bakedMeshes,
        source,
        roundtrip,
        bounds: {
          min: cell.worldBounds.min.toArray(),
          max: cell.worldBounds.max.toArray(),
        },
        url: URL.createObjectURL(blob),
      });
    } finally {
      cell.group.traverse((object) => object.geometry?.dispose());
    }
  }
  return {
    cellSize: DEFAULT_SPATIAL_CELL_SIZE,
    sourceMeshes,
    expandedInstances,
    chunks,
    placement: "Load each chunk as a child of EuropeanSwanLake at local origin",
  };
}

export async function previewBakedBridge(scene, baseUrl, files) {
  const lake = scene.getObjectByName("EuropeanSwanLake");
  const bridge = lake?.getObjectByName("VenetianMarbleBridge");
  if (!lake || !bridge) throw new Error("Lake bridge is not mounted");
  const loadedScenes = [];
  const loader = new GLTFLoader();
  for (const file of files) {
    const response = await fetch(`${baseUrl}/${file}`);
    if (!response.ok) throw new Error(`Pilot GLB request failed: ${file}`);
    const bytes = await response.arrayBuffer();
    const gltf = await new Promise((resolve, reject) => {
      loader.parse(bytes, "", resolve, reject);
    });
    lake.add(gltf.scene);
    loadedScenes.push(gltf.scene);
  }
  bridge.visible = false;
  return () => {
    bridge.visible = true;
    for (const root of loadedScenes) {
      lake.remove(root);
      root.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry.dispose();
        for (const material of Array.isArray(object.material)
          ? object.material
          : [object.material]) {
          for (const value of Object.values(material)) {
            if (value?.isTexture) value.dispose();
          }
          material.dispose();
        }
      });
    }
  };
}
