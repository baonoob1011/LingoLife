export type UserStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "DELETED";

export interface AdminNpcDto {
  id: number;

  npcCode: string;

  name: string;

  npcType: string;

  roleCode: string;

  sceneCode: string;

  buildingCode: string | null;

  modelKey: string;

  active: boolean;
}

export interface AdminDashboardDto {
  totalUsers: number;

  activeUsers: number;

  suspendedUsers: number;

  adminUsers: number;

  totalBuildings: number;

  totalAvatars: number;
}

export interface AdminUserDto {
  id: number;

  email: string;

  displayName: string | null;

  status: UserStatus;

  roles: string[];

  lastLoginAt: string | null;

  createdAt: string;
}

export interface AdminRoleDto {
  id: number;

  code: string;

  name: string;

  description: string | null;

  systemRole: boolean;

  active: boolean;

  permissions: string[];

  createdAt: string;
}

export interface AdminPermissionDto {
  id: number;

  code: string;

  name: string;

  resource: string;

  action: string;

  description: string | null;
}

export interface CreateRolePayload {
  code: string;

  name: string;

  description: string;

  permissionCodes: string[];
}

export interface UpdateRolePayload {
  name: string;

  description: string;

  active: boolean;

  permissionCodes: string[];
}

export interface AdminNpcKnowledgeDto {
  id: number;

  topic: string;

  content: string;

  language: string;

  priority: number;

  active: boolean;

  buildingCode: string | null;

  buildingName: string | null;

  roleCode: string | null;

  npcCode: string | null;

  npcName: string | null;
}
