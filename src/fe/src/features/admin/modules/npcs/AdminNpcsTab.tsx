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
import type { AdminNpcDto, AdminNpcKnowledgeDto } from "../../types";

interface AdminNpcsTabProps {
  npcs: AdminNpcDto[];

  knowledge: AdminNpcKnowledgeDto[];

  loading: boolean;

  error: string;

  knowledgeLoading: boolean;

  knowledgeError: string;

  onRetry: () => void;
}

type NpcSubView = "npcs" | "knowledge";

export default function AdminNpcsTab({
  npcs,
  knowledge,
  loading,
  error,
  knowledgeLoading,
  knowledgeError,
  onRetry,
}: AdminNpcsTabProps) {
  const [subView, setSubView] = useState<NpcSubView>("knowledge");
  const [selectedNpcId, setSelectedNpcId] = useState<number | null>(null);
  const [selectedKnowledgeId, setSelectedKnowledgeId] = useState<number | null>(
    null,
  );

  const selectedNpc = npcs.find((npc) => npc.id === selectedNpcId);
  const selectedKnowledge = knowledge.find(
    (entry) => entry.id === selectedKnowledgeId,
  );

  const linkedKnowledge = useMemo(() => {
    if (!selectedNpc) return [];
    return knowledge.filter(
      (entry) =>
        (selectedNpc.buildingCode &&
          entry.buildingCode === selectedNpc.buildingCode) ||
        (selectedNpc.roleCode && entry.roleCode === selectedNpc.roleCode) ||
        entry.npcCode === selectedNpc.npcCode,
    );
  }, [knowledge, selectedNpc]);

  const npcColumns = useMemo<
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
            onClick={() => setSelectedNpcId(row.original.id)}
          >
            Inspect
          </Button>
        ),
      },
    ],
    [],
  );

  const knowledgeColumns = useMemo<
    ColumnDef<AdminTableFeatures, AdminNpcKnowledgeDto, unknown>[]
  >(
    () => [
      {
        accessorKey: "topic",
        header: "Topic",
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold">{row.original.topic}</span>
            <span className="line-clamp-1 max-w-[360px] text-[11px] text-muted-foreground">
              {row.original.content}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "buildingCode",
        header: "Store / Building",
        cell: ({ row }) =>
          row.original.buildingName ? (
            <div className="flex flex-col gap-0.5">
              <span className="text-xs">{row.original.buildingName}</span>
              <code className="text-[11px] text-muted-foreground">
                {row.original.buildingCode}
              </code>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">
              {row.original.buildingCode ?? "Global"}
            </span>
          ),
      },
      {
        accessorKey: "roleCode",
        header: "Role",
        cell: ({ row }) =>
          row.original.roleCode ? (
            <Badge variant="secondary">{row.original.roleCode}</Badge>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        accessorKey: "priority",
        header: "Priority",
        cell: ({ row }) => (
          <code className="text-xs">{row.original.priority}</code>
        ),
      },
      {
        accessorKey: "language",
        header: "Lang",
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
        header: "Content",
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            variant="outline"
            size="xs"
            onClick={() => setSelectedKnowledgeId(row.original.id)}
          >
            View
          </Button>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          variant={subView === "knowledge" ? "default" : "outline"}
          size="sm"
          onClick={() => setSubView("knowledge")}
        >
          Business Knowledge
          <Badge variant="secondary" className="ml-2">
            {knowledge.length}
          </Badge>
        </Button>
        <Button
          variant={subView === "npcs" ? "default" : "outline"}
          size="sm"
          onClick={() => setSubView("npcs")}
        >
          NPC Catalog
          <Badge variant="secondary" className="ml-2">
            {npcs.length}
          </Badge>
        </Button>
      </div>

      {subView === "knowledge" ? (
        <Card className="border-border bg-card shadow-xs ring-0">
          <CardHeader className="border-b border-border">
            <CardTitle className="text-sm font-semibold">
              Store & NPC Business Knowledge
            </CardTitle>
            <CardDescription className="text-xs">
              DB-grounded business rules, menu items, opening hours, Wi-Fi and
              role knowledge stored in PostgreSQL (npc_knowledge) used by Cafe
              and store NPCs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              data={knowledge}
              columns={knowledgeColumns}
              getRowId={(entry) => String(entry.id)}
              searchPlaceholder="Search cafe, topic, menu, hours, role, or content..."
              searchFilter={(entry, query) =>
                [
                  entry.topic,
                  entry.content,
                  entry.buildingCode ?? "",
                  entry.buildingName ?? "",
                  entry.roleCode ?? "",
                  entry.npcCode ?? "",
                  entry.language,
                ].some((value) => value.toLowerCase().includes(query))
              }
              loading={knowledgeLoading}
              error={knowledgeError}
              onRetry={onRetry}
              emptyTitle="No business knowledge entries found"
            />
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border bg-card shadow-xs ring-0">
          <CardHeader className="border-b border-border">
            <CardTitle className="text-sm font-semibold">NPC catalog</CardTitle>
            <CardDescription className="text-xs">
              Browse NPCs stored in PostgreSQL and inspect their scene, model,
              and business knowledge bindings.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              data={npcs}
              columns={npcColumns}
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
      )}

      <Sheet
        open={selectedNpcId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedNpcId(null);
        }}
      >
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{selectedNpc?.name ?? "NPC details"}</SheetTitle>
          </SheetHeader>
          {selectedNpc && (
            <div className="space-y-5 p-4 text-sm">
              <dl className="grid gap-3">
                {Object.entries({
                  Code: selectedNpc.npcCode,
                  Type: selectedNpc.npcType,
                  Role: selectedNpc.roleCode,
                  Scene: selectedNpc.sceneCode,
                  Building: selectedNpc.buildingCode ?? "Outdoor",
                  Model: selectedNpc.modelKey,
                  Status: selectedNpc.active ? "Active" : "Inactive",
                }).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="border-t border-border pt-4">
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Linked Business Knowledge ({linkedKnowledge.length})
                </h4>
                {linkedKnowledge.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No business knowledge entries linked to this NPC.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {linkedKnowledge.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-md border border-border bg-muted/40 p-2.5"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">
                            {entry.topic}
                          </span>
                          <Badge variant="outline">P{entry.priority}</Badge>
                        </div>
                        <p className="whitespace-pre-wrap text-xs text-muted-foreground">
                          {entry.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Sheet
        open={selectedKnowledgeId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedKnowledgeId(null);
        }}
      >
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>
              {selectedKnowledge?.topic ?? "Knowledge details"}
            </SheetTitle>
          </SheetHeader>
          {selectedKnowledge && (
            <div className="space-y-4 p-4 text-sm">
              <dl className="grid gap-3">
                {Object.entries({
                  Topic: selectedKnowledge.topic,
                  "Store / Building": selectedKnowledge.buildingName
                    ? `${selectedKnowledge.buildingName} (${selectedKnowledge.buildingCode})`
                    : (selectedKnowledge.buildingCode ?? "Global"),
                  Role: selectedKnowledge.roleCode ?? "All roles",
                  NPC: selectedKnowledge.npcName
                    ? `${selectedKnowledge.npcName} (${selectedKnowledge.npcCode})`
                    : "All matching NPCs",
                  Language: selectedKnowledge.language,
                  Priority: String(selectedKnowledge.priority),
                  Status: selectedKnowledge.active ? "Active" : "Inactive",
                }).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="border-t border-border pt-3">
                <div className="mb-1.5 text-xs font-medium text-muted-foreground">
                  Knowledge Content
                </div>
                <div className="whitespace-pre-wrap rounded-md border border-border bg-muted/40 p-3 text-xs leading-relaxed">
                  {selectedKnowledge.content}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
