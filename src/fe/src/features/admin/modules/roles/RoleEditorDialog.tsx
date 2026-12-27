import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ShieldAlert } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type {
  AdminPermissionDto,
  AdminRoleDto,
  CreateRolePayload,
  UpdateRolePayload,
} from "../../types";

const roleFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Code must be at least 2 characters")
    .max(40, "Code must be at most 40 characters")
    .regex(
      /^[A-Za-z0-9_-]+$/,
      "Use letters, numbers, underscores, or hyphens only",
    ),
  name: z
    .string()
    .trim()
    .min(2, "Display name is required")
    .max(80, "Display name must be at most 80 characters"),
  description: z
    .string()
    .trim()
    .max(255, "Description must be at most 255 characters"),
  active: z.boolean(),
  permissionCodes: z.array(z.string()),
});

type RoleFormValues = z.infer<typeof roleFormSchema>;

export function RoleEditorDialog({
  open,
  editingRole,
  permissions,
  savingRole,
  onOpenChange,
  onCreateRole,
  onUpdateRole,
}: {
  open: boolean;
  editingRole: AdminRoleDto | null;
  permissions: AdminPermissionDto[];
  savingRole: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateRole: (payload: CreateRolePayload) => Promise<boolean>;
  onUpdateRole: (
    roleId: number,
    payload: UpdateRolePayload,
  ) => Promise<boolean>;
}) {
  const form = useForm<RoleFormValues>({
    resolver: zodResolver(roleFormSchema),
    defaultValues: {
      code: "",
      name: "",
      description: "",
      active: true,
      permissionCodes: [],
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingRole === null) {
      form.reset({
        code: "",
        name: "",
        description: "",
        active: true,
        permissionCodes: [],
      });
    } else {
      form.reset({
        code: editingRole.code,
        name: editingRole.name,
        description: editingRole.description ?? "",
        active: editingRole.active,
        permissionCodes: editingRole.permissions,
      });
    }
  }, [editingRole, form, open]);

  const watchedPermissions = form.watch("permissionCodes");

  function togglePermission(code: string) {
    const current = form.getValues("permissionCodes");
    const next = current.includes(code)
      ? current.filter((item) => item !== code)
      : [...current, code];
    form.setValue("permissionCodes", next, { shouldDirty: true });
  }

  async function onSubmit(values: RoleFormValues) {
    const ok =
      editingRole === null
        ? await onCreateRole({
            code: values.code.toUpperCase(),
            name: values.name,
            description: values.description,
            permissionCodes: values.permissionCodes,
          })
        : await onUpdateRole(editingRole.id, {
            name: values.name,
            description: values.description,
            active: editingRole.systemRole ? true : values.active,
            permissionCodes: values.permissionCodes,
          });
    if (ok) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {editingRole === null
              ? "Create role and Cognito group"
              : `Edit role: ${editingRole.code}`}
          </DialogTitle>
          <DialogDescription>
            Role codes map directly to AWS Cognito User Pool groups. Permission
            changes take effect on the next request.
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex flex-col gap-4"
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="role-code-input">Role code</Label>
              <Input
                id="role-code-input"
                placeholder="MODERATOR"
                disabled={editingRole !== null}
                aria-invalid={Boolean(form.formState.errors.code)}
                {...form.register("code", {
                  onChange: (e) => {
                    e.target.value = e.target.value.toUpperCase();
                  },
                })}
              />
              {form.formState.errors.code && (
                <span className="text-xs text-destructive">
                  {form.formState.errors.code.message}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="role-name-input">Display name</Label>
              <Input
                id="role-name-input"
                placeholder="Content Moderator"
                aria-invalid={Boolean(form.formState.errors.name)}
                {...form.register("name")}
              />
              {form.formState.errors.name && (
                <span className="text-xs text-destructive">
                  {form.formState.errors.name.message}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="role-desc-input">
              Description (synced to Cognito)
            </Label>
            <Input
              id="role-desc-input"
              placeholder="Short summary of what this role manages"
              aria-invalid={Boolean(form.formState.errors.description)}
              {...form.register("description")}
            />
            {form.formState.errors.description && (
              <span className="text-xs text-destructive">
                {form.formState.errors.description.message}
              </span>
            )}
          </div>

          {editingRole !== null && !editingRole.systemRole && (
            <Controller
              control={form.control}
              name="active"
              render={({ field }) => (
                <div className="flex items-center justify-between rounded-md border border-border bg-muted/40 px-3 py-2.5">
                  <div className="flex flex-col gap-0.5">
                    <Label htmlFor="role-active-switch">Active role</Label>
                    <span className="text-xs text-muted-foreground">
                      Inactive roles cannot be newly assigned to accounts
                    </span>
                  </div>
                  <Switch
                    id="role-active-switch"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </div>
              )}
            />
          )}

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <Label>
                Permissions ({watchedPermissions.length} of {permissions.length}{" "}
                selected)
              </Label>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() =>
                    form.setValue(
                      "permissionCodes",
                      permissions.map((p) => p.code),
                    )
                  }
                >
                  Select all
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => form.setValue("permissionCodes", [])}
                >
                  Clear
                </Button>
              </div>
            </div>

            <div className="grid max-h-52 grid-cols-1 gap-1.5 overflow-y-auto rounded-md border border-border bg-background p-2.5 sm:grid-cols-2">
              {permissions.map((perm) => {
                const checked = watchedPermissions.includes(perm.code);
                return (
                  <label
                    key={perm.code}
                    className="flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted/60"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => togglePermission(perm.code)}
                      className="mt-0.5"
                    />
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-mono text-xs font-medium text-foreground">
                        {perm.code}
                      </span>
                      {perm.description && (
                        <span className="line-clamp-1 text-[11px] text-muted-foreground">
                          {perm.description}
                        </span>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingRole}>
              {savingRole
                ? "Syncing with Cognito..."
                : editingRole === null
                  ? "Create role"
                  : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteRoleDialog({
  role,
  busy,
  onClose,
  onConfirm,
}: {
  role: AdminRoleDto | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  return (
    <Dialog
      open={role !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="size-4 text-destructive" />
            Delete custom role
          </DialogTitle>
          <DialogDescription>
            This removes <strong>{role?.code}</strong> from both PostgreSQL and
            AWS Cognito Groups. Roles still assigned to users cannot be deleted.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => void onConfirm()}
          >
            {busy ? "Deleting..." : "Delete role"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
