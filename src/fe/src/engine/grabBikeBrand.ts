import config from "../../public/assets/brands/grab/brand.config.json";

export const GRAB_BIKE_BRAND = config;

export function calculateGrabBikeFare(distanceMeters: number): number {
  const { baseFareVnd, perMeterVnd, minFareVnd, roundStepVnd } =
    GRAB_BIKE_BRAND.pricing;
  const raw = Math.max(minFareVnd, baseFareVnd + distanceMeters * perMeterVnd);
  return Math.round(raw / roundStepVnd) * roundStepVnd;
}

export function formatVnd(amount: number): string {
  return amount.toLocaleString("en-US") + " dong";
}
