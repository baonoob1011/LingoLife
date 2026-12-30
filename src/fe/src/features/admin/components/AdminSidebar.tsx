import {
  Activity,
  Bot,
  Box,
  Building2,
  GraduationCap,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ADMIN_NAV_GROUPS,
  ADMIN_NAV_ITEMS,
  type AdminNavItem,
  type AdminSectionId,
} from "../config/navigation";

const SECTION_ICONS: Record<AdminSectionId, LucideIcon> = {
  overview: LayoutDashboard,
  users: Users,
  roles: Shield,
  buildings: Building2,
  assets: Box,
  npcs: Bot,
  learning: GraduationCap,
  system: Activity,
};

export interface AdminSidebarCounts {
  npcs: number;

  users: number;

  roles: number;

  buildings: number;

  avatars: number;
}

interface AdminSidebarProps {
  activeSection: AdminSectionId;

  collapsed: boolean;

  mobileOpen: boolean;

  counts: AdminSidebarCounts;

  onSelectSection: (section: AdminSectionId) => void;

  onToggleCollapse: () => void;

  onMobileOpenChange: (open: boolean) => void;
}

function SidebarNavContent({
  activeSection,
  collapsed,
  counts,
  onSelectSection,
}: {
  activeSection: AdminSectionId;
  collapsed: boolean;
  counts: AdminSidebarCounts;
  onSelectSection: (section: AdminSectionId) => void;
}) {
  return (
    <nav
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-2.5 py-3"
      aria-label="Admin sidebar navigation"
    >
      {ADMIN_NAV_GROUPS.map((group) => {
        const items = ADMIN_NAV_ITEMS.filter((item) => item.group === group.id);
        return (
          <div key={group.id} className="flex flex-col gap-1">
            {!collapsed && (
              <div className="px-2.5 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground">
                {group.label}
              </div>
            )}
            {items.map((item: AdminNavItem) => {
              const Icon = SECTION_ICONS[item.id];
              const isActive = activeSection === item.id;
              const badgeCount = item.badgeKey
                ? counts[item.badgeKey]
                : undefined;

              const button = (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onSelectSection(item.id)}
                  className={cn(
                    "group flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[13px] font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    collapsed && "justify-center px-0",
                    isActive
                      ? "bg-primary/12 text-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0 transition-colors duration-150",
                      isActive
                        ? "text-primary"
                        : "text-muted-foreground group-hover:text-foreground",
                    )}
                    aria-hidden="true"
                  />
                  {!collapsed && (
                    <>
                      <span className="min-w-0 flex-1 truncate">
                        {item.label}
                      </span>
                      {item.status === "planned" ? (
                        <Badge
                          variant="outline"
                          className="h-5 px-1.5 text-[10px] font-medium text-muted-foreground"
                        >
                          Sắp có
                        </Badge>
                      ) : badgeCount !== undefined ? (
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                            isActive
                              ? "bg-primary/18 text-primary"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {badgeCount}
                        </span>
                      ) : null}
                    </>
                  )}
                </button>
              );

              if (!collapsed) {
                return button;
              }

              return (
                <Tooltip key={item.id}>
                  <TooltipTrigger asChild>{button}</TooltipTrigger>
                  <TooltipContent
                    side="right"
                    className="flex items-center gap-2"
                  >
                    <span>{item.label}</span>
                    {item.status === "planned" && (
                      <span className="text-[10px] opacity-70">(Sắp có)</span>
                    )}
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

export function AdminSidebar({
  activeSection,
  collapsed,
  mobileOpen,
  counts,
  onSelectSection,
  onToggleCollapse,
  onMobileOpenChange,
}: AdminSidebarProps) {
  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          "admin-sidebar hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-out lg:flex",
          collapsed ? "w-15" : "w-60",
        )}
      >
        <div
          className={cn(
            "flex h-14 items-center border-b border-sidebar-border px-3",
            collapsed ? "justify-center" : "gap-2.5",
          )}
        >
          <div
            className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground"
            aria-hidden="true"
          >
            LL
          </div>
          {!collapsed && (
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                LifeLingo
              </span>
              <span className="truncate text-[11px] text-muted-foreground">
                Cổng Quản Trị
              </span>
            </div>
          )}
        </div>

        <SidebarNavContent
          activeSection={activeSection}
          collapsed={collapsed}
          counts={counts}
          onSelectSection={onSelectSection}
        />

        <div className="border-t border-sidebar-border p-2.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={onToggleCollapse}
                aria-label={
                  collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"
                }
                className={cn(
                  "w-full text-muted-foreground hover:text-foreground",
                  collapsed ? "justify-center px-0" : "justify-between",
                )}
              >
                {!collapsed && <span className="text-xs">Thu gọn</span>}
                {collapsed ? (
                  <PanelLeftOpen className="size-4" aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="size-4" aria-hidden="true" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {collapsed
                ? "Mở rộng thanh bên (Ctrl+B)"
                : "Thu gọn thanh bên (Ctrl+B)"}
            </TooltipContent>
          </Tooltip>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent side="left" className="w-64 p-0">
          <SheetHeader className="border-b border-border px-4 py-3.5 text-left">
            <SheetTitle className="flex items-center gap-2.5 text-sm">
              <span className="flex size-7 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
                LL
              </span>
              LifeLingo Admin
            </SheetTitle>
            <SheetDescription className="sr-only">
              Navigate between LifeLingo administration modules
            </SheetDescription>
          </SheetHeader>
          <SidebarNavContent
            activeSection={activeSection}
            collapsed={false}
            counts={counts}
            onSelectSection={(section) => {
              onSelectSection(section);
              onMobileOpenChange(false);
            }}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
