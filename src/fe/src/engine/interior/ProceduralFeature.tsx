import { useMemo, type ReactNode } from "react";
import { Matrix4 } from "three";
import type { InteriorLayout } from "../../contracts/interior";
import { interiorPlacements } from "./layoutRuntime";
import { cafeFeaturePivots, cafeFeatureRenderers } from "./assetRegistry";

export function ProceduralFeature({
  layout,
  code,
  children,
}: {
  layout: InteriorLayout | null;
  code: string;
  children: ReactNode;
}) {
  const managed = Boolean(
    layout && (layout.zones.length || layout.instances.length),
  );
  const transforms = useMemo(() => {
    if (!layout || !managed) return [];
    const pivot = cafeFeaturePivots[code];
    if (!pivot) return [];
    return interiorPlacements(layout)
      .filter((p) => p.renderer === cafeFeatureRenderers[code])
      .map((p) => ({
        id: p.instance.id,
        matrix: p.matrix
          .clone()
          .multiply(
            new Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2]),
          ),
      }));
  }, [layout, managed, code]);
  if (!managed) return <>{children}</>;
  return transforms.map(({ id, matrix }) => (
    <group key={id} matrix={matrix} matrixAutoUpdate={false}>
      {children}
    </group>
  ));
}
