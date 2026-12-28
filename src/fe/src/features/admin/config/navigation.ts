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
  { id: "platform", label: "Platform" },
  { id: "identity", label: "Identity & Access" },
  { id: "world", label: "World & Assets" },
  { id: "roadmap", label: "Planned Modules" },
];

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    id: "overview",
    label: "Overview",
    group: "platform",
    description: "Executive telemetry, city blueprint, and account health",
    shortcut: "G O",
    status: "live",
  },
  {
    id: "users",
    label: "Users",
    group: "identity",
    description: "Accounts, status controls, bulk actions, and Cognito roles",
    shortcut: "G U",
    status: "live",
    badgeKey: "users",
  },
  {
    id: "roles",
    label: "Roles & Permissions",
    group: "identity",
    description: "RBAC definitions and AWS Cognito User Pool group sync",
    shortcut: "G R",
    status: "live",
    badgeKey: "roles",
  },
  {
    id: "buildings",
    label: "World & Buildings",
    group: "world",
    description: "Zones, buildings, entrances, portals, and world coordinates",
    shortcut: "G B",
    status: "live",
    badgeKey: "buildings",
  },
  {
    id: "assets",
    label: "Assets & Avatars",
    group: "world",
    description: "Live 3D avatar catalog and upcoming GLB/audio asset library",
    shortcut: "G A",
    status: "partial",
    badgeKey: "avatars",
  },
  {
    id: "npcs",
    label: "NPC Management",
    group: "world",
    description: "NPC catalog, roles, scenes, and model bindings",
    status: "live",
    badgeKey: "npcs",
  },
  {
    id: "learning",
    label: "Learning Studio",
    group: "roadmap",
    description: "Lessons, vocabulary packs, conversations, quests, and XP",
    status: "planned",
  },
  {
    id: "system",
    label: "System Monitor",
    group: "roadmap",
    description: "Multiplayer sockets, audit logs, and performance telemetry",
    status: "planned",
  },
];

export const PLANNED_MODULE_SPECS: Record<
  PlannedModuleSpec["id"],
  PlannedModuleSpec
> = {
  learning: {
    id: "learning",
    title: "Learning Studio",
    subtitle:
      "Author shop scenarios, CEFR vocabulary sets, quests, and monitor learner progression when learning admin APIs go live.",
    capabilities: [
      "Shop-linked lessons and interactive roleplay scenarios (A1–C2)",
      "Structured vocabulary decks with audio pronunciation metadata",
      "Daily quests, XP reward curves, and milestone achievements",
      "Cohort completion analytics and conversation accuracy metrics",
    ],
    existingBackendContracts: [
      "PlayerProfileDto (englishLevel A1–C2, totalXp, preferredLanguage)",
      "PermissionCodes.ADMIN_CONTENT_MANAGE (seeded in PostgreSQL RBAC)",
    ],
    requiredBackendApis: [
      "GET / POST / PUT /api/admin/lessons & /api/admin/vocabulary",
      "GET / POST / PUT /api/admin/quests",
      "GET /api/admin/analytics/learning",
    ],
  },
  system: {
    id: "system",
    title: "System Monitor",
    subtitle:
      "Inspect live multiplayer room load, WebSocket sessions, security audit trails, and runtime configuration from one operations desk.",
    capabilities: [
      "Active multiplayer WebSocket session counters and tick latency (TPS)",
      "Security audit log stream (role mutations, account suspensions, sign-ins)",
      "Runtime feature toggles and simulation configuration inspection",
      "Database pool, Cognito connectivity, and service health probes",
    ],
    existingBackendContracts: [
      "POST /api/world/enter (simulationTps, snapshotHz, wsPath)",
      "GET /api/admin/dashboard (platform entity counters)",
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
