const params = new URLSearchParams(
  typeof window === "undefined" ? "" : window.location.search,
);

const rawSpatial = params.get("parkSpatial");
const parsedSpatial = rawSpatial === null ? 32 : Number(rawSpatial);

export const parkSpatialCellSize =
  parsedSpatial === 16 || parsedSpatial === 32 || parsedSpatial === 64
    ? parsedSpatial
    : 0;

export const parkAnimationSchedule = params.get("parkAnimation") !== "0";

export const parkLod = params.get("parkLod") !== "0";

export const parkLakeBatch = params.get("parkLakeBatch") !== "0";
