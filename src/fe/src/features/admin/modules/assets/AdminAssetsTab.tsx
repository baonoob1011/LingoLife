import { memo, useCallback, useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown, Box, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AvatarDto } from "@/features/auth";
import { DataTable, type AdminTableFeatures } from "../../components/DataTable";

export interface AdminAssetsTabProps {
  avatars: AvatarDto[];

  loading: boolean;

  error: string;

  onRetry: () => void;
}

const PLANNED_ASSET_DOMAINS = [
  {
    name: "GLB / GLTF Props",
    desc: "Building exteriors, shop interiors, and polygon/texture budgets",
  },
  {
    name: "Textures & Materials",
    desc: "PBR albedo/normal/roughness maps and resolution validation",
  },
  {
    name: "Audio & TTS Clips",
    desc: "NPC dialogue audio, ambient shop tracks, and pronunciation packs",
  },
  {
    name: "Rig Animations",
    desc: "Character gestures, NPC idle loops, and lazy 3D preview drawer",
  },
] as const;

function AdminAssetsTabComponent({
  avatars,
  loading,
  error,
  onRetry,
}: AdminAssetsTabProps) {
  const searchFilter = useCallback(
    (avatar: AvatarDto, query: string) =>
      avatar.name.toLowerCase().includes(query) ||
      avatar.code.toLowerCase().includes(query) ||
      avatar.modelUrl.toLowerCase().includes(query) ||
      (avatar.description ?? "").toLowerCase().includes(query),
    [],
  );

  const columns = useMemo<ColumnDef<AdminTableFeatures, AvatarDto, unknown>[]>(
    () => [
      {
        accessorKey: "id",
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="xs"
            className="-ml-2"
            onClick={() => column.toggleSorting()}
          >
            ID
            <ArrowUpDown data-icon="inline-end" />
          </Button>
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            #{row.original.id}
          </span>
        ),
      },
      {
        accessorKey: "name",
        enableHiding: false,
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="xs"
            className="-ml-2"
            onClick={() => column.toggleSorting()}
          >
            Avatar model
            <ArrowUpDown data-icon="inline-end" />
          </Button>
        ),
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold text-foreground">
              {row.original.name}
            </span>
            <code className="font-mono text-[11px] text-muted-foreground">
              {row.original.code}
            </code>
          </div>
        ),
      },
      {
        accessorKey: "description",
        header: "Description",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.description || "—"}
          </span>
        ),
      },
      {
        accessorKey: "modelUrl",
        header: "GLB / Model path",
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
            {row.original.modelUrl}
          </code>
        ),
      },
      {
        id: "format",
        header: "Type",
        enableSorting: false,
        cell: ({ row }) => {
          const ext = row.original.modelUrl.split(".").pop()?.toUpperCase();
          return (
            <Badge variant="outline" className="font-mono text-[10px]">
              {ext || "ASSET"}
            </Badge>
          );
        },
      },
    ],
    [],
  );

  return (
    <div className="admin-page-enter flex flex-col gap-5">
      <Card className="border-border bg-card shadow-xs ring-0">
        <CardHeader className="border-b border-border">
          <div className="flex items-center gap-2">
            <Box className="size-4 text-primary" aria-hidden="true" />
            <CardTitle className="text-sm font-semibold">
              3D Avatar asset registry
            </CardTitle>
            <Badge variant="secondary" className="text-[10px]">
              Live API
            </Badge>
          </div>
          <CardDescription className="text-xs">
            Live character assets loaded from <code>GET /api/avatars</code>. No
            Three.js runtime is loaded on this page to keep admin performance
            fast.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            data={avatars}
            columns={columns}
            getRowId={(row) => String(row.id)}
            searchPlaceholder="Search avatar code, name, or GLB path..."
            searchFilter={searchFilter}
            loading={loading}
            error={error}
            onRetry={onRetry}
            emptyTitle="No avatar assets registered"
            emptyDescription="Avatar records are seeded via AvatarBootstrapRunner."
            columnLabels={{
              id: "ID",
              description: "Description",
              modelUrl: "Model path",
              format: "Type",
            }}
          />
        </CardContent>
      </Card>

      <Card className="border-border bg-card shadow-xs ring-0">
        <CardHeader className="border-b border-border">
          <div className="flex items-center gap-2">
            <Clock
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <CardTitle className="text-sm font-semibold">
              Expanded asset pipeline (planned)
            </CardTitle>
          </div>
          <CardDescription className="text-xs">
            Additional asset categories scheduled once storage upload &amp;
            metadata endpoints are implemented on the backend.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PLANNED_ASSET_DOMAINS.map((item) => (
              <div
                key={item.name}
                className="flex flex-col gap-1 rounded-md border border-dashed border-border bg-muted/25 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {item.name}
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    Planned
                  </Badge>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export const AdminAssetsTab = memo(AdminAssetsTabComponent);
export default AdminAssetsTab;
