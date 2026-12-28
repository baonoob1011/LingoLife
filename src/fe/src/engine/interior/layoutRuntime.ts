import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import type {
  InteriorLayout,
  InteriorInstance,
} from "../../contracts/interior";
import {
  interiorModels,
  isStoreFixture,
  localInteriorModel,
} from "./assetRegistry";

export interface InteriorPlacement {
  instance: InteriorInstance;

  renderer: string;

  matrix: Matrix4;

  assetUrl?: string;

  collider?: { halfX: number; halfZ: number };
}

export function interiorPlacements(
  layout: InteriorLayout,
): InteriorPlacement[] {
  const definitions = new Map(layout.definitions.map((d) => [d.id, d]));
  const instances = new Map(layout.instances.map((i) => [i.id, i]));
  const matrices = new Map<number, Matrix4>();
  function matrixFor(
    instance: InteriorInstance,
    visiting: Set<number>,
  ): Matrix4 | null {
    if (instance.coordinateSpace === "WORLD" || instance.status !== "ACTIVE")
      return null;
    const cached = matrices.get(instance.id);
    if (cached) return cached;
    if (visiting.has(instance.id)) return null;
    visiting.add(instance.id);
    const matrix = new Matrix4().compose(
      new Vector3(instance.posX, instance.posY, instance.posZ),
      new Quaternion().setFromEuler(
        new Euler(instance.rotX, instance.rotY, instance.rotZ),
      ),
      new Vector3(instance.scaleX, instance.scaleY, instance.scaleZ),
    );
    if (instance.parentId !== null) {
      const parent = instances.get(instance.parentId);
      const parentMatrix = parent && matrixFor(parent, visiting);
      if (!parentMatrix) return null;
      matrix.premultiply(parentMatrix);
    }
    matrices.set(instance.id, matrix);
    return matrix;
  }
  return layout.instances.flatMap((instance) => {
    const definition = definitions.get(instance.definitionId);
    const assetUrl =
      !definition?.defaultProperties?.renderer ||
      definition.defaultProperties.renderer === "asset"
        ? localInteriorModel(
            definition?.assetUri,
            definition?.assetType,
            definition?.assetStatus,
          )
        : undefined;
    const renderer =
      definition?.defaultProperties?.renderer ??
      (assetUrl ? "asset" : undefined);
    const matrix = matrixFor(instance, new Set());
    if (!renderer || !matrix) return [];
    return [
      {
        instance,
        renderer,
        matrix,
        assetUrl,
        collider: definition?.defaultProperties?.collider,
      },
    ];
  });
}

type Collider = {
  inverse: Matrix4;
  halfX: number;
  halfZ: number;
  marginX: number;
  marginZ: number;
};
const collisionLayouts = new Map<string, Collider[]>();
const collisionPoint = new Vector3();

export function setInteriorColliders(
  roomAsset: string,
  layout: InteriorLayout | null,
): void {
  if (!layout || (!layout.zones.length && !layout.instances.length)) {
    collisionLayouts.delete(roomAsset);
    return;
  }
  collisionLayouts.set(
    roomAsset,
    interiorPlacements(layout).flatMap(
      ({ matrix, collider, renderer, assetUrl }) => {
        const supported =
          Boolean(assetUrl || interiorModels[renderer]) ||
          (roomAsset.endsWith("/cafe.glb") && renderer === "cafe-counter") ||
          (roomAsset.endsWith("/market.glb") && isStoreFixture(renderer));
        if (!collider || !supported) return [];
        const inverse = matrix.clone().invert();
        const e = inverse.elements;
        return [
          {
            inverse,
            ...collider,
            marginX: Math.hypot(e[0], e[8]),
            marginZ: Math.hypot(e[2], e[10]),
          },
        ];
      },
    ),
  );
}

export function hasInteriorColliders(roomAsset: string): boolean {
  return collisionLayouts.has(roomAsset);
}

export function interiorBlocked(
  roomAsset: string,
  x: number,
  z: number,
  radius: number,
): boolean {
  for (const collider of collisionLayouts.get(roomAsset) ?? []) {
    const point = collisionPoint.set(x, 0, z).applyMatrix4(collider.inverse);
    if (
      Math.abs(point.x) < collider.halfX + radius * collider.marginX &&
      Math.abs(point.z) < collider.halfZ + radius * collider.marginZ
    )
      return true;
  }
  return false;
}
