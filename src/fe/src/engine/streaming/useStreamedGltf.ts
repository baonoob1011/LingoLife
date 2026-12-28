import { useEffect, useState, useSyncExternalStore } from "react";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { assetPriorityQueue } from "./AssetPriorityQueue";
import { frameBudgetScheduler } from "./FrameBudgetScheduler";

/** Acquire the shared parsed asset for the lifetime of this renderer. */
export function useStreamedGltf(
  url: string,
  owner: string,
  priority: number,
  enabled = true,
): GLTF | undefined {
  const asset = useSyncExternalStore(
    assetPriorityQueue.subscribe,
    () => assetPriorityQueue.getAsset(url) as GLTF | undefined,
    () => undefined,
  );

  useEffect(() => {
    if (!enabled) return;
    assetPriorityQueue.requestForChunk(owner, url, "glb", priority);
    assetPriorityQueue.pump();
    return () => assetPriorityQueue.releaseForChunk(owner, url);
    // Priority changes are handled without releasing the asset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, owner, url]);

  useEffect(() => {
    if (enabled)
      assetPriorityQueue.requestForChunk(owner, url, "glb", priority);
  }, [enabled, owner, priority, url]);

  return enabled ? asset : undefined;
}

/** Spread expensive scene preparation and mounting across frame-budgeted tasks. */
export function useProgressiveMount(
  id: string,
  available: boolean,
  priority: number,
  prepare?: () => void,
  identity: unknown = id,
): boolean {
  const [mountedIdentity, setMountedIdentity] = useState<unknown>(null);
  useEffect(() => {
    if (!available || mountedIdentity === identity) return;
    const taskId = `mount:stream:${id}`;
    frameBudgetScheduler.enqueue(taskId, priority, () => {
      prepare?.();
      setMountedIdentity(() => identity);
    });
    return () => frameBudgetScheduler.cancel(taskId);
  }, [available, id, identity, mountedIdentity, priority, prepare]);
  return available && mountedIdentity === identity;
}
