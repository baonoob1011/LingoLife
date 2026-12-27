import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { ApiError } from "../../infrastructure/apiClient";
import { useAuthStore } from "../auth";
import { loadWorldBuildings, type BuildingDto } from "../world";
import { adminService } from "./adminService";
import type {
  AdminDashboardDto,
  AdminPermissionDto,
  AdminRoleDto,
  AdminUserDto,
  UserStatus,
} from "./types";
import "./admin.css";

type AdminTab = "overview" | "users" | "roles" | "buildings";

function formatError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.errors.length > 0) {
      return err.errors.map((e) => `${e.field}: ${e.message}`).join(" • ");
    }
    return err.message;
  }
  return err instanceof Error ? err.message : "Failed to load admin data.";
}

function formatDateTime(value: string | null): string {
  if (!value) return "Never";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

function statusBadgeClass(status: UserStatus): string {
  if (status === "ACTIVE") return "admin-badge admin-badge--active";
  if (status === "SUSPENDED") return "admin-badge admin-badge--suspended";
  return "admin-badge admin-badge--other";
}

export function AdminDashboard() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const openCharacterSetup = useAuthStore((s) => s.openCharacterSetup);
  const logout = useAuthStore((s) => s.logout);

  const [tab, setTab] = useState<AdminTab>("overview");
  const [summary, setSummary] = useState<AdminDashboardDto | null>(null);
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [roles, setRoles] = useState<AdminRoleDto[]>([]);
  const [permissions, setPermissions] = useState<AdminPermissionDto[]>([]);
  const [buildings, setBuildings] = useState<BuildingDto[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState<number | null>(null);
  const [busyRoleId, setBusyRoleId] = useState<number | null>(null);
  const [savingRole, setSavingRole] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Role CRUD form state
  const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
  const [roleCode, setRoleCode] = useState("");
  const [roleName, setRoleName] = useState("");
  const [roleDescription, setRoleDescription] = useState("");
  const [roleActive, setRoleActive] = useState(true);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dashboardData, userList, roleList, permissionList, buildingList] =
        await Promise.all([
          adminService.getDashboard(),
          adminService.listUsers(),
          adminService.listRoles(),
          adminService.listPermissions(),
          loadWorldBuildings(),
        ]);
      setSummary(dashboardData);
      setUsers(userList);
      setRoles(roleList);
      setPermissions(permissionList);
      setBuildings(buildingList);
    } catch (err) {
      setError(formatError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const activeRoles = useMemo(() => roles.filter((r) => r.active), [roles]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(query) ||
        (u.displayName ?? "").toLowerCase().includes(query) ||
        u.roles.some((r) => r.toLowerCase().includes(query)),
    );
  }, [users, search]);

  function resetRoleForm() {
    setEditingRoleId(null);
    setRoleCode("");
    setRoleName("");
    setRoleDescription("");
    setRoleActive(true);
    setSelectedPermissions([]);
  }

  function startEditRole(role: AdminRoleDto) {
    setEditingRoleId(role.id);
    setRoleCode(role.code);
    setRoleName(role.name);
    setRoleDescription(role.description ?? "");
    setRoleActive(role.active);
    setSelectedPermissions(role.permissions);
    setError("");
    setNotice("");
  }

  function togglePermissionSelection(code: string) {
    setSelectedPermissions((prev) =>
      prev.includes(code)
        ? prev.filter((item) => item !== code)
        : [...prev, code],
    );
  }

  async function handleRoleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (savingRole) return;
    setSavingRole(true);
    setError("");
    setNotice("");
    try {
      if (editingRoleId === null) {
        const created = await adminService.createRole({
          code: roleCode.trim().toUpperCase(),
          name: roleName.trim(),
          description: roleDescription.trim(),
          permissionCodes: selectedPermissions,
        });
        setRoles((prev) => [...prev, created]);
        setNotice(
          `Created role "${created.code}" in PostgreSQL and AWS Cognito Groups.`,
        );
      } else {
        const updated = await adminService.updateRole(editingRoleId, {
          name: roleName.trim(),
          description: roleDescription.trim(),
          active: roleActive,
          permissionCodes: selectedPermissions,
        });
        setRoles((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
        setNotice(
          `Updated role "${updated.code}" in PostgreSQL and AWS Cognito Groups.`,
        );
      }
      resetRoleForm();
    } catch (err) {
      setError(formatError(err));
    } finally {
      setSavingRole(false);
    }
  }

  async function handleDeleteRole(role: AdminRoleDto) {
    if (busyRoleId !== null || role.systemRole) return;
    setBusyRoleId(role.id);
    setError("");
    setNotice("");
    try {
      await adminService.deleteRole(role.id);
      setRoles((prev) => prev.filter((item) => item.id !== role.id));
      if (editingRoleId === role.id) {
        resetRoleForm();
      }
      setNotice(
        `Deleted role "${role.code}" from PostgreSQL and AWS Cognito Groups.`,
      );
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusyRoleId(null);
    }
  }

  async function handleToggleStatus(user: AdminUserDto) {
    if (busyUserId !== null) return;
    const nextStatus: UserStatus =
      user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setBusyUserId(user.id);
    setError("");
    setNotice("");
    try {
      const updated = await adminService.updateUserStatus(user.id, nextStatus);
      setUsers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      const nextSummary = await adminService.getDashboard();
      setSummary(nextSummary);
      setNotice(`Updated ${updated.email} status to ${updated.status}.`);
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleToggleUserRole(user: AdminUserDto, code: string) {
    if (busyUserId !== null) return;
    const hasRole = user.roles.includes(code);
    const nextRoles = hasRole
      ? user.roles.filter((r) => r !== code)
      : [...user.roles, code];

    if (nextRoles.length === 0) {
      setError("Each user must keep at least one assigned role.");
      return;
    }

    setBusyUserId(user.id);
    setError("");
    setNotice("");
    try {
      const updated = await adminService.updateUserRoles(user.id, nextRoles);
      setUsers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      const nextSummary = await adminService.getDashboard();
      setSummary(nextSummary);
      setNotice(
        `Synced roles & Cognito Groups for ${updated.email}: ${updated.roles.join(", ")}.`,
      );
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusyUserId(null);
    }
  }

  const editingRole =
    editingRoleId === null
      ? null
      : (roles.find((r) => r.id === editingRoleId) ?? null);

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="admin-brand">
          <div className="admin-brand-badge" aria-hidden="true">
            AD
          </div>
          <div>
            <h1 className="admin-title">LifeLingo Admin Console</h1>
            <p className="admin-subtitle">
              Signed in as {bootstrap?.email ?? "Administrator"}
            </p>
          </div>
        </div>
        <div className="admin-header-actions">
          <button
            type="button"
            className="admin-btn"
            disabled={loading}
            onClick={() => void loadAll()}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          <button
            type="button"
            className="admin-btn admin-btn--primary"
            onClick={openCharacterSetup}
          >
            Enter 3D World
          </button>
          <button
            type="button"
            className="admin-btn admin-btn--danger"
            onClick={() => void logout()}
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="admin-main">
        <nav className="admin-tabs" aria-label="Admin sections">
          <button
            type="button"
            className={`admin-tab ${tab === "overview" ? "admin-tab--active" : ""}`}
            onClick={() => setTab("overview")}
          >
            Overview
          </button>
          <button
            type="button"
            className={`admin-tab ${tab === "users" ? "admin-tab--active" : ""}`}
            onClick={() => setTab("users")}
          >
            Users &amp; Roles ({users.length})
          </button>
          <button
            type="button"
            className={`admin-tab ${tab === "roles" ? "admin-tab--active" : ""}`}
            onClick={() => setTab("roles")}
          >
            Roles &amp; Cognito Groups ({roles.length})
          </button>
          <button
            type="button"
            className={`admin-tab ${tab === "buildings" ? "admin-tab--active" : ""}`}
            onClick={() => setTab("buildings")}
          >
            World Buildings ({buildings.length})
          </button>
        </nav>

        {error && (
          <div className="admin-alert admin-alert--error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="admin-alert admin-alert--success" role="status">
            {notice}
          </div>
        )}

        {tab === "overview" && (
          <>
            <section className="admin-stats-grid" aria-label="Platform metrics">
              <article className="admin-stat-card">
                <span className="admin-stat-label">Total Users</span>
                <span className="admin-stat-value">
                  {summary?.totalUsers ?? "—"}
                </span>
              </article>
              <article className="admin-stat-card">
                <span className="admin-stat-label">Active Users</span>
                <span className="admin-stat-value">
                  {summary?.activeUsers ?? "—"}
                </span>
              </article>
              <article className="admin-stat-card">
                <span className="admin-stat-label">Suspended Users</span>
                <span className="admin-stat-value">
                  {summary?.suspendedUsers ?? "—"}
                </span>
              </article>
              <article className="admin-stat-card">
                <span className="admin-stat-label">Active Admins</span>
                <span className="admin-stat-value">
                  {summary?.adminUsers ?? "—"}
                </span>
              </article>
              <article className="admin-stat-card">
                <span className="admin-stat-label">World Buildings</span>
                <span className="admin-stat-value">
                  {summary?.totalBuildings ?? "—"}
                </span>
              </article>
              <article className="admin-stat-card">
                <span className="admin-stat-label">3D Avatars</span>
                <span className="admin-stat-value">
                  {summary?.totalAvatars ?? "—"}
                </span>
              </article>
            </section>

            <section className="admin-panel">
              <div className="admin-panel-head">
                <h2 className="admin-panel-title">Quick Actions</h2>
              </div>
              <div className="admin-row-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn--primary"
                  onClick={() => setTab("users")}
                >
                  Manage Users &amp; Roles
                </button>
                <button
                  type="button"
                  className="admin-btn"
                  onClick={() => setTab("roles")}
                >
                  Manage Roles &amp; Cognito Groups
                </button>
                <button
                  type="button"
                  className="admin-btn"
                  onClick={() => setTab("buildings")}
                >
                  Inspect World Buildings
                </button>
                <button
                  type="button"
                  className="admin-btn"
                  onClick={openCharacterSetup}
                >
                  Switch to Player Mode
                </button>
              </div>
            </section>
          </>
        )}

        {tab === "users" && (
          <section className="admin-panel">
            <div className="admin-panel-head">
              <h2 className="admin-panel-title">
                Registered Accounts (Synced with Cognito Groups)
              </h2>
              <input
                type="search"
                className="admin-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by email, name, or role..."
                aria-label="Filter users"
              />
            </div>

            {filteredUsers.length === 0 ? (
              <p className="admin-empty">
                {loading
                  ? "Loading user accounts..."
                  : "No user accounts matched your filter."}
              </p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Account</th>
                      <th>Roles / Cognito Groups</th>
                      <th>Status</th>
                      <th>Last Login</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((user) => {
                      const isSelf = bootstrap?.userId === user.id;
                      const isBusy = busyUserId === user.id;
                      return (
                        <tr key={user.id}>
                          <td>#{user.id}</td>
                          <td>
                            <div>
                              <strong>{user.displayName ?? "—"}</strong>
                            </div>
                            <div className="admin-subtitle">{user.email}</div>
                          </td>
                          <td>
                            <div className="admin-badges">
                              {activeRoles.map((role) => {
                                const assigned = user.roles.includes(role.code);
                                return (
                                  <button
                                    key={role.code}
                                    type="button"
                                    className={`admin-role-toggle ${
                                      assigned ? "admin-role-toggle--on" : ""
                                    }`}
                                    disabled={isBusy}
                                    title={
                                      assigned
                                        ? `Remove ${role.code} role & Cognito group`
                                        : `Assign ${role.code} role & Cognito group`
                                    }
                                    onClick={() =>
                                      void handleToggleUserRole(user, role.code)
                                    }
                                  >
                                    {assigned ? "✓ " : "+ "}
                                    {role.code}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td>
                            <span className={statusBadgeClass(user.status)}>
                              {user.status}
                            </span>
                          </td>
                          <td>{formatDateTime(user.lastLoginAt)}</td>
                          <td>
                            <div className="admin-row-actions">
                              <button
                                type="button"
                                className="admin-btn admin-btn--sm"
                                disabled={isBusy || isSelf}
                                onClick={() => void handleToggleStatus(user)}
                              >
                                {user.status === "ACTIVE"
                                  ? "Suspend"
                                  : "Activate"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {tab === "roles" && (
          <>
            <section className="admin-panel">
              <div className="admin-panel-head">
                <h2 className="admin-panel-title">
                  {editingRoleId === null
                    ? "Create Role & Cognito Group"
                    : `Edit Role: ${roleCode}`}
                </h2>
                {editingRoleId !== null && (
                  <button
                    type="button"
                    className="admin-btn admin-btn--sm"
                    onClick={resetRoleForm}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <form onSubmit={handleRoleFormSubmit}>
                <div className="admin-form-grid">
                  <div className="admin-field">
                    <label className="admin-label" htmlFor="role-code">
                      Role Code / Cognito Group Name
                    </label>
                    <input
                      id="role-code"
                      className="admin-input"
                      type="text"
                      value={roleCode}
                      onChange={(e) =>
                        setRoleCode(e.target.value.toUpperCase())
                      }
                      placeholder="e.g. MODERATOR"
                      pattern="^[A-Za-z0-9_-]{2,40}$"
                      disabled={editingRoleId !== null}
                      required
                    />
                  </div>
                  <div className="admin-field">
                    <label className="admin-label" htmlFor="role-name">
                      Display Name
                    </label>
                    <input
                      id="role-name"
                      className="admin-input"
                      type="text"
                      value={roleName}
                      onChange={(e) => setRoleName(e.target.value)}
                      placeholder="e.g. Content Moderator"
                      maxLength={80}
                      required
                    />
                  </div>
                  <div className="admin-field">
                    <label className="admin-label" htmlFor="role-desc">
                      Description (synced to Cognito)
                    </label>
                    <input
                      id="role-desc"
                      className="admin-input"
                      type="text"
                      value={roleDescription}
                      onChange={(e) => setRoleDescription(e.target.value)}
                      placeholder="Short role description"
                      maxLength={255}
                    />
                  </div>
                </div>

                {editingRoleId !== null && !editingRole?.systemRole && (
                  <div style={{ marginTop: 12 }}>
                    <label className="admin-perm-item">
                      <input
                        type="checkbox"
                        checked={roleActive}
                        onChange={(e) => setRoleActive(e.target.checked)}
                      />
                      <span>Active role</span>
                    </label>
                  </div>
                )}

                {permissions.length > 0 && (
                  <div className="admin-field" style={{ marginTop: 14 }}>
                    <span className="admin-label">Permissions</span>
                    <div className="admin-perm-grid">
                      {permissions.map((perm) => (
                        <label key={perm.code} className="admin-perm-item">
                          <input
                            type="checkbox"
                            checked={selectedPermissions.includes(perm.code)}
                            onChange={() =>
                              togglePermissionSelection(perm.code)
                            }
                          />
                          <span>{perm.code}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="admin-row-actions" style={{ marginTop: 16 }}>
                  <button
                    type="submit"
                    className="admin-btn admin-btn--primary"
                    disabled={savingRole}
                  >
                    {savingRole
                      ? "Syncing with Cognito & DB..."
                      : editingRoleId === null
                        ? "Create Role + Cognito Group"
                        : "Save Role Changes"}
                  </button>
                </div>
              </form>
            </section>

            <section className="admin-panel">
              <div className="admin-panel-head">
                <h2 className="admin-panel-title">
                  Existing Roles &amp; Cognito Groups
                </h2>
              </div>
              {roles.length === 0 ? (
                <p className="admin-empty">
                  {loading ? "Loading roles..." : "No roles found."}
                </p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Group / Code</th>
                        <th>Name</th>
                        <th>Type</th>
                        <th>Permissions</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {roles.map((role) => (
                        <tr key={role.id}>
                          <td>
                            <code>{role.code}</code>
                          </td>
                          <td>
                            <div>
                              <strong>{role.name}</strong>
                            </div>
                            {role.description && (
                              <div className="admin-subtitle">
                                {role.description}
                              </div>
                            )}
                          </td>
                          <td>
                            <span
                              className={`admin-badge ${
                                role.systemRole
                                  ? "admin-badge--admin"
                                  : "admin-badge--player"
                              }`}
                            >
                              {role.systemRole ? "SYSTEM" : "CUSTOM"}
                            </span>
                          </td>
                          <td>
                            <div className="admin-badges">
                              {role.permissions.length === 0 ? (
                                <span className="admin-subtitle">None</span>
                              ) : (
                                role.permissions.map((perm) => (
                                  <span
                                    key={perm}
                                    className="admin-badge admin-badge--other"
                                  >
                                    {perm}
                                  </span>
                                ))
                              )}
                            </div>
                          </td>
                          <td>
                            <span
                              className={
                                role.active
                                  ? "admin-badge admin-badge--active"
                                  : "admin-badge admin-badge--suspended"
                              }
                            >
                              {role.active ? "ACTIVE" : "INACTIVE"}
                            </span>
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button
                                type="button"
                                className="admin-btn admin-btn--sm"
                                onClick={() => startEditRole(role)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="admin-btn admin-btn--sm admin-btn--danger"
                                disabled={
                                  role.systemRole || busyRoleId === role.id
                                }
                                title={
                                  role.systemRole
                                    ? "System roles cannot be deleted"
                                    : "Delete role from DB and Cognito Groups"
                                }
                                onClick={() => void handleDeleteRole(role)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {tab === "buildings" && (
          <section className="admin-panel">
            <div className="admin-panel-head">
              <h2 className="admin-panel-title">World Building Catalog</h2>
            </div>
            {buildings.length === 0 ? (
              <p className="admin-empty">
                {loading
                  ? "Loading building catalog..."
                  : "No active buildings found."}
              </p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Display Name</th>
                      <th>Type</th>
                      <th>Zone</th>
                      <th>Entrances</th>
                      <th>Coordinates (X, Z)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {buildings.map((building) => (
                      <tr key={building.code}>
                        <td>
                          <code>{building.code}</code>
                        </td>
                        <td>{building.displayName}</td>
                        <td>{building.buildingTypeCode}</td>
                        <td>{building.zoneCode}</td>
                        <td>{building.entrances.length}</td>
                        <td>
                          {building.posX.toFixed(1)}, {building.posZ.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
