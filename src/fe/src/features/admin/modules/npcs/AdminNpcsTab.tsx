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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
      { accessorKey: "npcType", header: "Loại" },
      { accessorKey: "roleCode", header: "Vai trò" },
      { accessorKey: "sceneCode", header: "Cảnh" },
      {
        accessorKey: "buildingCode",
        header: "Tòa nhà",
        cell: ({ row }) => row.original.buildingCode ?? "Ngoài trời",
      },
      {
        accessorKey: "active",
        header: "Trạng thái",
        cell: ({ row }) => (
          <Badge variant="outline">
            {row.original.active ? "Hoạt động" : "Ngưng hoạt động"}
          </Badge>
        ),
      },
      {
        id: "inspect",
        header: "Chi tiết",
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            variant="outline"
            size="xs"
            onClick={() => setSelectedNpcId(row.original.id)}
          >
            Xem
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
        header: "Chủ đề",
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
        header: "Cửa hàng / Tòa nhà",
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
              {row.original.buildingCode ?? "Toàn hệ thống"}
            </span>
          ),
      },
      {
        accessorKey: "roleCode",
        header: "Vai trò",
        cell: ({ row }) =>
          row.original.roleCode ? (
            <Badge variant="secondary">{row.original.roleCode}</Badge>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        accessorKey: "priority",
        header: "Độ ưu tiên",
        cell: ({ row }) => (
          <code className="text-xs">{row.original.priority}</code>
        ),
      },
      {
        accessorKey: "language",
        header: "Ngôn ngữ",
      },
      {
        accessorKey: "active",
        header: "Trạng thái",
        cell: ({ row }) => (
          <Badge variant="outline">
            {row.original.active ? "Hoạt động" : "Ngưng hoạt động"}
          </Badge>
        ),
      },
      {
        id: "inspect",
        header: "Nội dung",
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            variant="outline"
            size="xs"
            onClick={() => setSelectedKnowledgeId(row.original.id)}
          >
            Xem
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
          Kiến thức nghiệp vụ
          <Badge variant="secondary" className="ml-2">
            {knowledge.length}
          </Badge>
        </Button>
        <Button
          variant={subView === "npcs" ? "default" : "outline"}
          size="sm"
          onClick={() => setSubView("npcs")}
        >
          Danh mục NPC
          <Badge variant="secondary" className="ml-2">
            {npcs.length}
          </Badge>
        </Button>
      </div>

      {subView === "knowledge" ? (
        <Card className="border-border bg-card shadow-xs ring-0">
          <CardHeader className="border-b border-border">
            <CardTitle className="text-sm font-semibold">
              Kiến thức nghiệp vụ Cửa hàng &amp; NPC
            </CardTitle>
            <CardDescription className="text-xs">
              Quy tắc nghiệp vụ, thực đơn, giờ mở cửa, Wi-Fi và kiến thức theo
              vai trò lưu trong PostgreSQL (npc_knowledge) dành cho NPC quán cà
              phê và các cửa hàng.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              data={knowledge}
              columns={knowledgeColumns}
              getRowId={(entry) => String(entry.id)}
              searchPlaceholder="Tìm quán cà phê, chủ đề, thực đơn, giờ mở cửa, vai trò..."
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
              emptyTitle="Chưa có dữ liệu kiến thức nghiệp vụ"
              columnLabels={{
                topic: "Chủ đề",
                buildingCode: "Cửa hàng / Tòa nhà",
                roleCode: "Vai trò",
                priority: "Độ ưu tiên",
                language: "Ngôn ngữ",
                active: "Trạng thái",
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border bg-card shadow-xs ring-0">
          <CardHeader className="border-b border-border">
            <CardTitle className="text-sm font-semibold">
              Danh mục NPC
            </CardTitle>
            <CardDescription className="text-xs">
              Duyệt danh sách NPC lưu trong PostgreSQL và kiểm tra cảnh, mô hình
              và kiến thức nghiệp vụ liên kết.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataTable
              data={npcs}
              columns={npcColumns}
              getRowId={(npc) => String(npc.id)}
              searchPlaceholder="Tìm kiếm NPC, vai trò hoặc cảnh..."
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
              emptyTitle="Không tìm thấy NPC nào"
              columnLabels={{
                npcType: "Loại",
                roleCode: "Vai trò",
                sceneCode: "Cảnh",
                buildingCode: "Tòa nhà",
                active: "Trạng thái",
              }}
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
            <SheetTitle>{selectedNpc?.name ?? "Chi tiết NPC"}</SheetTitle>
          </SheetHeader>
          {selectedNpc && (
            <div className="space-y-5 p-4 text-sm">
              <dl className="grid gap-3">
                {Object.entries({
                  "Mã NPC": selectedNpc.npcCode,
                  Loại: selectedNpc.npcType,
                  "Vai trò": selectedNpc.roleCode,
                  Cảnh: selectedNpc.sceneCode,
                  "Tòa nhà": selectedNpc.buildingCode ?? "Ngoài trời",
                  "Mô hình": selectedNpc.modelKey,
                  "Trạng thái": selectedNpc.active
                    ? "Hoạt động"
                    : "Ngưng hoạt động",
                }).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="border-t border-border pt-4">
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Kiến thức nghiệp vụ liên kết ({linkedKnowledge.length})
                </h4>
                {linkedKnowledge.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Chưa có kiến thức nghiệp vụ nào liên kết với NPC này.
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
      <Dialog
        open={selectedKnowledgeId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedKnowledgeId(null);
        }}
      >
        <DialogContent className="max-h-[80vh] gap-3 overflow-y-auto sm:max-w-md">
          <DialogHeader className="pr-8">
            <DialogTitle className="break-words text-sm">
              {selectedKnowledge?.topic ?? "Chi tiết kiến thức"}
            </DialogTitle>
            <DialogDescription>
              Nội dung kiến thức nghiệp vụ đầy đủ
            </DialogDescription>
          </DialogHeader>
          {selectedKnowledge && (
            <div className="space-y-3 text-xs">
              <dl className="grid grid-cols-2 gap-3">
                <div className="min-w-0">
                  <dt className="text-muted-foreground">Cửa hàng / Tòa nhà</dt>
                  <dd className="mt-0.5 break-words">
                    {selectedKnowledge.buildingName
                      ? `${selectedKnowledge.buildingName} (${selectedKnowledge.buildingCode})`
                      : (selectedKnowledge.buildingCode ?? "Toàn hệ thống")}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-muted-foreground">Vai trò</dt>
                  <dd className="mt-0.5 break-words">
                    {selectedKnowledge.roleCode ?? "Tất cả vai trò"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Ngôn ngữ</dt>
                  <dd className="mt-0.5">{selectedKnowledge.language}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">
                    Ưu tiên · Trạng thái
                  </dt>
                  <dd className="mt-0.5">
                    {selectedKnowledge.priority} ·{" "}
                    {selectedKnowledge.active ? "Hoạt động" : "Ngưng hoạt động"}
                  </dd>
                </div>
              </dl>
              <div className="max-h-[42vh] overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-border bg-muted/30 p-3 leading-relaxed">
                {selectedKnowledge.content}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
