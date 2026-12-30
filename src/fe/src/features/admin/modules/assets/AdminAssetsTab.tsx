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
    name: "Đạo cụ GLB / GLTF",
    desc: "Ngoại thất tòa nhà, nội thất cửa hàng và ngân sách đa giác/texture",
  },
  {
    name: "Texture & Vật liệu",
    desc: "Bản đồ PBR albedo/normal/roughness và kiểm tra độ phân giải",
  },
  {
    name: "Âm thanh & Giọng đọc TTS",
    desc: "Âm thanh hội thoại NPC, nhạc nền cửa hàng và gói phát âm",
  },
  {
    name: "Hoạt ảnh Rig",
    desc: "Cử chỉ nhân vật, vòng lặp chờ NPC và khung xem trước 3D tải chậm",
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
            Mô hình Avatar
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
        header: "Mô tả",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.description || "—"}
          </span>
        ),
      },
      {
        accessorKey: "modelUrl",
        header: "Đường dẫn GLB / Mô hình",
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
            {row.original.modelUrl}
          </code>
        ),
      },
      {
        id: "format",
        header: "Định dạng",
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
              Danh mục tài sản Avatar 3D
            </CardTitle>
            <Badge variant="secondary" className="text-[10px]">
              API trực tiếp
            </Badge>
          </div>
          <CardDescription className="text-xs">
            Tài sản nhân vật trực tiếp tải từ <code>GET /api/avatars</code>.
            Trang này không tải Three.js để giữ hiệu năng quản trị mượt mà.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            data={avatars}
            columns={columns}
            getRowId={(row) => String(row.id)}
            searchPlaceholder="Tìm mã avatar, tên hoặc đường dẫn GLB..."
            searchFilter={searchFilter}
            loading={loading}
            error={error}
            onRetry={onRetry}
            emptyTitle="Chưa có tài sản avatar nào"
            emptyDescription="Dữ liệu avatar được khởi tạo tự động qua AvatarBootstrapRunner."
            columnLabels={{
              id: "ID",
              description: "Mô tả",
              modelUrl: "Đường dẫn mô hình",
              format: "Định dạng",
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
              Hệ thống quản lý tài sản mở rộng (dự kiến)
            </CardTitle>
          </div>
          <CardDescription className="text-xs">
            Các nhóm tài sản bổ sung sẽ được kích hoạt khi endpoint tải lên lưu
            trữ và metadata hoàn thiện trên backend.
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
                    Dự kiến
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
