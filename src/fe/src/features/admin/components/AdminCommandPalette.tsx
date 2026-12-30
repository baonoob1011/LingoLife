import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Compass,
  LayoutDashboard,
  LogOut,
  Moon,
  RefreshCw,
  Search,
  Shield,
  Sun,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { BuildingDto } from "../../world";
import {
  ADMIN_NAV_ITEMS,
  type AdminSectionId,
  type AdminThemeMode,
} from "../config/navigation";
import { resolveDistrictMeta } from "../config/districtMeta";
import type { AdminRoleDto, AdminUserDto } from "../types";

interface CommandOption {
  id: string;

  group: string;

  label: string;

  detail?: string;

  badge?: string;

  icon: "nav" | "user" | "role" | "building" | "action";

  onSelect: () => void;
}

interface AdminCommandPaletteProps {
  open: boolean;

  onOpenChange: (open: boolean) => void;

  theme: AdminThemeMode;

  users: AdminUserDto[];

  roles: AdminRoleDto[];

  buildings: BuildingDto[];

  onNavigate: (section: AdminSectionId) => void;

  onInspectBuilding: (buildingCode: string) => void;

  onToggleTheme: () => void;

  onRefresh: () => void;

  onEnterWorld: () => void;

  onLogout: () => void;
}

export function AdminCommandPalette({
  open,
  onOpenChange,
  theme,
  users,
  roles,
  buildings,
  onNavigate,
  onInspectBuilding,
  onToggleTheme,
  onRefresh,
  onEnterWorld,
  onLogout,
}: AdminCommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const options = useMemo<CommandOption[]>(() => {
    const q = query.trim().toLowerCase();
    const list: CommandOption[] = [];

    for (const nav of ADMIN_NAV_ITEMS) {
      if (
        !q ||
        nav.label.toLowerCase().includes(q) ||
        nav.description.toLowerCase().includes(q)
      ) {
        list.push({
          id: `nav-${nav.id}`,
          group: "Điều hướng",
          label: nav.label,
          detail: nav.description,
          badge:
            nav.shortcut ?? (nav.status === "planned" ? "Sắp có" : undefined),
          icon: "nav",
          onSelect: () => {
            onNavigate(nav.id);
            onOpenChange(false);
          },
        });
      }
    }

    const actions: CommandOption[] = [
      {
        id: "act-theme",
        group: "Thao tác nhanh",
        label:
          theme === "dark"
            ? "Chuyển sang giao diện sáng"
            : "Chuyển sang giao diện tối",
        detail: "Đổi màu giao diện Cổng Quản Trị",
        icon: "action",
        onSelect: () => {
          onToggleTheme();
          onOpenChange(false);
        },
      },
      {
        id: "act-refresh",
        group: "Thao tác nhanh",
        label: "Làm mới toàn bộ dữ liệu",
        detail: "Tải lại người dùng, vai trò, tổng quan, tòa nhà và nhân vật",
        badge: "R",
        icon: "action",
        onSelect: () => {
          onRefresh();
          onOpenChange(false);
        },
      },
      {
        id: "act-world",
        group: "Thao tác nhanh",
        label: "Vào Thế giới 3D",
        detail: "Mở thiết lập nhân vật và vào Maple Street",
        icon: "action",
        onSelect: () => {
          onEnterWorld();
          onOpenChange(false);
        },
      },
      {
        id: "act-logout",
        group: "Thao tác nhanh",
        label: "Đăng xuất",
        detail: "Kết thúc phiên quản trị Cognito hiện tại",
        icon: "action",
        onSelect: () => {
          onLogout();
          onOpenChange(false);
        },
      },
    ];

    for (const act of actions) {
      if (
        !q ||
        act.label.toLowerCase().includes(q) ||
        (act.detail ?? "").toLowerCase().includes(q)
      ) {
        list.push(act);
      }
    }

    if (q) {
      for (const user of users) {
        if (
          user.email.toLowerCase().includes(q) ||
          (user.displayName ?? "").toLowerCase().includes(q)
        ) {
          list.push({
            id: `user-${user.id}`,
            group: "Người dùng",
            label: user.displayName ?? user.email,
            detail: user.email,
            badge: user.status,
            icon: "user",
            onSelect: () => {
              onNavigate("users");
              onOpenChange(false);
            },
          });
        }
      }

      for (const role of roles) {
        if (
          role.code.toLowerCase().includes(q) ||
          role.name.toLowerCase().includes(q)
        ) {
          list.push({
            id: `role-${role.id}`,
            group: "Vai trò",
            label: role.name,
            detail: `${role.code} — ${role.permissions.length} quyền hạn`,
            badge: role.systemRole ? "Hệ thống" : "Tùy chỉnh",
            icon: "role",
            onSelect: () => {
              onNavigate("roles");
              onOpenChange(false);
            },
          });
        }
      }

      for (const b of buildings) {
        const district = resolveDistrictMeta(b.zoneCode).label;
        if (
          b.displayName.toLowerCase().includes(q) ||
          b.code.toLowerCase().includes(q) ||
          district.toLowerCase().includes(q)
        ) {
          list.push({
            id: `bld-${b.code}`,
            group: "Tòa nhà",
            label: b.displayName,
            detail: `${district} · (${b.posX.toFixed(1)}, ${b.posZ.toFixed(1)})`,
            badge: `${b.entrances.length} cửa vào`,
            icon: "building",
            onSelect: () => {
              onInspectBuilding(b.code);
              onOpenChange(false);
            },
          });
        }
      }
    }

    return list.slice(0, 18);
  }, [
    buildings,
    onEnterWorld,
    onInspectBuilding,
    onLogout,
    onNavigate,
    onOpenChange,
    onRefresh,
    onToggleTheme,
    query,
    roles,
    theme,
    users,
  ]);

  const safeIndex =
    options.length > 0 ? Math.min(activeIndex, options.length - 1) : 0;

  function renderIcon(item: CommandOption) {
    if (item.id === "act-theme") {
      return theme === "dark" ? (
        <Sun className="size-4 text-muted-foreground" aria-hidden="true" />
      ) : (
        <Moon className="size-4 text-muted-foreground" aria-hidden="true" />
      );
    }
    if (item.id === "act-refresh") {
      return (
        <RefreshCw
          className="size-4 text-muted-foreground"
          aria-hidden="true"
        />
      );
    }
    if (item.id === "act-world") {
      return (
        <Compass className="size-4 text-muted-foreground" aria-hidden="true" />
      );
    }
    if (item.id === "act-logout") {
      return <LogOut className="size-4 text-destructive" aria-hidden="true" />;
    }
    if (item.icon === "user") {
      return (
        <Users className="size-4 text-muted-foreground" aria-hidden="true" />
      );
    }
    if (item.icon === "role") {
      return (
        <Shield className="size-4 text-muted-foreground" aria-hidden="true" />
      );
    }
    if (item.icon === "building") {
      return (
        <Building2
          className="size-4 text-muted-foreground"
          aria-hidden="true"
        />
      );
    }
    return (
      <LayoutDashboard
        className="size-4 text-muted-foreground"
        aria-hidden="true"
      />
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Command palette</DialogTitle>
          <DialogDescription>
            Jump to admin modules, search users, roles, or buildings, or run
            quick actions.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
          <Search
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  options.length === 0 ? 0 : (prev + 1) % options.length,
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  options.length === 0
                    ? 0
                    : (prev - 1 + options.length) % options.length,
                );
              } else if (e.key === "Enter" && options[safeIndex]) {
                e.preventDefault();
                options[safeIndex].onSelect();
              }
            }}
            placeholder="Tìm module, người dùng, vai trò, tòa nhà hoặc lệnh..."
            className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
          />
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {options.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
              Không tìm thấy kết quả cho &ldquo;{query}&rdquo;.
            </div>
          ) : (
            options.map((item, idx) => {
              const prevGroup = idx > 0 ? options[idx - 1].group : null;
              const isSelected = idx === safeIndex;
              return (
                <div key={item.id}>
                  {item.group !== prevGroup && (
                    <div className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-muted-foreground">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.onSelect}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors duration-100",
                      isSelected
                        ? "bg-accent text-accent-foreground"
                        : "text-foreground hover:bg-accent/60",
                    )}
                  >
                    {renderIcon(item)}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[13px] font-medium">
                        {item.label}
                      </span>
                      {item.detail && (
                        <span className="truncate text-[11px] text-muted-foreground">
                          {item.detail}
                        </span>
                      )}
                    </div>
                    {item.badge && (
                      <Badge
                        variant="outline"
                        className="shrink-0 font-mono text-[10px]"
                      >
                        {item.badge}
                      </Badge>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
