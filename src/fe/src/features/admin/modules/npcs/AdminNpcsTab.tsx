import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { DataTable, type AdminTableFeatures } from "../../components/DataTable";
import type { AdminNpcDto } from "../../types";

interface AdminNpcsTabProps {
  npcs: AdminNpcDto[];

  loading: boolean;

  error: string;

  onRetry: () => void;
}

export default function AdminNpcsTab({
  npcs,
  loading,
  error,
  onRetry,
}: AdminNpcsTabProps) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = npcs.find((npc) => npc.id === selectedId);
  const columns = useMemo<
    ColumnDef<AdminTableFeatures, AdminNpcDto, unknown>[]
  >(
    () => [
      {
        accessorKey: "name",
        header: "NPC",
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold">{row.original.name}</span>
            <code className="text-[11px] text-muted-foreground">
              {row.original.npcCode}
            </code>
          </div>
        ),
      },
      { accessorKey: "npcType", header: "Type" },
      { accessorKey: "roleCode", header: "Role" },
      { accessorKey: "sceneCode", header: "Scene" },
      {
        accessorKey: "buildingCode",
        header: "Building",
        cell: ({ row }) => row.original.buildingCode ?? "Outdoor",
      },
      {
        accessorKey: "active",
        header: "Status",
        cell: ({ row }) => (
          <Badge variant="outline">
            {row.original.active ? "Active" : "Inactive"}
          </Badge>
        ),
      },
      {
        id: "inspect",
        header: "Details",
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            variant="outline"
            size="xs"
            onClick={() => setSelectedId(row.original.id)}
          >
            Inspect
          </Button>
        ),
      },
    ],
    [],
  );
  return (
    <>
      <Card className="border-border bg-card shadow-xs ring-0">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-sm font-semibold">NPC catalog</CardTitle>
          <CardDescription className="text-xs">
            Browse NPCs stored in PostgreSQL and inspect their scene and model
            bindings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            data={npcs}
            columns={columns}
            getRowId={(npc) => String(npc.id)}
            searchPlaceholder="Search NPCs, roles, or scenes..."
            searchFilter={(npc, query) =>
              [
                npc.name,
                npc.npcCode,
                npc.npcType,
                npc.roleCode,
                npc.sceneCode,
                npc.buildingCode ?? "",
              ].some((value) => value.toLowerCase().includes(query))
            }
            loading={loading}
            error={error}
            onRetry={onRetry}
            emptyTitle="No NPCs found"
          />
        </CardContent>
      </Card>
      <Sheet
        open={selectedId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{selected?.name ?? "NPC details"}</SheetTitle>
          </SheetHeader>
          {selected && (
            <dl className="grid gap-3 p-4 text-sm">
              {Object.entries({
                Code: selected.npcCode,
                Type: selected.npcType,
                Role: selected.roleCode,
                Scene: selected.sceneCode,
                Building: selected.buildingCode ?? "Outdoor",
                Model: selected.modelKey,
                Status: selected.active ? "Active" : "Inactive",
              }).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
