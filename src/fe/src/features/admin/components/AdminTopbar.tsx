import {
  Bell,
  CheckCircle2,
  ChevronRight,
  Compass,
  Info,
  Keyboard,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Sun,
  XCircle,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ADMIN_NAV_GROUPS,
  findNavItem,
  type AdminSectionId,
  type AdminThemeMode,
} from "../config/navigation";
import type { AdminActivityEntry } from "../hooks/useAdminActivityLog";
import { getInitials } from "../utils/formatters";

interface AdminTopbarProps {
  activeSection: AdminSectionId;

  theme: AdminThemeMode;

  isFetching: boolean;

  adminName: string;

  adminEmail: string;

  adminRoles: string[];

  activities: AdminActivityEntry[];

  unreadCount: number;

  onOpenMobileNav: () => void;

  onOpenCommandPalette: () => void;

  onOpenShortcuts: () => void;

  onToggleTheme: () => void;

  onRefresh: () => void;

  onMarkAllRead: () => void;

  onClearActivities: () => void;

  onEnterWorld: () => void;

  onLogout: () => void;
}

export function AdminTopbar({
  activeSection,
  theme,
  isFetching,
  adminName,
  adminEmail,
  adminRoles,
  activities,
  unreadCount,
  onOpenMobileNav,
  onOpenCommandPalette,
  onOpenShortcuts,
  onToggleTheme,
  onRefresh,
  onMarkAllRead,
  onClearActivities,
  onEnterWorld,
  onLogout,
}: AdminTopbarProps) {
  const navItem = findNavItem(activeSection);
  const groupLabel =
    ADMIN_NAV_GROUPS.find((g) => g.id === navItem.group)?.label ?? "Admin";

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur-xs lg:px-6">
      {/* Left: Mobile Nav + Breadcrumb */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Button
          variant="ghost"
          size="icon-sm"
          className="lg:hidden"
          aria-label="Open navigation menu"
          onClick={onOpenMobileNav}
        >
          <Menu />
        </Button>

        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-1.5 text-sm"
        >
          <span className="hidden text-muted-foreground sm:inline">
            {groupLabel}
          </span>
          <ChevronRight
            className="hidden size-3.5 text-muted-foreground/60 sm:inline"
            aria-hidden="true"
          />
          <h1 className="truncate font-semibold tracking-tight text-foreground">
            {navItem.label}
          </h1>
          {navItem.status === "planned" && (
            <Badge variant="outline" className="ml-1 text-[11px]">
              Lộ trình
            </Badge>
          )}
        </nav>
      </div>

      {/* Right: Global Search, Notifications, Theme, Refresh, Profile */}
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          onClick={onOpenCommandPalette}
          className="h-8 w-8 justify-center px-0 text-muted-foreground sm:w-56 sm:justify-between sm:px-2.5"
          aria-label="Mở bảng tìm kiếm nhanh"
        >
          <span className="flex items-center gap-2">
            <Search className="size-3.5" aria-hidden="true" />
            <span className="hidden text-xs sm:inline">Tìm nhanh...</span>
          </span>
          <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline">
            Ctrl K
          </kbd>
        </Button>

        {/* Notification Center (real session activity feed) */}
        <Popover
          onOpenChange={(open) => {
            if (open && unreadCount > 0) onMarkAllRead();
          }}
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="relative"
                  aria-label="Mở nhật ký hoạt động phiên"
                >
                  <Bell />
                  {unreadCount > 0 && (
                    <span
                      className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                  )}
                </Button>
              </PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent>Hoạt động phiên</TooltipContent>
          </Tooltip>
          <PopoverContent align="end" className="w-80 p-0">
            <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
              <span className="text-xs font-semibold text-foreground">
                Hoạt động phiên
              </span>
              {activities.length > 0 && (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={onClearActivities}
                  className="text-muted-foreground"
                >
                  Xóa
                </Button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto">
              {activities.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                  Chưa có thao tác quản trị nào trong phiên này.
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {activities.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-start gap-2.5 px-3.5 py-2.5"
                    >
                      {entry.level === "success" ? (
                        <CheckCircle2
                          className="mt-0.5 size-3.5 shrink-0 text-emerald-500"
                          aria-hidden="true"
                        />
                      ) : entry.level === "error" ? (
                        <XCircle
                          className="mt-0.5 size-3.5 shrink-0 text-destructive"
                          aria-hidden="true"
                        />
                      ) : (
                        <Info
                          className="mt-0.5 size-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                      )}
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-medium text-foreground">
                            {entry.title}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                            {entry.timestamp.toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-[11px] leading-snug text-muted-foreground">
                          {entry.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </PopoverContent>
        </Popover>

        {/* Light / Dark Mode Switch */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onToggleTheme}
              aria-label={
                theme === "dark"
                  ? "Chuyển sang giao diện sáng"
                  : "Chuyển sang giao diện tối"
              }
            >
              {theme === "dark" ? <Sun /> : <Moon />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {theme === "dark" ? "Chế độ sáng" : "Chế độ tối"}
          </TooltipContent>
        </Tooltip>

        {/* Live Data Refresh */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={isFetching}
              onClick={onRefresh}
              aria-label="Làm mới dữ liệu quản trị"
            >
              <RefreshCw className={isFetching ? "animate-spin" : undefined} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Làm mới dữ liệu (R)</TooltipContent>
        </Tooltip>

        {/* User Profile Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-2 px-1.5"
              aria-label="Mở menu quản trị viên"
            >
              <Avatar className="size-6">
                <AvatarFallback className="bg-primary/15 text-[11px] font-semibold text-primary">
                  {getInitials(adminName, adminEmail)}
                </AvatarFallback>
              </Avatar>
              <span className="hidden max-w-28 truncate text-xs font-medium md:inline">
                {adminName}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
              <span className="truncate text-xs font-semibold text-foreground">
                {adminName}
              </span>
              <span className="truncate text-[11px] text-muted-foreground">
                {adminEmail}
              </span>
              <div className="mt-1 flex flex-wrap gap-1">
                {adminRoles.map((role) => (
                  <Badge key={role} variant="secondary" className="text-[10px]">
                    {role}
                  </Badge>
                ))}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={onEnterWorld}>
                <Compass />
                Vào Thế giới 3D
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onOpenShortcuts}>
                <Keyboard />
                Phím tắt
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive" onSelect={onLogout}>
                <LogOut />
                Đăng xuất
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
