import { memo, useMemo } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { BuildingDto } from "@/features/world";
import {
  resolveDistrictMeta,
  type DistrictMeta,
} from "../../config/districtMeta";
import type { AdminSectionId } from "../../config/navigation";
import type {
  AdminDashboardDto,
  AdminPermissionDto,
  AdminRoleDto,
  AdminUserDto,
} from "../../types";
import {
  CityBlueprintCard,
  type OverviewDistrictGroup,
} from "./CityBlueprintCard";
import { OverviewAccessRow } from "./OverviewAccessRow";
import { OverviewAnalyticsColumn } from "./OverviewAnalyticsColumn";

export interface AdminOverviewProps {
  adminName: string;

  summary: AdminDashboardDto | null;

  users: AdminUserDto[];

  roles: AdminRoleDto[];

  permissions: AdminPermissionDto[];

  buildings: BuildingDto[];

  loading: boolean;

  lastSyncedAt: Date | null;

  onSelectSection: (section: AdminSectionId) => void;

  onInspectBuilding: (buildingCode: string) => void;
}

function AdminOverviewComponent({
  adminName,
  summary,
  users,
  roles,
  permissions,
  buildings,
  loading,
  lastSyncedAt,
  onSelectSection,
  onInspectBuilding,
}: AdminOverviewProps) {
  const totalUsers = summary?.totalUsers ?? users.length;
  const activeUsers = summary?.activeUsers ?? 0;
  const suspendedUsers = summary?.suspendedUsers ?? 0;
  const adminUsers = summary?.adminUsers ?? 0;
  const totalBuildings = summary?.totalBuildings ?? buildings.length;
  const totalAvatars = summary?.totalAvatars ?? 0;
  const isInitialLoading = loading && !summary;
  const activeRate =
    totalUsers > 0 ? Math.round((activeUsers / totalUsers) * 100) : 100;

  const districts = useMemo<OverviewDistrictGroup[]>(() => {
    const bucket = new Map<string, BuildingDto[]>();
    for (const building of buildings) {
      const list = bucket.get(building.zoneCode) ?? [];
      list.push(building);
      bucket.set(building.zoneCode, list);
    }
    return Array.from(bucket.entries())
      .map(([code, list], idx) => ({
        meta: resolveDistrictMeta(code, idx),
        buildings: [...list].sort((a, b) =>
          a.displayName.localeCompare(b.displayName),
        ),
        entrances: list.reduce((sum, item) => sum + item.entrances.length, 0),
      }))
      .sort((a, b) => a.meta.order - b.meta.order);
  }, [buildings]);

  const districtByCode = useMemo(() => {
    const map = new Map<string, DistrictMeta>();
    for (const d of districts) map.set(d.meta.code, d.meta);
    return map;
  }, [districts]);

  const totalEntrances = useMemo(
    () => buildings.reduce((sum, b) => sum + b.entrances.length, 0),
    [buildings],
  );

  const kpiCells = [
    {
      label: "Total accounts",
      value: totalUsers,
      note: "Registered learners",
      section: "users" as AdminSectionId,
      accent: "text-foreground",
    },
    {
      label: "Active accounts",
      value: activeUsers,
      note: `${activeRate}% standing`,
      section: "users" as AdminSectionId,
      accent: "text-emerald-500",
    },
    {
      label: "Suspended",
      value: suspendedUsers,
      note: suspendedUsers === 0 ? "None restricted" : "Needs review",
      section: "users" as AdminSectionId,
      accent: suspendedUsers > 0 ? "text-destructive" : "text-foreground",
    },
    {
      label: "Active admins",
      value: adminUsers,
      note: `${roles.length} roles, ${permissions.length} perms`,
      section: "roles" as AdminSectionId,
      accent: "text-primary",
    },
    {
      label: "World buildings",
      value: totalBuildings,
      note: `${districts.length} zones, ${totalEntrances} doors`,
      section: "buildings" as AdminSectionId,
      accent: "text-sky-500",
    },
    {
      label: "3D avatars",
      value: totalAvatars,
      note: "Active asset roster",
      section: "assets" as AdminSectionId,
      accent: "text-foreground",
    },
  ];

  return (
    <div className="admin-page-enter flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Maple City operations
          </h2>
          <p className="text-xs text-muted-foreground">
            Signed in as {adminName}. Live platform counters from PostgreSQL,
            AWS Cognito Groups, and the Maple City world catalog.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs text-muted-foreground">
          <span
            className="size-1.5 rounded-full bg-emerald-500"
            aria-hidden="true"
          />
          <span className="font-mono tabular-nums">
            {lastSyncedAt
              ? `Synced ${lastSyncedAt.toLocaleTimeString()}`
              : "Syncing live data"}
          </span>
        </div>
      </div>

      <section
        className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-3 xl:grid-cols-6"
        aria-label="Platform key metrics"
      >
        {kpiCells.map((metric) => (
          <button
            key={metric.label}
            type="button"
            onClick={() => onSelectSection(metric.section)}
            className="flex flex-col gap-1 border-r border-b border-border bg-transparent px-4 py-3.5 text-left transition-colors duration-150 last:border-r-0 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset xl:border-b-0"
          >
            <span className="text-xs font-medium text-muted-foreground">
              {metric.label}
            </span>
            {isInitialLoading ? (
              <Skeleton className="my-0.5 h-7 w-12" />
            ) : (
              <strong
                className={`font-mono text-2xl font-semibold tracking-tight tabular-nums ${metric.accent}`}
              >
                {metric.value}
              </strong>
            )}
            <span className="text-[11px] text-muted-foreground">
              {metric.note}
            </span>
          </button>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,1fr)]">
        <CityBlueprintCard
          buildings={buildings}
          districts={districts}
          districtByCode={districtByCode}
          totalBuildings={totalBuildings}
          loading={loading}
          onSelectSection={onSelectSection}
          onInspectBuilding={onInspectBuilding}
        />
        <OverviewAnalyticsColumn
          districts={districts}
          totalUsers={totalUsers}
          rolesCount={roles.length}
          totalBuildings={totalBuildings}
          totalAvatars={totalAvatars}
          onSelectSection={onSelectSection}
        />
      </section>

      <OverviewAccessRow
        roles={roles}
        permissions={permissions}
        users={users}
        loading={loading}
        onSelectSection={onSelectSection}
      />
    </div>
  );
}

export const AdminOverview = memo(AdminOverviewComponent);
export default AdminOverview;
