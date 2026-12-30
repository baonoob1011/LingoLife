import { memo, useCallback, useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown, Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { BuildingDto } from "@/features/world";
import { DataTable, type AdminTableFeatures } from "../../components/DataTable";
import {
  formatBuildingTypeLabel,
  resolveDistrictMeta,
  type DistrictMeta,
} from "../../config/districtMeta";
import { BuildingInspectorSheet } from "./BuildingInspectorSheet";

export interface AdminBuildingsTabProps {
  buildings: BuildingDto[];

  loading: boolean;

  error: string;

  initialInspectCode: string | null;

  onClearInitialInspect: () => void;

  onRetry: () => void;
}

function AdminBuildingsTabComponent({
  buildings,
  loading,
  error,
  initialInspectCode,
  onClearInitialInspect,
  onRetry,
}: AdminBuildingsTabProps) {
  const [zoneFilter, setZoneFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [inspectedCode, setInspectedCode] = useState<string | null>(
    initialInspectCode,
  );

  useEffect(() => {
    if (initialInspectCode) {
      setInspectedCode(initialInspectCode);
      onClearInitialInspect();
    }
  }, [initialInspectCode, onClearInitialInspect]);

  const districts = useMemo<DistrictMeta[]>(() => {
    const seen = new Map<string, DistrictMeta>();
    buildings.forEach((b, idx) => {
      if (!seen.has(b.zoneCode)) {
        seen.set(b.zoneCode, resolveDistrictMeta(b.zoneCode, idx));
      }
    });
    return Array.from(seen.values()).sort((a, b) => a.order - b.order);
  }, [buildings]);

  const districtByCode = useMemo(() => {
    const map = new Map<string, DistrictMeta>();
    for (const d of districts) map.set(d.code, d);
    return map;
  }, [districts]);

  const categories = useMemo(
    () =>
      Array.from(new Set(buildings.map((b) => b.buildingTypeCode))).sort(
        (a, b) => a.localeCompare(b),
      ),
    [buildings],
  );

  const preFilteredBuildings = useMemo(
    () =>
      buildings.filter((b) => {
        if (zoneFilter !== "ALL" && b.zoneCode !== zoneFilter) return false;
        if (typeFilter !== "ALL" && b.buildingTypeCode !== typeFilter)
          return false;
        return true;
      }),
    [buildings, zoneFilter, typeFilter],
  );

  const inspectedBuilding = useMemo(
    () =>
      inspectedCode
        ? (buildings.find((b) => b.code === inspectedCode) ?? null)
        : null,
    [buildings, inspectedCode],
  );

  const totalEntrances = useMemo(
    () => buildings.reduce((sum, b) => sum + b.entrances.length, 0),
    [buildings],
  );

  const scenePortals = useMemo(
    () =>
      buildings.reduce(
        (sum, b) =>
          sum + b.entrances.filter((e) => Boolean(e.targetSceneCode)).length,
        0,
      ),
    [buildings],
  );

  const searchFilter = useCallback(
    (b: BuildingDto, query: string) => {
      const districtLabel =
        districtByCode.get(b.zoneCode)?.label.toLowerCase() ?? "";
      return (
        b.displayName.toLowerCase().includes(query) ||
        b.code.toLowerCase().includes(query) ||
        formatBuildingTypeLabel(b.buildingTypeCode)
          .toLowerCase()
          .includes(query) ||
        districtLabel.includes(query)
      );
    },
    [districtByCode],
  );

  const columns = useMemo<
    ColumnDef<AdminTableFeatures, BuildingDto, unknown>[]
  >(
    () => [
      {
        accessorKey: "displayName",
        enableHiding: false,
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="xs"
            className="-ml-2"
            onClick={() => column.toggleSorting()}
          >
            Tòa nhà
            <ArrowUpDown data-icon="inline-end" />
          </Button>
        ),
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold text-foreground">
              {row.original.displayName}
            </span>
            <code className="font-mono text-[11px] text-muted-foreground">
              {row.original.code}
            </code>
          </div>
        ),
      },
      {
        accessorKey: "zoneCode",
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="xs"
            className="-ml-2"
            onClick={() => column.toggleSorting()}
          >
            Khu vực
            <ArrowUpDown data-icon="inline-end" />
          </Button>
        ),
        cell: ({ row }) => {
          const meta = districtByCode.get(row.original.zoneCode);
          return (
            <span className="inline-flex items-center gap-2 text-xs text-foreground">
              <span
                className="size-2 rounded-[2px]"
                style={{ backgroundColor: meta?.color ?? "#8B5CF6" }}
                aria-hidden="true"
              />
              {meta?.label ?? row.original.zoneCode}
            </span>
          );
        },
      },
      {
        accessorKey: "buildingTypeCode",
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="xs"
            className="-ml-2"
            onClick={() => column.toggleSorting()}
          >
            Danh mục
            <ArrowUpDown data-icon="inline-end" />
          </Button>
        ),
        cell: ({ row }) => (
          <Badge variant="outline" className="text-[11px]">
            {formatBuildingTypeLabel(row.original.buildingTypeCode)}
          </Badge>
        ),
      },
      {
        id: "entrances",
        accessorFn: (row) => row.entrances.length,
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="xs"
            className="-ml-2"
            onClick={() => column.toggleSorting()}
          >
            Cửa vào
            <ArrowUpDown data-icon="inline-end" />
          </Button>
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-foreground">
            {row.original.entrances.length}
          </span>
        ),
      },
      {
        accessorKey: "posX",
        header: "Tọa độ (X, Z)",
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {row.original.posX.toFixed(1)}, {row.original.posZ.toFixed(1)}
          </span>
        ),
      },
      {
        id: "inspect",
        header: () => <span className="block text-right">Chi tiết</span>,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="xs"
              onClick={() => setInspectedCode(row.original.code)}
            >
              <Eye data-icon="inline-start" />
              Xem
            </Button>
          </div>
        ),
      },
    ],
    [districtByCode],
  );

  return (
    <div className="admin-page-enter flex flex-col gap-5">
      <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-4">
        {[
          { label: "Thế giới hoạt động", value: "Maple City", mono: false },
          { label: "Khu vực", value: String(districts.length), mono: true },
          {
            label: "Tòa nhà / Cửa vào",
            value: `${buildings.length} / ${totalEntrances}`,
            mono: true,
          },
          {
            label: "Cổng nội thất",
            value: String(scenePortals),
            mono: true,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="flex flex-col gap-0.5 border-r border-b border-border px-4 py-3 last:border-r-0 sm:border-b-0"
          >
            <span className="text-[11px] font-medium text-muted-foreground">
              {stat.label}
            </span>
            <strong
              className={`text-base font-semibold text-foreground ${
                stat.mono ? "font-mono tabular-nums" : ""
              }`}
            >
              {stat.value}
            </strong>
          </div>
        ))}
      </div>

      <Card className="border-border bg-card shadow-xs ring-0">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-sm font-semibold">
            Tòa nhà &amp; cửa vào thế giới
          </CardTitle>
          <CardDescription className="text-xs">
            Dữ liệu không gian trực tiếp từ PostgreSQL. Chọn xem bất kỳ tòa nhà
            nào để kiểm tra kích thước, điểm kích hoạt cửa vào và liên kết cảnh
            nội thất.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <DataTable
            data={preFilteredBuildings}
            columns={columns}
            getRowId={(row) => row.code}
            searchPlaceholder="Tìm tòa nhà, mã hoặc khu vực..."
            searchFilter={searchFilter}
            loading={loading}
            error={error}
            onRetry={onRetry}
            emptyTitle="Không tìm thấy tòa nhà phù hợp"
            emptyDescription="Xóa bộ lọc khu vực hoặc danh mục để xem tất cả tòa nhà."
            columnLabels={{
              zoneCode: "Khu vực",
              buildingTypeCode: "Danh mục",
              entrances: "Cửa vào",
              posX: "Tọa độ",
            }}
            filterSlot={
              <>
                <Select value={zoneFilter} onValueChange={setZoneFilter}>
                  <SelectTrigger
                    className="h-8 w-40 text-xs"
                    aria-label="Lọc theo khu vực"
                  >
                    <SelectValue placeholder="Tất cả khu vực" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="ALL">Tất cả khu vực</SelectItem>
                      {districts.map((d) => (
                        <SelectItem key={d.code} value={d.code}>
                          {d.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>

                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger
                    className="h-8 w-44 text-xs"
                    aria-label="Lọc theo danh mục"
                  >
                    <SelectValue placeholder="Tất cả danh mục" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="ALL">Tất cả danh mục</SelectItem>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {formatBuildingTypeLabel(cat)}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </>
            }
          />
        </CardContent>
      </Card>

      <BuildingInspectorSheet
        building={inspectedBuilding}
        districtMeta={
          inspectedBuilding
            ? districtByCode.get(inspectedBuilding.zoneCode)
            : undefined
        }
        onClose={() => setInspectedCode(null)}
      />
    </div>
  );
}

export const AdminBuildingsTab = memo(AdminBuildingsTabComponent);
export default AdminBuildingsTab;
