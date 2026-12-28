import { spawn } from "../world";
import { getWorldBounds, type WorldBounds } from "./MapCoordinateService";
import cityOverviewUrl from "./cityOverview.jpg?url";
import cityOverviewMeta from "./cityOverviewMeta.json";

export interface CapturedMapTexture {
  dataUrl: string;

  size: number;

  bounds: WorldBounds;

  capturedAt: number;
}

/** Live player pose updated per-frame without triggering React re-renders. */
export const playerPose = {
  x: spawn[0],
  z: spawn[2],
  yaw: 0,
};

const worldBounds = getWorldBounds();
const bakedBounds = cityOverviewMeta.bounds;
const bakedMatches =
  Math.abs(bakedBounds.minX - worldBounds.minX) <= 0.01 &&
  Math.abs(bakedBounds.maxX - worldBounds.maxX) <= 0.01 &&
  Math.abs(bakedBounds.minZ - worldBounds.minZ) <= 0.01 &&
  Math.abs(bakedBounds.maxZ - worldBounds.maxZ) <= 0.01;

let cachedCapture: CapturedMapTexture | null = bakedMatches
  ? {
      dataUrl: cityOverviewUrl,
      size: cityOverviewMeta.size,
      bounds: worldBounds,
      capturedAt: Date.now(),
    }
  : null;
const captureListeners = new Set<(texture: CapturedMapTexture) => void>();
const recaptureListeners = new Set<() => void>();

export function getCapturedMap(): CapturedMapTexture | null {
  return cachedCapture;
}

export function setCapturedMap(texture: CapturedMapTexture) {
  const prevUrl = cachedCapture?.dataUrl;
  cachedCapture = texture;
  for (const fn of captureListeners) fn(texture);
  if (prevUrl && prevUrl !== texture.dataUrl && prevUrl.startsWith("blob:")) {
    // Defer revocation one tick so React <img> tags finish swapping to the new URL
    window.setTimeout(() => URL.revokeObjectURL(prevUrl), 500);
  }
}

export function subscribeCapturedMap(
  listener: (texture: CapturedMapTexture) => void,
) {
  captureListeners.add(listener);
  if (cachedCapture) listener(cachedCapture);
  return () => {
    captureListeners.delete(listener);
  };
}

export function requestMapRecapture() {
  for (const fn of recaptureListeners) fn();
}

export function subscribeRecaptureRequest(listener: () => void) {
  recaptureListeners.add(listener);
  return () => {
    recaptureListeners.delete(listener);
  };
}

export function getCaptureBounds(): WorldBounds {
  return cachedCapture?.bounds ?? getWorldBounds();
}
