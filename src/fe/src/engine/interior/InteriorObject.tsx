import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { InstancedMesh, Mesh, type Matrix4 } from "three";
import type { InteriorLayout } from "../../contracts/interior";
import { interiorModels } from "./assetRegistry";
import { interiorPlacements, type InteriorPlacement } from "./layoutRuntime";
import { ProgressiveMountGroup } from "../streaming/ProgressiveMountGroup";

export function InteriorModels({ layout }: { layout: InteriorLayout }) {
  const placements = useMemo(() => interiorPlacements(layout), [layout]);
  return <InteriorBatches owner="layout" placements={placements} />;
}

export function InteriorBatches({
  owner,
  placements,
}: {
  owner: string;
  placements: InteriorPlacement[];
}) {
  const batches = useMemo(() => {
    const groups = new Map<
      string,
      { matrices: Matrix4[]; castShadow: boolean }
    >();
    for (const placement of placements) {
      const url = placement.assetUrl ?? interiorModels[placement.renderer];
      if (!url) continue;
      const group = groups.get(url) ?? {
        matrices: [],
        castShadow:
          Boolean(placement.assetUrl) ||
          ["cafe-table", "cafe-round-table", "cafe-lounge-chair"].includes(
            placement.renderer,
          ),
      };
      group.matrices.push(placement.matrix);
      groups.set(url, group);
    }
    return [...groups.entries()];
  }, [placements]);
  return batches.map(([url, { matrices, castShadow }], index) => (
    <ProgressiveMountGroup
      key={url}
      id={`interior-batch:${owner}:${url}`}
      enabled
      priority={8_000 - index}
    >
      <Suspense fallback={null}>
        <ModelBatch url={url} matrices={matrices} castShadow={castShadow} />
      </Suspense>
    </ProgressiveMountGroup>
  ));
}

function ModelBatch({
  url,
  matrices,
  castShadow,
}: {
  url: string;
  matrices: Matrix4[];
  castShadow: boolean;
}) {
  const model = useLoader(GLTFLoader, url);
  const parts = useMemo(() => {
    model.scene.updateMatrixWorld(true);
    const meshes: Mesh[] = [];
    model.scene.traverse((object) => {
      if (object instanceof Mesh) meshes.push(object);
    });
    return meshes;
  }, [model]);
  return parts.map((part) => (
    <ModelPart
      key={part.uuid}
      part={part}
      matrices={matrices}
      castShadow={castShadow}
    />
  ));
}

function ModelPart({
  part,
  matrices,
  castShadow,
}: {
  part: Mesh;
  matrices: Matrix4[];
  castShadow: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((matrix, index) => {
      mesh.setMatrixAt(index, matrix.clone().multiply(part.matrixWorld));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    return () => {
      mesh.dispose();
    };
  }, [part, matrices]);
  return (
    <instancedMesh
      ref={ref}
      args={[part.geometry, part.material, matrices.length]}
      castShadow={castShadow}
      receiveShadow
      dispose={null}
    />
  );
}
