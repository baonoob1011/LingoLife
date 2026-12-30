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
    .min(2, "Mã vai trò phải có ít nhất 2 ký tự")
    .max(40, "Mã vai trò tối đa 40 ký tự")
    .regex(
      /^[A-Za-z0-9_-]+$/,
      "Chỉ dùng chữ cái, số, dấu gạch dưới hoặc gạch ngang",
    ),
  name: z
    .string()
    .trim()
    .min(2, "Tên hiển thị là bắt buộc")
    .max(80, "Tên hiển thị tối đa 80 ký tự"),
  description: z.string().trim().max(255, "Mô tả tối đa 255 ký tự"),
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
              ? "Tạo vai trò & nhóm Cognito"
              : `Chỉnh sửa vai trò: ${editingRole.code}`}
          </DialogTitle>
          <DialogDescription>
            Mã vai trò ánh xạ trực tiếp tới nhóm AWS Cognito User Pool. Thay đổi
            quyền hạn sẽ có hiệu lực ở lần gọi API kế tiếp.
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex flex-col gap-4"
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="role-code-input">Mã vai trò</Label>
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
              <Label htmlFor="role-name-input">Tên hiển thị</Label>
              <Input
                id="role-name-input"
                placeholder="Kiểm duyệt viên nội dung"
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
            <Label htmlFor="role-desc-input">Mô tả (đồng bộ lên Cognito)</Label>
            <Input
              id="role-desc-input"
              placeholder="Mô tả ngắn gọn phạm vi quản trị của vai trò này"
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
                    <Label htmlFor="role-active-switch">
                      Vai trò đang hoạt động
                    </Label>
                    <span className="text-xs text-muted-foreground">
                      Vai trò ngưng hoạt động không thể gán mới cho tài khoản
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
                Quyền hạn ({watchedPermissions.length} / {permissions.length} đã
                chọn)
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
                  Chọn tất cả
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => form.setValue("permissionCodes", [])}
                >
                  Bỏ chọn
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
              Hủy
            </Button>
            <Button type="submit" disabled={savingRole}>
              {savingRole
                ? "Đang đồng bộ Cognito..."
                : editingRole === null
                  ? "Tạo vai trò"
                  : "Lưu thay đổi"}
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
            Xóa vai trò tùy chỉnh
          </DialogTitle>
          <DialogDescription>
            Thao tác này sẽ xóa <strong>{role?.code}</strong> khỏi cả PostgreSQL
            và AWS Cognito Groups. Vai trò đang được gán cho tài khoản sẽ không
            thể xóa.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => void onConfirm()}
          >
            {busy ? "Đang xóa..." : "Xóa vai trò"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
