import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
  Group,
  Box3,
  InstancedMesh,
  Matrix4,
  Mesh,
  SkinnedMesh,
  type BufferGeometry,
  type Material,
  type Object3D,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cellCoord } from "./WorldSpatialIndex";
import {
  registerStaticWorldObject,
  unregisterStaticWorldObject,
} from "./VisibilityRegistry";

export interface StaticBatchResult {
  sourceMeshCount: number;

  mergedMeshCount: number;

  dispose: () => void;
}

/**
 * Merges static `Mesh` descendants inside `sourceRoot` grouped by
 * `(material.uuid, castShadow, receiveShadow, attributeSignature)` into
 * `targetLayer`, hiding merged source meshes without detaching them from the
 * React Three Fiber tree. Skips `InstancedMesh`, `SkinnedMesh`, `userData.dynamic`
 * subtrees, invisible objects, morph targets, and multi-material meshes.
 */
export function batchStaticMeshesInGroup(
  sourceRoot: Object3D,
  targetLayer: Group,
  spatialCellSize?: number,
): StaticBatchResult {
  sourceRoot.updateWorldMatrix(true, true);
  const invRoot = new Matrix4().copy(sourceRoot.matrixWorld).invert();
  const relMatrix = new Matrix4();
  const worldBounds = new Box3();

  const staticMeshes: Mesh[] = [];
  const collect = (obj: Object3D): void => {
    if (!obj.visible || obj.userData?.dynamic) return;
    if (obj === targetLayer) return;
    if (
      (obj as InstancedMesh).isInstancedMesh ||
      (obj as SkinnedMesh).isSkinnedMesh
    )
      return;
    if (
      (obj as Mesh).isMesh &&
      !Array.isArray((obj as Mesh).material) &&
      !(obj as Mesh).morphTargetInfluences &&
      (obj as Mesh).geometry?.attributes?.position
    ) {
      staticMeshes.push(obj as Mesh);
    }
    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      collect(children[i]);
    }
  };
  collect(sourceRoot);

  interface Bucket {
    material: Material;

    castShadow: boolean;

    receiveShadow: boolean;

    hasIndexed: boolean;

    hasNonIndexed: boolean;

    meshes: Mesh[];
  }

  const buckets = new Map<string, Bucket>();
  for (let i = 0; i < staticMeshes.length; i++) {
    const mesh = staticMeshes[i];
    const mat = mesh.material as Material;
    if (spatialCellSize) {
      if (mat.transparent || mat.opacity < 1) continue;
      worldBounds.setFromObject(mesh);
      if (
        cellCoord(worldBounds.min.x, spatialCellSize) !==
          cellCoord(worldBounds.max.x, spatialCellSize) ||
        cellCoord(worldBounds.min.z, spatialCellSize) !==
          cellCoord(worldBounds.max.z, spatialCellSize)
      ) {
        continue;
      }
    }
    const attrs = Object.keys(mesh.geometry.attributes).sort().join(",");
    const spatialKey = spatialCellSize
      ? `${cellCoord(worldBounds.min.x, spatialCellSize)}:${cellCoord(worldBounds.min.z, spatialCellSize)}`
      : "all";
    const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${attrs}|${spatialKey}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        hasIndexed: false,
        hasNonIndexed: false,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    if (mesh.geometry.index) bucket.hasIndexed = true;
    else bucket.hasNonIndexed = true;
    bucket.meshes.push(mesh);
  }

  const createdGeos: BufferGeometry[] = [];
  const createdMeshes: Mesh[] = [];
  const hiddenMeshes: Mesh[] = [];

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;

    const prepared: BufferGeometry[] = [];
    const mixedIndex = bucket.hasIndexed && bucket.hasNonIndexed;
    for (let i = 0; i < bucket.meshes.length; i++) {
      const m = bucket.meshes[i];
      const cloned = m.geometry.clone();
      relMatrix.multiplyMatrices(invRoot, m.matrixWorld);
      cloned.applyMatrix4(relMatrix);
      if (mixedIndex && cloned.index) {
        const nonIdx = cloned.toNonIndexed();
        cloned.dispose();
        prepared.push(nonIdx);
      } else {
        prepared.push(cloned);
      }
    }

    const merged = mergeGeometries(prepared, false);
    for (let i = 0; i < prepared.length; i++) {
      prepared[i].dispose();
    }
    if (!merged) continue;

    merged.computeBoundingSphere();
    createdGeos.push(merged);

    const batchedMesh = new Mesh(merged, bucket.material);
    batchedMesh.castShadow = bucket.castShadow;
    batchedMesh.receiveShadow = bucket.receiveShadow;
    batchedMesh.matrixAutoUpdate = false;
    batchedMesh.updateMatrix();
    targetLayer.add(batchedMesh);
    createdMeshes.push(batchedMesh);

    for (let i = 0; i < bucket.meshes.length; i++) {
      bucket.meshes[i].visible = false;
      hiddenMeshes.push(bucket.meshes[i]);
    }
  }

  return {
    sourceMeshCount: hiddenMeshes.length,
    mergedMeshCount: createdMeshes.length,
    dispose: () => {
      for (let i = 0; i < createdMeshes.length; i++) {
        targetLayer.remove(createdMeshes[i]);
      }
      for (let i = 0; i < createdGeos.length; i++) {
        createdGeos[i].dispose();
      }
      for (let i = 0; i < hiddenMeshes.length; i++) {
        hiddenMeshes[i].visible = true;
      }
    },
  };
}

/**
 * Wraps static architectural R3F subtrees to merge repeated static meshes
 * sharing identical materials into single draw calls while keeping animated
 * `InstancedMesh` / `userData={{ dynamic: true }}` children untouched.
 */
export function StaticMeshBatcher({
  name,
  batchKey,
  enabled = true,
  spatialCellSize,
  children,
}: {
  name?: string;
  batchKey: string | number | boolean;
  enabled?: boolean;
  spatialCellSize?: number;
  children: ReactNode;
}) {
  const rootRef = useRef<Group>(null);
  const mergedRef = useRef<Group>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const merged = mergedRef.current;
    if (!root || !merged || !enabled) return;
    const handle = batchStaticMeshesInGroup(root, merged, spatialCellSize);
    const ids: string[] = [];
    if (spatialCellSize && name) {
      merged.children.forEach((child, index) => {
        const id = `static-batch:${name}:${index}`;
        registerStaticWorldObject(id, child, "foliage", {
          shadowCaster: false,
        });
        ids.push(id);
      });
    }
    return () => {
      ids.forEach(unregisterStaticWorldObject);
      handle.dispose();
    };
  }, [batchKey, enabled, name, spatialCellSize]);

  return (
    <group ref={rootRef} name={name}>
      {children}
      <group ref={mergedRef} name={name ? `${name}Batched` : "StaticBatched"} />
    </group>
  );
}
