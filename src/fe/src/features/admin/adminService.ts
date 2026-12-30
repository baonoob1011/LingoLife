import { apiFetch } from "../../infrastructure/apiClient";
import type {
  AdminDashboardDto,
  AdminNpcDto,
  AdminNpcKnowledgeDto,
  AdminPermissionDto,
  AdminRoleDto,
  AdminUserDto,
  CreateRolePayload,
  UpdateRolePayload,
  UserStatus,
} from "./types";

export const adminService = {
  listNpcs(): Promise<AdminNpcDto[]> {
    return apiFetch<AdminNpcDto[]>("/api/admin/npcs", { method: "GET" });
  },

  listNpcKnowledge(): Promise<AdminNpcKnowledgeDto[]> {
    return apiFetch<AdminNpcKnowledgeDto[]>("/api/admin/npcs/knowledge", {
      method: "GET",
    });
  },

  getDashboard(): Promise<AdminDashboardDto> {
    return apiFetch<AdminDashboardDto>("/api/admin/dashboard", {
      method: "GET",
    });
  },

  listUsers(): Promise<AdminUserDto[]> {
    return apiFetch<AdminUserDto[]>("/api/admin/users", {
      method: "GET",
    });
  },

  updateUserStatus(userId: number, status: UserStatus): Promise<AdminUserDto> {
    return apiFetch<AdminUserDto>(`/api/admin/users/${userId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  updateUserRoles(userId: number, roleCodes: string[]): Promise<AdminUserDto> {
    return apiFetch<AdminUserDto>(`/api/admin/users/${userId}/roles`, {
      method: "PUT",
      body: JSON.stringify({ roleCodes }),
    });
  },

  listRoles(): Promise<AdminRoleDto[]> {
    return apiFetch<AdminRoleDto[]>("/api/admin/roles", {
      method: "GET",
    });
  },

  listPermissions(): Promise<AdminPermissionDto[]> {
    return apiFetch<AdminPermissionDto[]>("/api/admin/permissions", {
      method: "GET",
    });
  },

  createRole(payload: CreateRolePayload): Promise<AdminRoleDto> {
    return apiFetch<AdminRoleDto>("/api/admin/roles", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateRole(
    roleId: number,
    payload: UpdateRolePayload,
  ): Promise<AdminRoleDto> {
    return apiFetch<AdminRoleDto>(`/api/admin/roles/${roleId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  deleteRole(roleId: number): Promise<void> {
    return apiFetch<void>(`/api/admin/roles/${roleId}`, {
      method: "DELETE",
    });
  },
};
