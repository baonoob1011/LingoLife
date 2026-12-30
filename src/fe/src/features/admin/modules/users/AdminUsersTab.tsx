import { memo, useCallback, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown, Check, Plus, ShieldBan, UserCheck } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DataTable, type AdminTableFeatures } from "../../components/DataTable";
import type { AdminRoleDto, AdminUserDto, UserStatus } from "../../types";
import { formatDateTime, getInitials } from "../../utils/formatters";

export interface AdminUsersTabProps {
  users: AdminUserDto[];

  roles: AdminRoleDto[];

  currentUserId: number | null;

  loading: boolean;

  error: string;

  busyUserId: number | null;

  bulkBusy: boolean;

  onRetry: () => void;

  onToggleStatus: (user: AdminUserDto) => Promise<void>;

  onBulkUpdateStatus: (
    selectedUsers: AdminUserDto[],
    nextStatus: UserStatus,
  ) => Promise<void>;

  onToggleRole: (user: AdminUserDto, roleCode: string) => Promise<void>;
}

function statusBadgeVariant(
  status: UserStatus,
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "SUSPENDED") return "destructive";
  if (status === "ACTIVE") return "secondary";
  return "outline";
}

function statusLabel(status: UserStatus): string {
  if (status === "ACTIVE") return "Hoạt động";
  if (status === "SUSPENDED") return "Tạm khóa";
  return "Không hoạt động";
}

function AdminUsersTabComponent({
  users,
  roles,
  currentUserId,
  loading,
  error,
  busyUserId,
  bulkBusy,
  onRetry,
  onToggleStatus,
  onBulkUpdateStatus,
  onToggleRole,
}: AdminUsersTabProps) {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");

  const activeRoles = useMemo(() => roles.filter((r) => r.active), [roles]);

  const preFilteredUsers = useMemo(
    () =>
      users.filter((u) => {
        if (statusFilter !== "ALL" && u.status !== statusFilter) return false;
        if (roleFilter !== "ALL" && !u.roles.includes(roleFilter)) return false;
        return true;
      }),
    [users, statusFilter, roleFilter],
  );

  const searchFilter = useCallback(
    (u: AdminUserDto, query: string) =>
      u.email.toLowerCase().includes(query) ||
      (u.displayName ?? "").toLowerCase().includes(query) ||
      u.roles.some((r) => r.toLowerCase().includes(query)),
    [],
  );

  const columns = useMemo<
    ColumnDef<AdminTableFeatures, AdminUserDto, unknown>[]
  >(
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
        accessorKey: "email",
        enableHiding: false,
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="xs"
            className="-ml-2"
            onClick={() => column.toggleSorting()}
          >
            Tài khoản
            <ArrowUpDown data-icon="inline-end" />
          </Button>
        ),
        cell: ({ row }) => {
          const user = row.original;
          const isSelf = currentUserId === user.id;
          return (
            <div className="flex items-center gap-2.5">
              <Avatar className="size-7">
                <AvatarFallback className="bg-primary/12 text-[11px] font-semibold text-primary">
                  {getInitials(user.displayName, user.email)}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-semibold text-foreground">
                    {user.displayName ?? "Chưa đặt tên"}
                  </span>
                  {isSelf && (
                    <Badge variant="outline" className="h-4 px-1 text-[10px]">
                      Bạn
                    </Badge>
                  )}
                </div>
                <span className="truncate text-[11px] text-muted-foreground">
                  {user.email}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        id: "roles",
        header: "Vai trò & nhóm Cognito",
        enableSorting: false,
        cell: ({ row }) => {
          const user = row.original;
          const isBusy = busyUserId === user.id || bulkBusy;
          return (
            <div className="flex flex-wrap gap-1">
              {activeRoles.map((role) => {
                const assigned = user.roles.includes(role.code);
                return (
                  <Button
                    key={role.code}
                    type="button"
                    size="xs"
                    variant={assigned ? "default" : "outline"}
                    disabled={isBusy}
                    title={
                      assigned
                        ? `Gỡ vai trò ${role.code} và nhóm Cognito`
                        : `Gán vai trò ${role.code} và nhóm Cognito`
                    }
                    onClick={() => void onToggleRole(user, role.code)}
                  >
                    {assigned ? (
                      <Check data-icon="inline-start" />
                    ) : (
                      <Plus data-icon="inline-start" />
                    )}
                    {role.code}
                  </Button>
                );
              })}
            </div>
          );
        },
      },
      {
        accessorKey: "status",
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="xs"
            className="-ml-2"
            onClick={() => column.toggleSorting()}
          >
            Trạng thái
            <ArrowUpDown data-icon="inline-end" />
          </Button>
        ),
        cell: ({ row }) => (
          <Badge variant={statusBadgeVariant(row.original.status)}>
            {statusLabel(row.original.status)}
          </Badge>
        ),
      },
      {
        accessorKey: "lastLoginAt",
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="xs"
            className="-ml-2"
            onClick={() => column.toggleSorting()}
          >
            Đăng nhập gần nhất
            <ArrowUpDown data-icon="inline-end" />
          </Button>
        ),
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatDateTime(row.original.lastLoginAt)}
          </span>
        ),
      },
      {
        id: "access",
        header: "Quyền truy cập",
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => {
          const user = row.original;
          const isSelf = currentUserId === user.id;
          const isBusy = busyUserId === user.id || bulkBusy;
          const isActive = user.status === "ACTIVE";

          return (
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="inline-flex items-center gap-2">
                  <Switch
                    checked={isActive}
                    disabled={isBusy || isSelf}
                    aria-label={`Bật/tắt quyền truy cập cho ${user.email}`}
                    onCheckedChange={() => void onToggleStatus(user)}
                  />
                  <span className="text-xs text-muted-foreground">
                    {isActive ? "Hoạt động" : "Tạm khóa"}
                  </span>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                {isSelf
                  ? "Không thể tự khóa tài khoản quản trị đang đăng nhập"
                  : isActive
                    ? "Tạm khóa quyền truy cập tài khoản"
                    : "Khôi phục quyền truy cập tài khoản"}
              </TooltipContent>
            </Tooltip>
          );
        },
      },
    ],
    [
      activeRoles,
      bulkBusy,
      busyUserId,
      currentUserId,
      onToggleRole,
      onToggleStatus,
    ],
  );

  return (
    <div className="admin-page-enter flex flex-col gap-5">
      <Card className="border-border bg-card shadow-xs ring-0">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-sm font-semibold">
            Danh sách tài khoản
          </CardTitle>
          <CardDescription className="text-xs">
            Tìm kiếm, lọc, bật/tắt trạng thái hoặc quản lý phân nhóm Cognito cho
            tất cả tài khoản LifeLingo đã đăng ký.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            data={preFilteredUsers}
            columns={columns}
            getRowId={(row) => String(row.id)}
            searchPlaceholder="Tìm theo email, tên hoặc vai trò..."
            searchFilter={searchFilter}
            enableRowSelection
            loading={loading}
            error={error}
            onRetry={onRetry}
            emptyTitle="Không tìm thấy tài khoản nào"
            emptyDescription="Thử thay đổi bộ lọc trạng thái hoặc vai trò để xem các tài khoản khác."
            columnLabels={{
              id: "ID",
              roles: "Vai trò & nhóm Cognito",
              status: "Trạng thái",
              lastLoginAt: "Đăng nhập gần nhất",
            }}
            filterSlot={
              <>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger
                    className="h-8 w-36 text-xs"
                    aria-label="Lọc theo trạng thái"
                  >
                    <SelectValue placeholder="Tất cả trạng thái" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
                      <SelectItem value="ACTIVE">Hoạt động</SelectItem>
                      <SelectItem value="SUSPENDED">Tạm khóa</SelectItem>
                      <SelectItem value="INACTIVE">Không hoạt động</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>

                <Select value={roleFilter} onValueChange={setRoleFilter}>
                  <SelectTrigger
                    className="h-8 w-36 text-xs"
                    aria-label="Lọc theo vai trò"
                  >
                    <SelectValue placeholder="Tất cả vai trò" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="ALL">Tất cả vai trò</SelectItem>
                      {roles.map((r) => (
                        <SelectItem key={r.code} value={r.code}>
                          {r.code}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </>
            }
            renderBulkActions={(selectedRows, clearSelection) => {
              const manageable = selectedRows.filter(
                (u) => u.id !== currentUserId,
              );
              return (
                <>
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={bulkBusy || manageable.length === 0}
                    onClick={async () => {
                      await onBulkUpdateStatus(manageable, "ACTIVE");
                      clearSelection();
                    }}
                  >
                    <UserCheck data-icon="inline-start" />
                    Kích hoạt ({manageable.length})
                  </Button>
                  <Button
                    variant="destructive"
                    size="xs"
                    disabled={bulkBusy || manageable.length === 0}
                    onClick={async () => {
                      await onBulkUpdateStatus(manageable, "SUSPENDED");
                      clearSelection();
                    }}
                  >
                    <ShieldBan data-icon="inline-start" />
                    Tạm khóa ({manageable.length})
                  </Button>
                </>
              );
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export const AdminUsersTab = memo(AdminUsersTabComponent);
export default AdminUsersTab;
