import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { CheckCircle2, Clock } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import type { AdminSectionId } from "../../config/navigation";
import type { OverviewDistrictGroup } from "./CityBlueprintCard";

const districtChartConfig = {
  buildings: {
    label: "Buildings",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

export function OverviewAnalyticsColumn({
  districts,
  totalUsers,
  rolesCount,
  totalBuildings,
  totalAvatars,
  onSelectSection,
}: {
  districts: OverviewDistrictGroup[];
  totalUsers: number;
  rolesCount: number;
  totalBuildings: number;
  totalAvatars: number;
  onSelectSection: (section: AdminSectionId) => void;
}) {
  const chartData = useMemo(
    () =>
      districts.map((d) => ({
        district: d.meta.label.replace(" Quarter", "").replace(" District", ""),
        buildings: d.buildings.length,
        entrances: d.entrances,
        color: d.meta.color,
        code: d.meta.code,
      })),
    [districts],
  );

  const integrationRows: {
    name: string;
    live: boolean;
    detail: string;
    section: AdminSectionId;
  }[] = [
    {
      name: "Accounts, Roles & Cognito Groups",
      live: true,
      detail: `${totalUsers} users, ${rolesCount} groups`,
      section: "users",
    },
    {
      name: "Maple City Buildings & Entrances",
      live: true,
      detail: `${totalBuildings} buildings`,
      section: "buildings",
    },
    {
      name: "3D Avatar Registry",
      live: true,
      detail: `${totalAvatars} models`,
      section: "assets",
    },
    {
      name: "NPC & Learning Admin APIs",
      live: false,
      detail: "Planned",
      section: "npcs",
    },
    {
      name: "Multiplayer & Audit Telemetry",
      live: false,
      detail: "Planned",
      section: "system",
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <Card className="border-border bg-card shadow-xs ring-0">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-sm font-semibold">
            District building distribution
          </CardTitle>
          <CardDescription className="text-xs">
            Mapped venues across Maple City zones
          </CardDescription>
        </CardHeader>
        <CardContent>
          {chartData.length === 0 ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <ChartContainer
              config={districtChartConfig}
              className="h-44 w-full"
            >
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 6, left: -24, bottom: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="var(--border)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="district"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                />
                <ChartTooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  content={<ChartTooltipContent hideLabel />}
                />
                <Bar dataKey="buildings" radius={[4, 4, 0, 0]} maxBarSize={38}>
                  {chartData.map((entry) => (
                    <Cell key={entry.code} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      <Card className="border-border bg-card shadow-xs ring-0">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-sm font-semibold">
            Backend integration status
          </CardTitle>
          <CardDescription className="text-xs">
            Live API modules vs planned admin domains
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5 text-xs">
          {integrationRows.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => onSelectSection(item.section)}
              className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left transition-colors duration-150 hover:bg-muted/60"
            >
              <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                {item.live ? (
                  <CheckCircle2
                    className="size-3.5 shrink-0 text-emerald-500"
                    aria-hidden="true"
                  />
                ) : (
                  <Clock
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">{item.name}</span>
              </span>
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                {item.detail}
              </span>
            </button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
