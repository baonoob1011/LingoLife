export interface DistrictMeta {
  code: string;

  label: string;

  color: string;

  tint: string;

  order: number;
}

const DISTRICT_CATALOG: Record<string, Omit<DistrictMeta, "code">> = {
  "maple-city:0:0": {
    label: "Maple Street",
    color: "#8B5CF6",
    tint: "rgba(139, 92, 246, 0.16)",
    order: 0,
  },
  "maple-city:0:-1": {
    label: "Food Quarter",
    color: "#F59E0B",
    tint: "rgba(245, 158, 11, 0.16)",
    order: 1,
  },
  "maple-city:1:-1": {
    label: "Market District",
    color: "#0EA5E9",
    tint: "rgba(14, 165, 233, 0.16)",
    order: 2,
  },
  "maple-city:1:0": {
    label: "Garden Quarter",
    color: "#10B981",
    tint: "rgba(16, 185, 129, 0.16)",
    order: 3,
  },
};

const FALLBACK_COLORS = [
  { color: "#8B5CF6", tint: "rgba(139, 92, 246, 0.16)" },
  { color: "#0EA5E9", tint: "rgba(14, 165, 233, 0.16)" },
  { color: "#10B981", tint: "rgba(16, 185, 129, 0.16)" },
  { color: "#F59E0B", tint: "rgba(245, 158, 11, 0.16)" },
];

export function resolveDistrictMeta(zoneCode: string, index = 0): DistrictMeta {
  const normalized = zoneCode.trim().toLowerCase();
  const known = DISTRICT_CATALOG[normalized];
  if (known) {
    return { code: zoneCode, ...known };
  }
  const palette = FALLBACK_COLORS[index % FALLBACK_COLORS.length];
  const label = zoneCode
    .replace(/^maple-city:/i, "Sector ")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
  return {
    code: zoneCode,
    label,
    color: palette.color,
    tint: palette.tint,
    order: 10 + index,
  };
}

export function formatBuildingTypeLabel(typeCode: string): string {
  return typeCode
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}
