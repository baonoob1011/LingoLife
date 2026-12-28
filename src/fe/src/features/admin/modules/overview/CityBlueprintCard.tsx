import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { BuildingDto } from "@/features/world";
import {
  formatBuildingTypeLabel,
  type DistrictMeta,
} from "../../config/districtMeta";
import type { AdminSectionId } from "../../config/navigation";

export interface OverviewDistrictGroup {
  meta: DistrictMeta;

  buildings: BuildingDto[];

  entrances: number;
}

const MAP_VIEW_W = 680;
const MAP_VIEW_H = 360;
const MAP_PAD_X = 56;
const MAP_PAD_Y = 44;

export function CityBlueprintCard({
  buildings,
  districts,
  districtByCode,
  totalBuildings,
  loading,
  onSelectSection,
  onInspectBuilding,
}: {
  buildings: BuildingDto[];
  districts: OverviewDistrictGroup[];
  districtByCode: Map<string, DistrictMeta>;
  totalBuildings: number;
  loading: boolean;
  onSelectSection: (section: AdminSectionId) => void;
  onInspectBuilding: (buildingCode: string) => void;
}) {
  const [selectedZone, setSelectedZone] = useState<string>("ALL");
  const [selectedBuildingCode, setSelectedBuildingCode] = useState<
    string | null
  >(null);

  const mapProjection = useMemo(() => {
    if (buildings.length === 0) {
      return {
        toX: () => MAP_VIEW_W / 2,
        toY: () => MAP_VIEW_H / 2,
        axisX: MAP_VIEW_W / 2,
        axisZ: MAP_VIEW_H / 2,
        corridorsZ: [] as number[],
      };
    }
    const xs = buildings.map((b) => b.posX);
    const zs = buildings.map((b) => b.posZ);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const innerW = MAP_VIEW_W - MAP_PAD_X * 2;
    const innerH = MAP_VIEW_H - MAP_PAD_Y * 2;

    const toX = (x: number) => MAP_PAD_X + ((x - minX) / spanX) * innerW;
    const toY = (z: number) => MAP_PAD_Y + ((z - minZ) / spanZ) * innerH;

    return {
      toX,
      toY,
      axisX: toX(23.8),
      axisZ: toY(-16.6),
      corridorsZ: [toY(-32.35), toY(0)],
    };
  }, [buildings]);

  const activeBuilding = useMemo(() => {
    if (buildings.length === 0) return null;
    if (selectedBuildingCode) {
      const found = buildings.find((b) => b.code === selectedBuildingCode);
      if (found) return found;
    }
    if (selectedZone !== "ALL") {
      return buildings.find((b) => b.zoneCode === selectedZone) ?? buildings[0];
    }
    return (
      buildings.find((b) => b.buildingTypeCode === "HOT_COFFEE") ?? buildings[0]
    );
  }, [buildings, selectedBuildingCode, selectedZone]);

  const visibleCount =
    selectedZone === "ALL"
      ? buildings.length
      : buildings.filter((b) => b.zoneCode === selectedZone).length;

  return (
    <Card className="border-border bg-card shadow-xs ring-0">
      <CardHeader className="border-b border-border">
        <CardTitle className="text-sm font-semibold">
          Maple City spatial directory
        </CardTitle>
        <CardDescription className="text-xs">
          Showing {visibleCount} of {totalBuildings} mapped venues. Hover or
          select any parcel to inspect coordinates.
        </CardDescription>
        <CardAction>
          <Button
            variant="outline"
            size="xs"
            onClick={() => onSelectSection("buildings")}
          >
            Open catalog
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-3.5">
        <div
          className="flex flex-wrap gap-1.5"
          role="tablist"
          aria-label="Filter city districts"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedZone === "ALL"}
            onClick={() => setSelectedZone("ALL")}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
              selectedZone === "ALL"
                ? "border-primary bg-primary/10 text-foreground"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            All districts
            <span className="font-mono text-[11px] tabular-nums opacity-75">
              {buildings.length}
            </span>
          </button>
          {districts.map((d) => (
            <button
              key={d.meta.code}
              type="button"
              role="tab"
              aria-selected={selectedZone === d.meta.code}
              onClick={() => {
                setSelectedZone(d.meta.code);
                if (d.buildings.length > 0) {
                  setSelectedBuildingCode(d.buildings[0].code);
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                selectedZone === d.meta.code
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              <span
                className="size-2 rounded-[2px]"
                style={{ backgroundColor: d.meta.color }}
                aria-hidden="true"
              />
              {d.meta.label}
              <span className="font-mono text-[11px] tabular-nums opacity-75">
                {d.buildings.length}
              </span>
            </button>
          ))}
        </div>

        <div className="overflow-hidden rounded-md border border-border bg-muted/35">
          {buildings.length === 0 ? (
            <div className="p-6">
              {loading ? (
                <Skeleton className="h-60 w-full" />
              ) : (
                <p className="text-xs text-muted-foreground">
                  No building coordinates available.
                </p>
              )}
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${MAP_VIEW_W} ${MAP_VIEW_H}`}
              className="block h-auto w-full"
              role="img"
              aria-label="Top-down architectural map of Maple City buildings"
            >
              <defs>
                <pattern
                  id="llBlueprintGrid"
                  width="34"
                  height="34"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 34 0 L 0 0 0 34"
                    fill="none"
                    className="stroke-border/60"
                    strokeWidth="0.75"
                  />
                </pattern>
              </defs>
              <rect
                x="0"
                y="0"
                width={MAP_VIEW_W}
                height={MAP_VIEW_H}
                fill="url(#llBlueprintGrid)"
              />

              <line
                x1={mapProjection.axisX}
                y1={16}
                x2={mapProjection.axisX}
                y2={MAP_VIEW_H - 16}
                className="stroke-border"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <line
                x1={18}
                y1={mapProjection.axisZ}
                x2={MAP_VIEW_W - 18}
                y2={mapProjection.axisZ}
                className="stroke-border"
                strokeWidth="9"
                strokeLinecap="round"
              />
              {mapProjection.corridorsZ.map((cy, idx) => (
                <line
                  key={idx}
                  x1={24}
                  y1={cy}
                  x2={MAP_VIEW_W - 24}
                  y2={cy}
                  className="stroke-muted-foreground/25"
                  strokeWidth="3"
                  strokeDasharray="5 5"
                />
              ))}

              <text
                x={28}
                y={26}
                className="fill-muted-foreground text-[11px] font-medium"
              >
                Food Quarter
              </text>
              <text
                x={MAP_VIEW_W - 28}
                y={26}
                textAnchor="end"
                className="fill-muted-foreground text-[11px] font-medium"
              >
                Market District
              </text>
              <text
                x={28}
                y={MAP_VIEW_H - 14}
                className="fill-muted-foreground text-[11px] font-medium"
              >
                Maple Street
              </text>
              <text
                x={MAP_VIEW_W - 28}
                y={MAP_VIEW_H - 14}
                textAnchor="end"
                className="fill-muted-foreground text-[11px] font-medium"
              >
                Garden Quarter
              </text>

              {buildings.map((building) => {
                const cx = mapProjection.toX(building.posX);
                const cy = mapProjection.toY(building.posZ);
                const meta = districtByCode.get(building.zoneCode);
                const color = meta?.color ?? "#8B5CF6";
                const inFilter =
                  selectedZone === "ALL" || building.zoneCode === selectedZone;
                const isSelected = activeBuilding?.code === building.code;

                return (
                  <g
                    key={building.code}
                    className={`cursor-pointer outline-none transition-opacity duration-150 ${
                      inFilter ? "opacity-100" : "opacity-20"
                    }`}
                    transform={`translate(${cx}, ${cy})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${building.displayName}, ${meta?.label ?? building.zoneCode}`}
                    onClick={() => setSelectedBuildingCode(building.code)}
                    onMouseEnter={() => setSelectedBuildingCode(building.code)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedBuildingCode(building.code);
                      }
                    }}
                  >
                    {isSelected && (
                      <circle
                        r={15}
                        fill={meta?.tint ?? "rgba(139, 92, 246, 0.16)"}
                        stroke={color}
                        strokeWidth="1.5"
                      />
                    )}
                    <rect
                      x={isSelected ? -9 : -7}
                      y={isSelected ? -6.5 : -5}
                      width={isSelected ? 18 : 14}
                      height={isSelected ? 13 : 10}
                      rx="2.5"
                      fill={isSelected ? color : "var(--card)"}
                      stroke={color}
                      strokeWidth={isSelected ? 2 : 1.5}
                    />
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {activeBuilding && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-muted/40 px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <span
                className="h-7 w-1.5 rounded-full"
                style={{
                  backgroundColor:
                    districtByCode.get(activeBuilding.zoneCode)?.color ??
                    "#8B5CF6",
                }}
                aria-hidden="true"
              />
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-foreground">
                  {activeBuilding.displayName}
                </span>
                <span className="text-xs text-muted-foreground">
                  {districtByCode.get(activeBuilding.zoneCode)?.label ??
                    activeBuilding.zoneCode}{" "}
                  / {formatBuildingTypeLabel(activeBuilding.buildingTypeCode)}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex flex-col text-right">
                <span className="text-[11px] text-muted-foreground">
                  Entrances
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                  {activeBuilding.entrances.length}
                </span>
              </div>
              <div className="flex flex-col text-right">
                <span className="text-[11px] text-muted-foreground">
                  Coordinates
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                  {activeBuilding.posX.toFixed(1)},{" "}
                  {activeBuilding.posZ.toFixed(1)}
                </span>
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => onInspectBuilding(activeBuilding.code)}
              >
                Inspect
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
