import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/infrastructure/apiClient";
import { authService } from "@/features/auth";
import { loadWorldBuildings } from "@/features/world";
import { adminService } from "../adminService";
import type {
  CreateRolePayload,
  UpdateRolePayload,
  UserStatus,
} from "../types";

export const adminQueryKeys = {
  all: ["admin"] as const,
  dashboard: () => [...adminQueryKeys.all, "dashboard"] as const,
  users: () => [...adminQueryKeys.all, "users"] as const,
  npcs: () => [...adminQueryKeys.all, "npcs"] as const,
  npcKnowledge: () => [...adminQueryKeys.all, "npcKnowledge"] as const,
  roles: () => [...adminQueryKeys.all, "roles"] as const,
  permissions: () => [...adminQueryKeys.all, "permissions"] as const,
  buildings: () => ["world", "buildings"] as const,
  avatars: () => ["world", "avatars"] as const,
};

export function formatAdminError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.errors.length > 0) {
      return err.errors.map((e) => `${e.field}: ${e.message}`).join(" • ");
    }
    return err.message;
  }
  return err instanceof Error ? err.message : "Không thể tải dữ liệu quản trị.";
}

export function useAdminDashboardData() {
  const queryClient = useQueryClient();

  const dashboardQuery = useQuery({
    queryKey: adminQueryKeys.dashboard(),
    queryFn: () => adminService.getDashboard(),
  });

  const usersQuery = useQuery({
    queryKey: adminQueryKeys.users(),
    queryFn: () => adminService.listUsers(),
  });

  const npcsQuery = useQuery({
    queryKey: adminQueryKeys.npcs(),
    queryFn: () => adminService.listNpcs(),
  });

  const npcKnowledgeQuery = useQuery({
    queryKey: adminQueryKeys.npcKnowledge(),
    queryFn: () => adminService.listNpcKnowledge(),
  });

  const rolesQuery = useQuery({
    queryKey: adminQueryKeys.roles(),
    queryFn: () => adminService.listRoles(),
  });

  const permissionsQuery = useQuery({
    queryKey: adminQueryKeys.permissions(),
    queryFn: () => adminService.listPermissions(),
  });

  const buildingsQuery = useQuery({
    queryKey: adminQueryKeys.buildings(),
    queryFn: () => loadWorldBuildings(),
  });

  const avatarsQuery = useQuery({
    queryKey: adminQueryKeys.avatars(),
    queryFn: () => authService.getAvatars(),
  });

  const refetchAll = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.all }),
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.buildings() }),
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.avatars() }),
    ]);
  }, [queryClient]);

  const isLoading =
    dashboardQuery.isLoading ||
    usersQuery.isLoading ||
    rolesQuery.isLoading ||
    permissionsQuery.isLoading ||
    buildingsQuery.isLoading;

  const isFetching =
    dashboardQuery.isFetching ||
    usersQuery.isFetching ||
    npcsQuery.isFetching ||
    npcKnowledgeQuery.isFetching ||
    rolesQuery.isFetching ||
    permissionsQuery.isFetching ||
    buildingsQuery.isFetching ||
    avatarsQuery.isFetching;

  const queryError =
    dashboardQuery.error ??
    usersQuery.error ??
    rolesQuery.error ??
    permissionsQuery.error ??
    buildingsQuery.error;

  const latestUpdatedAt = Math.max(
    dashboardQuery.dataUpdatedAt,
    usersQuery.dataUpdatedAt,
    rolesQuery.dataUpdatedAt,
    permissionsQuery.dataUpdatedAt,
    buildingsQuery.dataUpdatedAt,
    avatarsQuery.dataUpdatedAt,
    npcsQuery.dataUpdatedAt,
    npcKnowledgeQuery.dataUpdatedAt,
  );

  const lastSyncedAt = useMemo(
    () => (latestUpdatedAt > 0 ? new Date(latestUpdatedAt) : null),
    [latestUpdatedAt],
  );

  return {
    summary: dashboardQuery.data ?? null,
    users: usersQuery.data ?? [],
    npcs: npcsQuery.data ?? [],
    npcLoading: npcsQuery.isLoading,
    npcError: npcsQuery.error ? formatAdminError(npcsQuery.error) : "",
    npcKnowledge: npcKnowledgeQuery.data ?? [],
    npcKnowledgeLoading: npcKnowledgeQuery.isLoading,
    npcKnowledgeError: npcKnowledgeQuery.error
      ? formatAdminError(npcKnowledgeQuery.error)
      : "",
    roles: rolesQuery.data ?? [],
    permissions: permissionsQuery.data ?? [],
    buildings: buildingsQuery.data ?? [],
    avatars: avatarsQuery.data ?? [],
    isLoading,
    isFetching,
    queryError: queryError ? formatAdminError(queryError) : "",
    lastSyncedAt,
    refetchAll,
  };
}

export function useUpdateUserStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, status }: { userId: number; status: UserStatus }) =>
      adminService.updateUserStatus(userId, status),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.users() }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.dashboard() }),
      ]);
    },
  });
}

export function useUpdateUserRolesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      roleCodes,
    }: {
      userId: number;
      roleCodes: string[];
    }) => adminService.updateUserRoles(userId, roleCodes),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.users() }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.dashboard() }),
      ]);
    },
  });
}

export function useCreateRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateRolePayload) =>
      adminService.createRole(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.roles() }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.dashboard() }),
      ]);
    },
  });
}

export function useUpdateRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      roleId,
      payload,
    }: {
      roleId: number;
      payload: UpdateRolePayload;
    }) => adminService.updateRole(roleId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.roles() }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.dashboard() }),
      ]);
    },
  });
}

export function useDeleteRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (roleId: number) => adminService.deleteRole(roleId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.roles() }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.dashboard() }),
      ]);
    },
  });
}
