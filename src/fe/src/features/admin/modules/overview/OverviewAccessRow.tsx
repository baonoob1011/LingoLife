import { useMemo } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { AdminSectionId } from "../../config/navigation";
import type {
  AdminPermissionDto,
  AdminRoleDto,
  AdminUserDto,
} from "../../types";
import {
  formatRelativeTime,
  formatStatusLabel,
  getInitials,
} from "../../utils/formatters";

export function OverviewAccessRow({
  roles,
  permissions,
  users,
  loading,
  onSelectSection,
}: {
  roles: AdminRoleDto[];
  permissions: AdminPermissionDto[];
  users: AdminUserDto[];
  loading: boolean;
  onSelectSection: (section: AdminSectionId) => void;
}) {
  const roleSummaries = useMemo(() => {
    const totalPerms = Math.max(1, permissions.length);
    return roles.map((role) => {
      const members = users.filter((u) => u.roles.includes(role.code)).length;
      const coverage = Math.round((role.permissions.length / totalPerms) * 100);
      return { ...role, members, coverage };
    });
  }, [roles, permissions.length, users]);

  const recentUsers = useMemo(
    () =>
      [...users]
        .sort((a, b) => {
          const aTime = new Date(a.lastLoginAt ?? a.createdAt).getTime();
          const bTime = new Date(b.lastLoginAt ?? b.createdAt).getTime();
          return bTime - aTime;
        })
        .slice(0, 5),
    [users],
  );

  return (
    <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card className="border-border bg-card shadow-xs ring-0">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-sm font-semibold">
            Roles and permission coverage
          </CardTitle>
          <CardDescription className="text-xs">
            Synced between PostgreSQL RBAC and AWS Cognito Groups
          </CardDescription>
          <CardAction>
            <Button
              variant="outline"
              size="xs"
              onClick={() => onSelectSection("roles")}
            >
              Manage roles
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {roleSummaries.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {loading ? "Loading roles..." : "No roles configured."}
            </p>
          ) : (
            <div className="flex flex-col gap-3.5">
              {roleSummaries.map((role, index) => (
                <div key={role.id} className="flex flex-col gap-1.5">
                  {index > 0 && <Separator />}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {role.name}
                      </span>
                      <Badge
                        variant="outline"
                        className="font-mono text-[10px]"
                      >
                        {role.code}
                      </Badge>
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {role.permissions.length}/{permissions.length} perms
                    </span>
                  </div>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-200"
                      style={{ width: `${role.coverage}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span className="truncate">
                      {role.description || "Custom access group"}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {role.members}{" "}
                      {role.members === 1 ? "account" : "accounts"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-border bg-card shadow-xs ring-0">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-sm font-semibold">
            Recent accounts
          </CardTitle>
          <CardDescription className="text-xs">
            Latest learner and administrator sign-ins
          </CardDescription>
          <CardAction>
            <Button
              variant="outline"
              size="xs"
              onClick={() => onSelectSection("users")}
            >
              All accounts
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {recentUsers.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {loading ? "Loading accounts..." : "No accounts registered yet."}
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {recentUsers.map((user, index) => (
                <li key={user.id} className="flex flex-col gap-3">
                  {index > 0 && <Separator />}
                  <div className="flex items-start gap-3">
                    <Avatar className="size-8">
                      <AvatarFallback className="bg-primary/12 text-xs font-semibold text-primary">
                        {getInitials(user.displayName, user.email)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-foreground">
                          {user.displayName ?? "Unnamed learner"}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                          <span
                            className={`size-1.5 rounded-full ${
                              user.status === "ACTIVE"
                                ? "bg-emerald-500"
                                : user.status === "SUSPENDED"
                                  ? "bg-destructive"
                                  : "bg-muted-foreground"
                            }`}
                            aria-hidden="true"
                          />
                          {formatStatusLabel(user.status)}
                        </span>
                      </div>
                      <span className="truncate text-xs text-muted-foreground">
                        {user.email}
                      </span>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span>{formatRelativeTime(user.lastLoginAt)}</span>
                        <div className="flex flex-wrap gap-1">
                          {user.roles.map((r) => (
                            <Badge
                              key={r}
                              variant="secondary"
                              className="text-[10px]"
                            >
                              {r}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
