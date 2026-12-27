/** Time-based cosmetic update cadence; simulation and interaction remain untouched. */
export function cosmeticUpdateInterval(distanceSq: number): number {
  if (distanceSq <= 20 * 20) return 0;
  if (distanceSq <= 48 * 48) return 1 / 20;
  return 1 / 8;
}

export function shouldUpdateCosmetic(
  elapsedSeconds: number,
  previousSeconds: number,
  distanceSq: number,
): boolean {
  return elapsedSeconds - previousSeconds >= cosmeticUpdateInterval(distanceSq);
}
