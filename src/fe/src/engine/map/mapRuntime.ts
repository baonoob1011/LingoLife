import { spawn } from "../world";
import { getWorldBounds, type WorldBounds } from "./MapCoordinateService";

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

let cachedCapture: CapturedMapTexture | null = null;
const captureListeners = new Set<(texture: CapturedMapTexture) => void>();
const recaptureListeners = new Set<() => void>();

export function getCapturedMap(): CapturedMapTexture | null {
  return cachedCapture;
}

export function setCapturedMap(texture: CapturedMapTexture) {
  cachedCapture = texture;
  for (const fn of captureListeners) fn(texture);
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
