const params = new URLSearchParams(
  typeof window === "undefined" ? "" : window.location.search,
);

const spatialSize = Number(params.get("parkSpatial"));
export const parkSpatialCellSize =
  spatialSize === 16 || spatialSize === 32 || spatialSize === 64
    ? spatialSize
    : 0;
export const parkAnimationSchedule = params.get("parkAnimation") === "1";
export const parkLod = params.get("parkLod") === "1";
export const parkLakeBatch = params.get("parkLakeBatch") !== "0";
