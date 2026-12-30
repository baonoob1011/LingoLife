export type AdminSectionId =
  | "overview"
  | "users"
  | "roles"
  | "buildings"
  | "assets"
  | "npcs"
  | "learning"
  | "system";

export type AdminThemeMode = "dark" | "light";

export interface AdminNavItem {
  id: AdminSectionId;

  label: string;

  group: "platform" | "identity" | "world" | "roadmap";

  description: string;

  shortcut?: string;

  status: "live" | "partial" | "planned";

  badgeKey?: "users" | "roles" | "buildings" | "avatars" | "npcs";
}

export interface PlannedModuleSpec {
  id: "learning" | "system";

  title: string;

  subtitle: string;

  capabilities: string[];

  existingBackendContracts: string[];

  requiredBackendApis: string[];
}

export const ADMIN_NAV_GROUPS: {
  id: AdminNavItem["group"];
  label: string;
}[] = [
  { id: "platform", label: "Nền tảng" },
  { id: "identity", label: "Tài khoản & Phân quyền" },
  { id: "world", label: "Thế giới & Tài nguyên" },
  { id: "roadmap", label: "Tính năng sắp ra mắt" },
];

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    id: "overview",
    label: "Tổng quan",
    group: "platform",
    description: "Thống kê tổng quan, bản đồ thành phố và trạng thái tài khoản",
    shortcut: "G O",
    status: "live",
  },
  {
    id: "users",
    label: "Người dùng",
    group: "identity",
    description: "Quản lý tài khoản, trạng thái hoạt động và vai trò Cognito",
    shortcut: "G U",
    status: "live",
    badgeKey: "users",
  },
  {
    id: "roles",
    label: "Vai trò & Quyền hạn",
    group: "identity",
    description: "Định nghĩa RBAC và đồng bộ nhóm AWS Cognito User Pool",
    shortcut: "G R",
    status: "live",
    badgeKey: "roles",
  },
  {
    id: "buildings",
    label: "Thế giới & Tòa nhà",
    group: "world",
    description: "Khu vực, tòa nhà, cửa ra vào, cổng chuyển cảnh và tọa độ",
    shortcut: "G B",
    status: "live",
    badgeKey: "buildings",
  },
  {
    id: "assets",
    label: "Tài nguyên & Nhân vật",
    group: "world",
    description: "Danh mục nhân vật 3D và thư viện tài nguyên GLB / âm thanh",
    shortcut: "G A",
    status: "partial",
    badgeKey: "avatars",
  },
  {
    id: "npcs",
    label: "Quản lý NPC & Nghiệp vụ",
    group: "world",
    description: "Danh mục NPC, kiến thức nghiệp vụ quán và liên kết cảnh 3D",
    status: "live",
    badgeKey: "npcs",
  },
  {
    id: "learning",
    label: "Xưởng học liệu",
    group: "roadmap",
    description: "Bài học, bộ từ vựng, hội thoại, nhiệm vụ và điểm XP",
    status: "planned",
  },
  {
    id: "system",
    label: "Giám sát hệ thống",
    group: "roadmap",
    description: "Kết nối WebSocket, nhật ký kiểm toán và chỉ số hiệu năng",
    status: "planned",
  },
];

export const PLANNED_MODULE_SPECS: Record<
  PlannedModuleSpec["id"],
  PlannedModuleSpec
> = {
  learning: {
    id: "learning",
    title: "Xưởng học liệu",
    subtitle:
      "Biên soạn kịch bản cửa hàng, bộ từ vựng CEFR, nhiệm vụ và theo dõi tiến độ người học khi API quản trị học liệu ra mắt.",
    capabilities: [
      "Bài học gắn với từng cửa hàng và kịch bản nhập vai tương tác (A1–C2)",
      "Bộ từ vựng có cấu trúc kèm dữ liệu phát âm âm thanh",
      "Nhiệm vụ hằng ngày, thang thưởng XP và cột mốc thành tựu",
      "Thống kê tỷ lệ hoàn thành và độ chính xác hội thoại",
    ],
    existingBackendContracts: [
      "PlayerProfileDto (englishLevel A1–C2, totalXp, preferredLanguage)",
      "PermissionCodes.ADMIN_CONTENT_MANAGE (đã seed trong PostgreSQL RBAC)",
    ],
    requiredBackendApis: [
      "GET / POST / PUT /api/admin/lessons & /api/admin/vocabulary",
      "GET / POST / PUT /api/admin/quests",
      "GET /api/admin/analytics/learning",
    ],
  },
  system: {
    id: "system",
    title: "Giám sát hệ thống",
    subtitle:
      "Theo dõi tải phòng multiplayer trực tiếp, phiên WebSocket, nhật ký bảo mật và cấu hình vận hành tập trung.",
    capabilities: [
      "Bộ đếm phiên WebSocket đang hoạt động và độ trễ tick (TPS)",
      "Luồng nhật ký kiểm toán bảo mật (thay đổi vai trò, khóa tài khoản, đăng nhập)",
      "Bật/tắt tính năng runtime và kiểm tra cấu hình mô phỏng",
      "Kiểm tra trạng thái pool cơ sở dữ liệu, kết nối Cognito và sức khỏe dịch vụ",
    ],
    existingBackendContracts: [
      "POST /api/world/enter (simulationTps, snapshotHz, wsPath)",
      "GET /api/admin/dashboard (bộ đếm thực thể nền tảng)",
    ],
    requiredBackendApis: [
      "GET /api/admin/system/multiplayer/metrics",
      "GET /api/admin/audit-logs (server-side paginated)",
      "GET /api/admin/system/health",
    ],
  },
};

export function findNavItem(section: AdminSectionId): AdminNavItem {
  return (
    ADMIN_NAV_ITEMS.find((item) => item.id === section) ?? ADMIN_NAV_ITEMS[0]
  );
}
