/** Screen size and distance are both required so large nearby crowns retain detail. */
export function selectFoliageLod(
  distanceSq: number,
  projectedDiameterPx: number,
  previous: 0 | 1 | 2,
): 0 | 1 | 2 {
  const distance = Math.sqrt(Math.max(0, distanceSq));
  const margin = previous === 0 ? 4 : previous === 1 ? 2 : 0;
  if (distance <= 24 + margin || projectedDiameterPx >= 120 - margin * 4) {
    return 0;
  }
  if (distance <= 55 + margin || projectedDiameterPx >= 48 - margin * 2) {
    return 1;
  }
  return 2;
}
