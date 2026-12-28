import { create } from "zustand";
import {
  registerRefreshHandler,
  setAccessToken,
} from "../../infrastructure/apiClient";
import { authService } from "./authService";
import type {
  AvatarDto,
  PlayerBootstrapDto,
  PlayerProfileDto,
  PlayerSettingsDto,
  WorldEnterDto,
} from "./types";

export type AuthView =
  | "login"
  | "register"
  | "verify-email"
  | "forgot-password"
  | "reset-password"
  | "character"
  | "admin"
  | "world";

export const ADMIN_ROLE_CODE = "ADMIN";
export const ADMIN_DASHBOARD_PERMISSION = "ADMIN_DASHBOARD_READ";

export function isAdminUser(bootstrap: PlayerBootstrapDto | null): boolean {
  if (!bootstrap) return false;
  return (
    bootstrap.permissions.includes(ADMIN_DASHBOARD_PERMISSION) ||
    bootstrap.roles.includes(ADMIN_ROLE_CODE)
  );
}

interface AuthState {
  initialized: boolean;

  authenticated: boolean;

  view: AuthView;

  pendingEmail: string;

  bootstrap: PlayerBootstrapDto | null;

  avatars: AvatarDto[];

  worldEnter: WorldEnterDto | null;

  setView: (view: AuthView, email?: string) => void;

  initialize: () => Promise<void>;

  completeLogin: (accessToken: string) => Promise<void>;

  updateProfile: (payload: {
    characterName?: string;
    avatarId?: number;
  }) => Promise<PlayerProfileDto>;

  updateSettings: (payload: PlayerSettingsDto) => Promise<PlayerSettingsDto>;

  enterWorld: () => Promise<WorldEnterDto>;

  leaveWorld: () => void;

  openAdminDashboard: () => void;

  openCharacterSetup: () => void;

  logout: () => Promise<void>;
}

let inflightRefresh: Promise<string | null> | null = null;

async function silentRefresh(): Promise<string | null> {
  if (!inflightRefresh) {
    inflightRefresh = authService
      .refresh()
      .then((res) => {
        setAccessToken(res.accessToken);
        return res.accessToken;
      })
      .catch(() => {
        setAccessToken(null);
        return null;
      })
      .finally(() => {
        inflightRefresh = null;
      });
  }
  return inflightRefresh;
}

registerRefreshHandler(silentRefresh);

export const useAuthStore = create<AuthState>((set, get) => ({
  initialized: false,
  authenticated: false,
  view: "login",
  pendingEmail: "",
  bootstrap: null,
  avatars: [],
  worldEnter: null,

  setView: (view, email) =>
    set((state) => ({
      view,
      pendingEmail: email !== undefined ? email : state.pendingEmail,
    })),

  initialize: async () => {
    if (get().initialized) return;
    const token = await silentRefresh();
    if (!token) {
      set({ initialized: true, authenticated: false, view: "login" });
      return;
    }
    try {
      const bootstrap = await authService.getMe();
      const avatars = await authService.getAvatars();
      set({
        initialized: true,
        authenticated: true,
        bootstrap,
        avatars,
        view: isAdminUser(bootstrap) ? "admin" : "character",
      });
    } catch {
      setAccessToken(null);
      set({ initialized: true, authenticated: false, view: "login" });
    }
  },

  completeLogin: async (accessToken: string) => {
    setAccessToken(accessToken);
    const bootstrap = await authService.getMe();
    const avatars = await authService.getAvatars();
    set({
      initialized: true,
      authenticated: true,
      bootstrap,
      avatars,
      view: isAdminUser(bootstrap) ? "admin" : "character",
    });
  },

  updateProfile: async (payload) => {
    const updated = await authService.updateProfile(payload);
    set((state) => ({
      bootstrap: state.bootstrap
        ? { ...state.bootstrap, profile: updated }
        : null,
    }));
    return updated;
  },

  updateSettings: async (payload) => {
    const updated = await authService.updateSettings(payload);
    set((state) => ({
      bootstrap: state.bootstrap
        ? { ...state.bootstrap, settings: updated }
        : null,
    }));
    return updated;
  },

  enterWorld: async () => {
    const worldEnter = await authService.enterWorld();
    set({ worldEnter, view: "world" });
    return worldEnter;
  },

  leaveWorld: () => {
    set((state) => ({
      worldEnter: null,
      view: isAdminUser(state.bootstrap) ? "admin" : "character",
    }));
  },

  openAdminDashboard: () => {
    set((state) => ({
      view: isAdminUser(state.bootstrap) ? "admin" : "character",
    }));
  },

  openCharacterSetup: () => {
    set({ view: "character" });
  },

  logout: async () => {
    try {
      await authService.logout();
    } catch {
      // Clear local session even if backend logout fails.
    }
    setAccessToken(null);
    set({
      authenticated: false,
      bootstrap: null,
      worldEnter: null,
      view: "login",
    });
  },
}));
