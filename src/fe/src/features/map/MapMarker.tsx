import type { MapLocation, ServiceIconKind } from "./MapRegistry";

export const CATEGORY_COLOR: Record<ServiceIconKind, string> = {
  coffee: "#b45309",
  restaurant: "#ea580c",
  bakery: "#d97706",
  supermarket: "#15803d",
  clothing: "#9333ea",
  shoe: "#7c3aed",
  bookstore: "#1d4ed8",
  jewelry: "#b7791f",
  hospital: "#dc2626",
  pharmacy: "#e11d48",
  bank: "#0f766e",
  police: "#1e3a8a",
  school: "#0369a1",
  hotel: "#b91c1c",
  gym: "#0d9488",
  cinema: "#6d28d9",
  bus: "#ca8a04",
  airport: "#0284c7",
  park: "#16a34a",
  gas: "#475569",
  other: "#334155",
};

/** Crisp 16x16 SVG icon glyphs for every service category. */
export function ServiceGlyph({ kind }: { kind: ServiceIconKind }) {
  switch (kind) {
    case "coffee":
      return (
        <path
          d="M3 5h8v5a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V5zm8 1h1.5a1.5 1.5 0 0 1 0 3H11M2 14h10"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      );
    case "restaurant":
      return (
        <path
          d="M5 2v5m-2-5v3a2 2 0 0 0 4 0V2M5 7v7M11 2v12m0-12c1.5 1 2 3 2 5h-2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      );
    case "bakery":
      return (
        <path
          d="M2.5 10c0-3 2.5-5 5.5-5s5.5 2 5.5 5v2H2.5v-2zm3-4 1 3m3-3-1 3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      );
    case "supermarket":
      return (
        <path
          d="M2 3h2l1.6 7h6.9l1.5-5H5.2M6.5 13a1 1 0 1 0 0 .01M11.5 13a1 1 0 1 0 0 .01"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case "clothing":
      return (
        <path
          d="M5 3 2 5.5 4 8l1.5-1v6h5V7L12 8l2-2.5L11 3a3 3 0 0 1-6 0z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      );
    case "shoe":
      return (
        <path
          d="M3 11h10.5c.5 0 .5-2-.5-2.5L9.5 7 8 4.5 5 6 3 9v2z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      );
    case "bookstore":
      return (
        <path
          d="M3 3.5h4.5A1.5 1.5 0 0 1 9 5v8.5H4.5A1.5 1.5 0 0 1 3 12V3.5zm10 0H8.5M13 3.5V12a1.5 1.5 0 0 1-1.5 1.5H9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      );
    case "jewelry":
      return (
        <path
          d="m3 6 2-3h6l2 3-5 8L3 6zm0 0h10M5 3l3 3 3-3M5.5 6l2.5 8 2.5-8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
      );
    case "hospital":
      return (
        <path
          d="M6.5 3h3v3.5H13v3H9.5V13h-3V9.5H3v-3h3.5V3z"
          fill="currentColor"
        />
      );
    case "pharmacy":
      return (
        <path
          d="M5.5 10.5 10.5 5.5m-4.2-1.7a2.8 2.8 0 0 1 4 4l-2.5 2.5a2.8 2.8 0 0 1-4-4l2.5-2.5z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      );
    case "bank":
      return (
        <path
          d="M2 6 8 2.5 14 6H2zm2 0v5.5M8 6v5.5M12 6v5.5M2 13h12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      );
    case "police":
      return (
        <path
          d="M8 2.5 13 4.5v3.8c0 2.7-2 4.6-5 5.7-3-1.1-5-3-5-5.7V4.5L8 2.5z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      );
    case "school":
      return (
        <path
          d="M1.5 6.5 8 3.5l6.5 3L8 9.5 1.5 6.5zm2.5 1.5v3.2c1.2 1 6.8 1 8 0V8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      );
    case "hotel":
      return (
        <path
          d="M2 12V6m0 4h12v2M4 10V8.2c0-.7.6-1.2 1.5-1.2h6c1.4 0 2.5 1 2.5 2.5V10"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      );
    case "gym":
      return (
        <path
          d="M2.5 6v4m2-5v6m7-6v6m2-5v4M4.5 8h7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      );
    case "cinema":
      return (
        <path
          d="M2.5 4h11v8h-11V4zm2.5 0v8m6-8v8M2.5 8h2.5m6 0h2.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
      );
    case "bus":
      return (
        <path
          d="M3.5 3h9a1 1 0 0 1 1 1v7.5h-11V4a1 1 0 0 1 1-1zm0 5h9M5 11.5v1.5m6-1.5v1.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      );
    case "airport":
      return (
        <path
          d="M8 2v12M3 9l5-2.5L13 9M5.5 13l2.5-1 2.5 1"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case "park":
      return (
        <path
          d="M8 2.5 4.2 8.5h7.6L8 2.5zM8 8.5v5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      );
    case "gas":
      return (
        <path
          d="M3.5 13V4a1 1 0 0 1 1-1h4.5a1 1 0 0 1 1 1v9h-6.5zm6.5-7h1.5l1 2v3.5a1 1 0 0 1-2 0V9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      );
    default:
      return <circle cx="8" cy="8" r="3.2" fill="currentColor" />;
  }
}

export interface PositionedMarker {
  location: MapLocation;

  u: number;

  v: number;
}

export interface MarkerCluster {
  id: string;

  u: number;

  v: number;

  items: PositionedMarker[];
}

/**
 * Simple screen-space clustering so markers never overlap when zoomed out.
 */
export function clusterMarkers(
  markers: PositionedMarker[],
  thresholdUnits: number,
): MarkerCluster[] {
  if (thresholdUnits <= 0) {
    return markers.map((m) => ({
      id: m.location.id,
      u: m.u,
      v: m.v,
      items: [m],
    }));
  }
  const used = new Set<number>();
  const clusters: MarkerCluster[] = [];
  for (let i = 0; i < markers.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    const group = [markers[i]];
    for (let j = i + 1; j < markers.length; j++) {
      if (used.has(j)) continue;
      if (
        Math.hypot(markers[i].u - markers[j].u, markers[i].v - markers[j].v) <
        thresholdUnits
      ) {
        used.add(j);
        group.push(markers[j]);
      }
    }
    const avgU = group.reduce((s, m) => s + m.u, 0) / group.length;
    const avgV = group.reduce((s, m) => s + m.v, 0) / group.length;
    clusters.push({
      id:
        group.length === 1
          ? group[0].location.id
          : "cluster_" + group.map((g) => g.location.id).join("_"),
      u: avgU,
      v: avgV,
      items: group,
    });
  }
  return clusters;
}
