import { lazy, Suspense, useCallback, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthStore } from "../auth";
import { AdminCommandPalette } from "./components/AdminCommandPalette";
import { AdminShortcutsDialog } from "./components/AdminShortcutsDialog";
import { AdminSidebar } from "./components/AdminSidebar";
import { AdminTopbar } from "./components/AdminTopbar";
import { ADMIN_NAV_ITEMS, type AdminSectionId } from "./config/navigation";
import { useAdminActivityLog } from "./hooks/useAdminActivityLog";
import {
  formatAdminError,
  useAdminDashboardData,
  useCreateRoleMutation,
  useDeleteRoleMutation,
  useUpdateRoleMutation,
  useUpdateUserRolesMutation,
  useUpdateUserStatusMutation,
} from "./hooks/useAdminQueries";
import { useAdminShortcuts } from "./hooks/useAdminShortcuts";
import { useAdminTheme } from "./hooks/useAdminTheme";
import type {
  AdminRoleDto,
  AdminUserDto,
  CreateRolePayload,
  UpdateRolePayload,
  UserStatus,
} from "./types";
import "./admin.css";

// Route/module-level code splitting: heavy libraries (Recharts, TanStack Table, RHF+Zod)
// load strictly on demand per active section. Zero Three.js imported anywhere in Admin.
const AdminOverview = lazy(() => import("./modules/overview/AdminOverview"));
const AdminUsersTab = lazy(() => import("./modules/users/AdminUsersTab"));
const AdminRolesTab = lazy(() => import("./modules/roles/AdminRolesTab"));
const AdminBuildingsTab = lazy(
  () => import("./modules/buildings/AdminBuildingsTab"),
);
const AdminAssetsTab = lazy(() => import("./modules/assets/AdminAssetsTab"));
const AdminNpcsTab = lazy(() => import("./modules/npcs/AdminNpcsTab"));
const AdminPlannedModule = lazy(
  () => import("./modules/planned/AdminPlannedModule"),
);

const SIDEBAR_STORAGE_KEY = "lifelingo_admin_sidebar_collapsed";

function readInitialSection(): AdminSectionId {
  try {
    const param = new URLSearchParams(window.location.search).get("section");
    if (param && ADMIN_NAV_ITEMS.some((item) => item.id === param)) {
      return param as AdminSectionId;
    }
  } catch {
    // Fallback to overview.
  }
  return "overview";
}

function readInitialSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function ModuleLoadingFallback() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <Skeleton key={idx} className="h-20 w-full rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-80 w-full rounded-lg" />
    </div>
  );
}

export function AdminDashboard() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const openCharacterSetup = useAuthStore((s) => s.openCharacterSetup);
  const logout = useAuthStore((s) => s.logout);

  const { theme, toggleTheme } = useAdminTheme();
  const { entries, unreadCount, pushActivity, markAllRead, clearLog } =
    useAdminActivityLog();

  const [section, setSectionState] =
    useState<AdminSectionId>(readInitialSection);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    readInitialSidebarCollapsed,
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [inspectBuildingCode, setInspectBuildingCode] = useState<string | null>(
    null,
  );

  const [busyUserId, setBusyUserId] = useState<number | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [busyRoleId, setBusyRoleId] = useState<number | null>(null);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  const setSection = useCallback((next: AdminSectionId) => {
    setSectionState(next);
    try {
      const url = new URL(window.location.href);
      if (next === "overview") {
        url.searchParams.delete("section");
      } else {
        url.searchParams.set("section", next);
      }
      window.history.replaceState(null, "", url.toString());
    } catch {
      // Ignore URL update restrictions.
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }, []);

  const {
    summary,
    users,
    roles,
    permissions,
    buildings,
    avatars,
    npcs,
    npcLoading,
    npcError,
    npcKnowledge,
    npcKnowledgeLoading,
    npcKnowledgeError,
    isLoading,
    isFetching,
    queryError,
    lastSyncedAt,
    refetchAll,
  } = useAdminDashboardData();

  const updateUserStatus = useUpdateUserStatusMutation();
  const updateUserRoles = useUpdateUserRolesMutation();
  const createRole = useCreateRoleMutation();
  const updateRole = useUpdateRoleMutation();
  const deleteRole = useDeleteRoleMutation();

  const handleRefresh = useCallback(() => {
    setActionError("");
    setNotice("");
    void refetchAll().then(() => {
      pushActivity(
        "info",
        "Đã làm mới dữ liệu",
        "Đã đồng bộ thống kê tổng quan, người dùng, vai trò, tòa nhà và avatar.",
      );
    });
  }, [pushActivity, refetchAll]);

  const handleInspectBuilding = useCallback(
    (code: string) => {
      setInspectBuildingCode(code);
      setSection("buildings");
    },
    [setSection],
  );

  const clearInitialInspect = useCallback(() => {
    setInspectBuildingCode(null);
  }, []);

  useAdminShortcuts({
    onToggleCommandPalette: useCallback(() => setCommandOpen((v) => !v), []),
    onToggleSidebar: toggleSidebar,
    onSelectSection: setSection,
    onRefresh: handleRefresh,
    onToggleShortcuts: useCallback(() => setShortcutsOpen((v) => !v), []),
  });

  const handleToggleStatus = useCallback(
    async (user: AdminUserDto) => {
      if (busyUserId !== null) return;
      const nextStatus: UserStatus =
        user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
      setBusyUserId(user.id);
      setActionError("");
      setNotice("");
      try {
        const updated = await updateUserStatus.mutateAsync({
          userId: user.id,
          status: nextStatus,
        });
        const statusText =
          updated.status === "ACTIVE" ? "Hoạt động" : "Tạm khóa";
        const msg = `Đã cập nhật trạng thái tài khoản ${updated.email} thành ${statusText}.`;
        setNotice(msg);
        pushActivity("success", "Đã cập nhật trạng thái tài khoản", msg);
      } catch (err) {
        const msg = formatAdminError(err);
        setActionError(msg);
        pushActivity("error", "Cập nhật trạng thái thất bại", msg);
      } finally {
        setBusyUserId(null);
      }
    },
    [busyUserId, pushActivity, updateUserStatus],
  );

  const handleBulkUpdateStatus = useCallback(
    async (selectedUsers: AdminUserDto[], nextStatus: UserStatus) => {
      if (bulkBusy || selectedUsers.length === 0) return;
      setBulkBusy(true);
      setActionError("");
      setNotice("");
      let succeeded = 0;
      const errors: string[] = [];
      for (const user of selectedUsers) {
        if (user.status === nextStatus) continue;
        try {
          await updateUserStatus.mutateAsync({
            userId: user.id,
            status: nextStatus,
          });
          succeeded += 1;
        } catch (err) {
          errors.push(`${user.email}: ${formatAdminError(err)}`);
        }
      }
      if (succeeded > 0) {
        const statusText = nextStatus === "ACTIVE" ? "Hoạt động" : "Tạm khóa";
        const msg = `Đã cập nhật ${succeeded} tài khoản sang trạng thái ${statusText}.`;
        setNotice(msg);
        pushActivity("success", "Cập nhật hàng loạt thành công", msg);
      }
      if (errors.length > 0) {
        const msg = errors.join(" • ");
        setActionError(msg);
        pushActivity("error", "Cập nhật hàng loạt lỗi một phần", msg);
      }
      setBulkBusy(false);
    },
    [bulkBusy, pushActivity, updateUserStatus],
  );

  const handleToggleUserRole = useCallback(
    async (user: AdminUserDto, code: string) => {
      if (busyUserId !== null) return;
      const hasRole = user.roles.includes(code);
      const nextRoles = hasRole
        ? user.roles.filter((r) => r !== code)
        : [...user.roles, code];

      if (nextRoles.length === 0) {
        setActionError("Mỗi tài khoản phải có ít nhất một vai trò được gán.");
        return;
      }

      setBusyUserId(user.id);
      setActionError("");
      setNotice("");
      try {
        const updated = await updateUserRoles.mutateAsync({
          userId: user.id,
          roleCodes: nextRoles,
        });
        const msg = `Đã đồng bộ vai trò và nhóm Cognito cho ${updated.email}: ${updated.roles.join(", ")}.`;
        setNotice(msg);
        pushActivity("success", "Đã đồng bộ vai trò người dùng", msg);
      } catch (err) {
        const msg = formatAdminError(err);
        setActionError(msg);
        pushActivity("error", "Đồng bộ vai trò thất bại", msg);
      } finally {
        setBusyUserId(null);
      }
    },
    [busyUserId, pushActivity, updateUserRoles],
  );

  const handleCreateRole = useCallback(
    async (payload: CreateRolePayload): Promise<boolean> => {
      setActionError("");
      setNotice("");
      try {
        const created = await createRole.mutateAsync(payload);
        const msg = `Đã tạo vai trò "${created.code}" trong PostgreSQL và AWS Cognito Groups.`;
        setNotice(msg);
        pushActivity("success", "Đã tạo vai trò mới", msg);
        return true;
      } catch (err) {
        const msg = formatAdminError(err);
        setActionError(msg);
        pushActivity("error", "Tạo vai trò thất bại", msg);
        return false;
      }
    },
    [createRole, pushActivity],
  );

  const handleUpdateRole = useCallback(
    async (roleId: number, payload: UpdateRolePayload): Promise<boolean> => {
      setActionError("");
      setNotice("");
      try {
        const updated = await updateRole.mutateAsync({ roleId, payload });
        const msg = `Đã cập nhật vai trò "${updated.code}" trong PostgreSQL và AWS Cognito Groups.`;
        setNotice(msg);
        pushActivity("success", "Đã cập nhật vai trò", msg);
        return true;
      } catch (err) {
        const msg = formatAdminError(err);
        setActionError(msg);
        pushActivity("error", "Cập nhật vai trò thất bại", msg);
        return false;
      }
    },
    [pushActivity, updateRole],
  );

  const handleDeleteRole = useCallback(
    async (role: AdminRoleDto): Promise<boolean> => {
      if (busyRoleId !== null || role.systemRole) return false;
      setBusyRoleId(role.id);
      setActionError("");
      setNotice("");
      try {
        await deleteRole.mutateAsync(role.id);
        const msg = `Đã xóa vai trò "${role.code}" khỏi PostgreSQL và AWS Cognito Groups.`;
        setNotice(msg);
        pushActivity("success", "Đã xóa vai trò", msg);
        return true;
      } catch (err) {
        const msg = formatAdminError(err);
        setActionError(msg);
        pushActivity("error", "Xóa vai trò thất bại", msg);
        return false;
      } finally {
        setBusyRoleId(null);
      }
    },
    [busyRoleId, deleteRole, pushActivity],
  );

  const adminName =
    bootstrap?.profile?.characterName ??
    bootstrap?.displayName ??
    "Quản trị viên";
  const adminEmail = bootstrap?.email ?? "";
  const adminRoles = bootstrap?.roles ?? ["ADMIN"];
  const visibleError = actionError || queryError;

  return (
    <div className="admin-portal-root flex min-h-screen w-full bg-background text-foreground">
      <AdminSidebar
        activeSection={section}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileNavOpen}
        counts={{
          users: users.length,
          roles: roles.length,
          buildings: buildings.length,
          avatars: avatars.length,
          npcs: npcs.length,
        }}
        onSelectSection={setSection}
        onToggleCollapse={toggleSidebar}
        onMobileOpenChange={setMobileNavOpen}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminTopbar
          activeSection={section}
          theme={theme}
          isFetching={isFetching}
          adminName={adminName}
          adminEmail={adminEmail}
          adminRoles={adminRoles}
          activities={entries}
          unreadCount={unreadCount}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onOpenCommandPalette={() => setCommandOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onToggleTheme={toggleTheme}
          onRefresh={handleRefresh}
          onMarkAllRead={markAllRead}
          onClearActivities={clearLog}
          onEnterWorld={openCharacterSetup}
          onLogout={() => void logout()}
        />

        <main className="mx-auto flex w-full max-w-[1380px] flex-1 flex-col gap-4 px-4 py-5 lg:px-6">
          {visibleError && (
            <Alert variant="destructive" className="admin-toast-enter">
              <AlertCircle />
              <AlertTitle>Thao tác thất bại</AlertTitle>
              <AlertDescription className="flex items-center justify-between gap-2">
                <span>{visibleError}</span>
                {actionError && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Đóng thông báo lỗi"
                    onClick={() => setActionError("")}
                  >
                    <X />
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          )}

          {notice && (
            <Alert className="admin-toast-enter">
              <CheckCircle2 className="text-emerald-500" />
              <AlertTitle>Đã lưu</AlertTitle>
              <AlertDescription className="flex items-center justify-between gap-2">
                <span>{notice}</span>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Đóng thông báo"
                  onClick={() => setNotice("")}
                >
                  <X />
                </Button>
              </AlertDescription>
            </Alert>
          )}

          <Suspense fallback={<ModuleLoadingFallback />}>
            {section === "overview" && (
              <AdminOverview
                adminName={adminName}
                summary={summary}
                users={users}
                roles={roles}
                permissions={permissions}
                buildings={buildings}
                loading={isLoading}
                lastSyncedAt={lastSyncedAt}
                onSelectSection={setSection}
                onInspectBuilding={handleInspectBuilding}
              />
            )}

            {section === "users" && (
              <AdminUsersTab
                users={users}
                roles={roles}
                currentUserId={bootstrap?.userId ?? null}
                loading={isLoading}
                error={queryError}
                busyUserId={busyUserId}
                bulkBusy={bulkBusy}
                onRetry={handleRefresh}
                onToggleStatus={handleToggleStatus}
                onBulkUpdateStatus={handleBulkUpdateStatus}
                onToggleRole={handleToggleUserRole}
              />
            )}

            {section === "roles" && (
              <AdminRolesTab
                roles={roles}
                permissions={permissions}
                loading={isLoading}
                error={queryError}
                savingRole={createRole.isPending || updateRole.isPending}
                busyRoleId={busyRoleId}
                onRetry={handleRefresh}
                onCreateRole={handleCreateRole}
                onUpdateRole={handleUpdateRole}
                onDeleteRole={handleDeleteRole}
              />
            )}

            {section === "buildings" && (
              <AdminBuildingsTab
                buildings={buildings}
                loading={isLoading}
                error={queryError}
                initialInspectCode={inspectBuildingCode}
                onClearInitialInspect={clearInitialInspect}
                onRetry={handleRefresh}
              />
            )}

            {section === "assets" && (
              <AdminAssetsTab
                avatars={avatars}
                loading={isLoading}
                error={queryError}
                onRetry={handleRefresh}
              />
            )}

            {section === "npcs" && (
              <AdminNpcsTab
                npcs={npcs}
                knowledge={npcKnowledge}
                loading={npcLoading}
                error={npcError}
                knowledgeLoading={npcKnowledgeLoading}
                knowledgeError={npcKnowledgeError}
                onRetry={handleRefresh}
              />
            )}

            {(section === "learning" || section === "system") && (
              <AdminPlannedModule
                moduleId={section}
                onBackToOverview={setSection}
              />
            )}
          </Suspense>
        </main>
      </div>

      <AdminCommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        theme={theme}
        users={users}
        roles={roles}
        buildings={buildings}
        onNavigate={setSection}
        onInspectBuilding={handleInspectBuilding}
        onToggleTheme={toggleTheme}
        onRefresh={handleRefresh}
        onEnterWorld={openCharacterSetup}
        onLogout={() => void logout()}
      />

      <AdminShortcutsDialog
        open={shortcutsOpen}
        onOpenChange={setShortcutsOpen}
      />
    </div>
  );
}
