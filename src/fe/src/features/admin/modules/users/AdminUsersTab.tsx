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
            Account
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
                    {user.displayName ?? "Unnamed learner"}
                  </span>
                  {isSelf && (
                    <Badge variant="outline" className="h-4 px-1 text-[10px]">
                      You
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
        header: "Roles & Cognito groups",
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
                        ? `Remove ${role.code} role and Cognito group`
                        : `Assign ${role.code} role and Cognito group`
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
            Status
            <ArrowUpDown data-icon="inline-end" />
          </Button>
        ),
        cell: ({ row }) => (
          <Badge variant={statusBadgeVariant(row.original.status)}>
            {row.original.status}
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
            Last sign-in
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
        header: "Access",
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
                    aria-label={`Toggle account access for ${user.email}`}
                    onCheckedChange={() => void onToggleStatus(user)}
                  />
                  <span className="text-xs text-muted-foreground">
                    {isActive ? "Active" : "Suspended"}
                  </span>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                {isSelf
                  ? "You cannot suspend your own active admin account"
                  : isActive
                    ? "Suspend account access"
                    : "Restore account access"}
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
            Account directory
          </CardTitle>
          <CardDescription className="text-xs">
            Search, filter, toggle status, or manage Cognito Group assignments
            across registered LifeLingo accounts.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            data={preFilteredUsers}
            columns={columns}
            getRowId={(row) => String(row.id)}
            searchPlaceholder="Search email, name, or role..."
            searchFilter={searchFilter}
            enableRowSelection
            loading={loading}
            error={error}
            onRetry={onRetry}
            emptyTitle="No accounts found"
            emptyDescription="Adjust your status or role filters to view other accounts."
            columnLabels={{
              id: "ID",
              roles: "Roles & Cognito groups",
              status: "Status",
              lastLoginAt: "Last sign-in",
            }}
            filterSlot={
              <>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger
                    className="h-8 w-36 text-xs"
                    aria-label="Filter by status"
                  >
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="ALL">All statuses</SelectItem>
                      <SelectItem value="ACTIVE">Active</SelectItem>
                      <SelectItem value="SUSPENDED">Suspended</SelectItem>
                      <SelectItem value="INACTIVE">Inactive</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>

                <Select value={roleFilter} onValueChange={setRoleFilter}>
                  <SelectTrigger
                    className="h-8 w-36 text-xs"
                    aria-label="Filter by role"
                  >
                    <SelectValue placeholder="All roles" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="ALL">All roles</SelectItem>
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
                    Activate ({manageable.length})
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
                    Suspend ({manageable.length})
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
