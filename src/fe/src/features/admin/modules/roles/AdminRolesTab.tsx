import { memo, useCallback, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable, type AdminTableFeatures } from "../../components/DataTable";
import type {
  AdminPermissionDto,
  AdminRoleDto,
  CreateRolePayload,
  UpdateRolePayload,
} from "../../types";
import { DeleteRoleDialog, RoleEditorDialog } from "./RoleEditorDialog";

export interface AdminRolesTabProps {
  roles: AdminRoleDto[];

  permissions: AdminPermissionDto[];

  loading: boolean;

  error: string;

  savingRole: boolean;

  busyRoleId: number | null;

  onRetry: () => void;

  onCreateRole: (payload: CreateRolePayload) => Promise<boolean>;

  onUpdateRole: (
    roleId: number,
    payload: UpdateRolePayload,
  ) => Promise<boolean>;

  onDeleteRole: (role: AdminRoleDto) => Promise<boolean>;
}

function AdminRolesTabComponent({
  roles,
  permissions,
  loading,
  error,
  savingRole,
  busyRoleId,
  onRetry,
  onCreateRole,
  onUpdateRole,
  onDeleteRole,
}: AdminRolesTabProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<AdminRoleDto | null>(null);
  const [deletingRole, setDeletingRole] = useState<AdminRoleDto | null>(null);

  const openCreateDialog = useCallback(() => {
    setEditingRole(null);
    setDialogOpen(true);
  }, []);

  const openEditDialog = useCallback((role: AdminRoleDto) => {
    setEditingRole(role);
    setDialogOpen(true);
  }, []);

  async function confirmDelete() {
    if (!deletingRole) return;
    const ok = await onDeleteRole(deletingRole);
    if (ok) setDeletingRole(null);
  }

  const searchFilter = useCallback(
    (role: AdminRoleDto, query: string) =>
      role.code.toLowerCase().includes(query) ||
      role.name.toLowerCase().includes(query) ||
      (role.description ?? "").toLowerCase().includes(query) ||
      role.permissions.some((p) => p.toLowerCase().includes(query)),
    [],
  );

  const columns = useMemo<
    ColumnDef<AdminTableFeatures, AdminRoleDto, unknown>[]
  >(
    () => [
      {
        accessorKey: "code",
        enableHiding: false,
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="xs"
            className="-ml-2"
            onClick={() => column.toggleSorting()}
          >
            Group / Code
            <ArrowUpDown data-icon="inline-end" />
          </Button>
        ),
        cell: ({ row }) => (
          <code className="font-mono text-xs font-semibold text-foreground">
            {row.original.code}
          </code>
        ),
      },
      {
        accessorKey: "name",
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="xs"
            className="-ml-2"
            onClick={() => column.toggleSorting()}
          >
            Name
            <ArrowUpDown data-icon="inline-end" />
          </Button>
        ),
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold text-foreground">
              {row.original.name}
            </span>
            {row.original.description && (
              <span className="text-[11px] text-muted-foreground">
                {row.original.description}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "systemRole",
        header: "Type",
        cell: ({ row }) => (
          <Badge variant={row.original.systemRole ? "default" : "secondary"}>
            {row.original.systemRole ? "System" : "Custom"}
          </Badge>
        ),
      },
      {
        id: "permissions",
        header: "Permissions",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex max-w-md flex-wrap gap-1">
            {row.original.permissions.length === 0 ? (
              <span className="text-xs text-muted-foreground">None</span>
            ) : (
              row.original.permissions.map((perm) => (
                <Badge
                  key={perm}
                  variant="outline"
                  className="font-mono text-[10px]"
                >
                  {perm}
                </Badge>
              ))
            )}
          </div>
        ),
      },
      {
        accessorKey: "active",
        header: "Status",
        cell: ({ row }) => (
          <Badge variant={row.original.active ? "secondary" : "destructive"}>
            {row.original.active ? "Active" : "Inactive"}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: () => <span className="block text-right">Actions</span>,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => {
          const role = row.original;
          return (
            <div className="flex justify-end gap-1.5">
              <Button
                variant="outline"
                size="xs"
                onClick={() => openEditDialog(role)}
              >
                <Pencil data-icon="inline-start" />
                Edit
              </Button>
              <Button
                variant="destructive"
                size="xs"
                disabled={role.systemRole || busyRoleId === role.id}
                title={
                  role.systemRole
                    ? "System roles cannot be deleted"
                    : "Delete custom role and Cognito group"
                }
                onClick={() => setDeletingRole(role)}
              >
                <Trash2 data-icon="inline-start" />
                Delete
              </Button>
            </div>
          );
        },
      },
    ],
    [busyRoleId, openEditDialog],
  );

  return (
    <div className="admin-page-enter flex flex-col gap-5">
      <Card className="border-border bg-card shadow-xs ring-0">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-sm font-semibold">
            Roles and Cognito groups
          </CardTitle>
          <CardDescription className="text-xs">
            Create, update, and bind granular RBAC permissions synced directly
            with AWS Cognito User Pool Groups.
          </CardDescription>
          <CardAction>
            <Button size="sm" onClick={openCreateDialog}>
              <Plus data-icon="inline-start" />
              Create role
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent>
          <DataTable
            data={roles}
            columns={columns}
            getRowId={(row) => String(row.id)}
            searchPlaceholder="Search roles or permissions..."
            searchFilter={searchFilter}
            loading={loading}
            error={error}
            onRetry={onRetry}
            emptyTitle="No roles found"
            emptyDescription="Create a custom role to define fine-grained access control."
            columnLabels={{
              name: "Name",
              systemRole: "Type",
              permissions: "Permissions",
              active: "Status",
            }}
          />
        </CardContent>
      </Card>

      <RoleEditorDialog
        open={dialogOpen}
        editingRole={editingRole}
        permissions={permissions}
        savingRole={savingRole}
        onOpenChange={setDialogOpen}
        onCreateRole={onCreateRole}
        onUpdateRole={onUpdateRole}
      />

      <DeleteRoleDialog
        role={deletingRole}
        busy={busyRoleId !== null}
        onClose={() => setDeletingRole(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

export const AdminRolesTab = memo(AdminRolesTabComponent);
export default AdminRolesTab;
