export interface StreamingQualityConfig {
  quality: number;

  label: string;

  preloadDistance: number;

  warmupDistance: number;

  renderDistance: number;

  hysteresis: number;

  unloadDistance: number;

  predictionSeconds: number;

  maxConcurrentLoads: number;

  frameBudgetMs: number;

  maxCachedChunks: number;

  maxMountStepsPerFrame: number;
}

export const STREAMING_QUALITY_CONFIGS: readonly StreamingQualityConfig[] = [
  {
    quality: 0,
    label: "Low",
    preloadDistance: 100,
    warmupDistance: 60,
    renderDistance: 50,
    hysteresis: 8,
    unloadDistance: 150,
    predictionSeconds: 2.5,
    maxConcurrentLoads: 2,
    frameBudgetMs: 1.5,
    maxCachedChunks: 8,
    maxMountStepsPerFrame: 1,
  },
  {
    quality: 1,
    label: "Medium",
    preloadDistance: 115,
    warmupDistance: 75,
    renderDistance: 65,
    hysteresis: 10,
    unloadDistance: 165,
    predictionSeconds: 3.0,
    maxConcurrentLoads: 3,
    frameBudgetMs: 2.0,
    maxCachedChunks: 12,
    maxMountStepsPerFrame: 1,
  },
  {
    quality: 2,
    label: "High",
    preloadDistance: 135,
    warmupDistance: 85,
    renderDistance: 95,
    hysteresis: 12,
    unloadDistance: 185,
    predictionSeconds: 3.5,
    maxConcurrentLoads: 3,
    frameBudgetMs: 2.5,
    maxCachedChunks: 16,
    maxMountStepsPerFrame: 1,
  },
  {
    quality: 3,
    label: "Ultra",
    preloadDistance: 150,
    warmupDistance: 95,
    renderDistance: 135,
    hysteresis: 14,
    unloadDistance: 200,
    predictionSeconds: 4.0,
    maxConcurrentLoads: 4,
    frameBudgetMs: 3.0,
    maxCachedChunks: 20,
    maxMountStepsPerFrame: 2,
  },
] as const;

export function getStreamingConfig(quality: number): StreamingQualityConfig {
  const idx = Math.max(
    0,
    Math.min(STREAMING_QUALITY_CONFIGS.length - 1, Math.round(quality)),
  );
  return STREAMING_QUALITY_CONFIGS[idx];
}
