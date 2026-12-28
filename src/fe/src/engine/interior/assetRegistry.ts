// Register reusable local GLB assets here. Scene placement is supplied by the API.
export const interiorModels: Readonly<Record<string, string>> = {
  "cafe-table": "/assets/cafe-real/models/wooden_table_02.glb",
  "cafe-round-table": "/assets/cafe-real/models/coffee_table_round_01.glb",
  "cafe-chair": "/assets/cafe-real/models/GreenChair_01.glb",
  "cafe-lounge-chair": "/assets/cafe-real/models/mid_century_lounge_chair.glb",
  "cafe-armchair": "/assets/cafe-real/models/ArmChair_01.glb",
};

export function localInteriorModel(
  uri: unknown,
  type: unknown,
  status: unknown,
): string | undefined {
  return status === "ACTIVE" &&
    (type === "GLB" || type === "GLTF") &&
    typeof uri === "string" &&
    /^\/assets\/[A-Za-z0-9_./-]+\.(glb|gltf)$/i.test(uri) &&
    !uri.includes("..")
    ? uri
    : undefined;
}

// Scene-space pivots of the existing procedural cafe models.
export const cafeFeaturePivots: Record<string, [number, number, number]> = {
  "CAFE-COUNTER": [0, 0, -8],
  "CAFE-ESPRESSO": [-1.44, 1.045, -7.98],
  "CAFE-GRINDER": [-0.56, 1.045, -8.16],
  "CAFE-COUNTER-DECOR": [0, 0, -8],
  "CAFE-PASTRY": [0.68, 1.045, -7.95],
  "CAFE-POS": [1.72, 1.045, -7.98],
};

export const cafeFeatureRenderers: Record<string, string> = {
  "CAFE-COUNTER": "cafe-counter",
  "CAFE-ESPRESSO": "cafe-espresso",
  "CAFE-GRINDER": "cafe-grinder",
  "CAFE-COUNTER-DECOR": "cafe-counter-decor",
  "CAFE-PASTRY": "cafe-pastry",
  "CAFE-POS": "cafe-pos",
};

export function isStoreFixture(renderer: string): boolean {
  return (
    renderer === "gs25-shelf" ||
    renderer === "gs25-cooler" ||
    renderer === "gs25-checkout" ||
    renderer === "gs25-self-checkout"
  );
}
