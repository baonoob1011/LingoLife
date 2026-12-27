const MODEL_ASSETS: Record<string, string> = {
  resident: "/assets/3d/resident.glb",
};

const warnedKeys = new Set<string>();

export function resolveNpcModel(modelKey: string): string {
  const asset = MODEL_ASSETS[modelKey];
  if (asset) return asset;
  if (!warnedKeys.has(modelKey)) {
    warnedKeys.add(modelKey);
    console.warn(`Unknown NPC model key "${modelKey}"; using resident model.`);
  }
  return MODEL_ASSETS.resident;
}
