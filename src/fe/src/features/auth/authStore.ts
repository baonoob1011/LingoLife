import { create } from "zustand";
import {
  ApiError,
  isAbortError,
  isTransientNetworkError,
  registerRefreshHandler,
  setAccessToken,
} from "../../infrastructure/apiClient";
import { authService } from "./authService";
import type {
  AvatarDto,
  CosmeticItemDto,
  PlayerBootstrapDto,
  PlayerCharacterDto,
  PlayerProfileDto,
  PlayerSettingsDto,
  SavePlayerCharacterPayload,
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

export type AuthSessionStatus =
  "initializing" | "authenticated" | "unauthenticated";

export type LogoutStatus = "idle" | "pending" | "error";

export const ADMIN_ROLE_CODE = "ADMIN";
export const ADMIN_DASHBOARD_PERMISSION = "ADMIN_DASHBOARD_READ";

const SESSION_RESTORE_ERROR =
  "Could not restore your session. Check your connection or sign-in configuration and retry.";

const LOGOUT_FAILED_ERROR =
  "Sign out could not be completed because the server could not revoke your session. Please retry.";

export function isAdminUser(bootstrap: PlayerBootstrapDto | null): boolean {
  if (!bootstrap) return false;
  return (
    (Array.isArray(bootstrap.permissions) &&
      bootstrap.permissions.includes(ADMIN_DASHBOARD_PERMISSION)) ||
    (Array.isArray(bootstrap.roles) &&
      bootstrap.roles.includes(ADMIN_ROLE_CODE))
  );
}

interface AuthState {
  status: AuthSessionStatus;

  initialized: boolean;

  authenticated: boolean;

  view: AuthView;

  pendingEmail: string;

  bootstrap: PlayerBootstrapDto | null;

  avatars: AvatarDto[];

  character: PlayerCharacterDto | null;

  cosmetics: CosmeticItemDto[];

  worldEnter: WorldEnterDto | null;

  sessionError: string | null;

  logoutStatus: LogoutStatus;

  logoutError: string | null;

  setView: (view: AuthView, email?: string) => void;

  initialize: () => Promise<void>;

  retryInitialize: () => Promise<void>;

  completeLogin: (accessToken: string) => Promise<void>;

  updateProfile: (payload: {
    characterName?: string;
    avatarId?: number;
    englishLevel?: PlayerProfileDto["englishLevel"];
    preferredLanguage?: string;
  }) => Promise<PlayerProfileDto>;

  updateSettings: (payload: PlayerSettingsDto) => Promise<PlayerSettingsDto>;

  saveCharacter: (
    payload: SavePlayerCharacterPayload,
  ) => Promise<PlayerCharacterDto>;

  enterWorld: () => Promise<WorldEnterDto>;

  leaveWorld: () => void;

  openAdminDashboard: () => void;

  openCharacterSetup: () => void;

  clearLogoutError: () => void;

  logout: () => Promise<boolean>;
}

type RefreshOutcome =
  | { status: "ok"; accessToken: string }
  | { status: "unauthorized" }
  | { status: "network_error"; error: unknown }
  | { status: "aborted" };

interface InflightRefresh {
  generation: number;
  controller: AbortController;
  promise: Promise<RefreshOutcome>;
}

let authGeneration = 0;
let inflightRefresh: InflightRefresh | null = null;
let inflightInitialize: Promise<void> | null = null;

function isUnauthorizedSessionError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

function resetToUnauthenticated(): void {
  setAccessToken(null);
  useAuthStore.setState({
    status: "unauthenticated",
    initialized: true,
    authenticated: false,
    bootstrap: null,
    avatars: [],
    worldEnter: null,
    pendingEmail: "",
    view: "login",
    sessionError: null,
    logoutStatus: "idle",
    logoutError: null,
  });
}

function abortInflightRefresh(): Promise<void> {
  const current = inflightRefresh;
  if (!current) return Promise.resolve();
  current.controller.abort();
  return current.promise.then(
    () => undefined,
    () => undefined,
  );
}

function runSilentRefresh(): Promise<RefreshOutcome> {
  if (inflightRefresh && inflightRefresh.generation === authGeneration) {
    return inflightRefresh.promise;
  }

  const generation = authGeneration;
  const controller = new AbortController();

  const promise: Promise<RefreshOutcome> = authService
    .refresh(controller.signal)
    .then((res): RefreshOutcome => {
      if (generation !== authGeneration || controller.signal.aborted) {
        return { status: "aborted" };
      }
      setAccessToken(res.accessToken);
      return { status: "ok", accessToken: res.accessToken };
    })
    .catch((error: unknown): RefreshOutcome => {
      if (
        generation !== authGeneration ||
        controller.signal.aborted ||
        isAbortError(error)
      ) {
        return { status: "aborted" };
      }
      if (isUnauthorizedSessionError(error)) {
        resetToUnauthenticated();
        return { status: "unauthorized" };
      }
      if (isTransientNetworkError(error)) {
        return { status: "network_error", error };
      }
      return { status: "network_error", error };
    })
    .finally(() => {
      if (inflightRefresh?.promise === promise) {
        inflightRefresh = null;
      }
    });

  inflightRefresh = { generation, controller, promise };
  return promise;
}

registerRefreshHandler(() =>
  runSilentRefresh().then((outcome) =>
    outcome.status === "ok" ? outcome.accessToken : null,
  ),
);

async function restoreSessionInternal(): Promise<void> {
  const generation = authGeneration;
  useAuthStore.setState({
    status: "initializing",
    initialized: false,
    sessionError: null,
  });

  const refreshOutcome = await runSilentRefresh();
  if (generation !== authGeneration || refreshOutcome.status === "aborted") {
    return;
  }
  if (refreshOutcome.status === "unauthorized") {
    return;
  }
  if (refreshOutcome.status === "network_error") {
    useAuthStore.setState({
      status: "initializing",
      initialized: false,
      sessionError: SESSION_RESTORE_ERROR,
    });
    return;
  }

  try {
    const bootstrap = await authService.getMe();
    if (generation !== authGeneration) return;
    const [avatars, character, cosmetics] = await Promise.all([
      authService.getAvatars(),
      authService.getCharacter().catch(() => null),
      authService.getCosmetics().catch(() => [] as CosmeticItemDto[]),
    ]);
    if (generation !== authGeneration) return;
    let worldEnter: WorldEnterDto | null = null;
    let nextView: AuthView = isAdminUser(bootstrap) ? "admin" : "character";
    if (!isAdminUser(bootstrap) && bootstrap.profile.characterConfigured) {
      try {
        worldEnter = await authService.enterWorld();
        if (generation !== authGeneration) return;
        nextView = "world";
      } catch {
        nextView = "character";
      }
    }
    useAuthStore.setState({
      status: "authenticated",
      initialized: true,
      authenticated: true,
      bootstrap,
      avatars,
      character,
      cosmetics,
      worldEnter,
      sessionError: null,
      logoutStatus: "idle",
      logoutError: null,
      view: nextView,
    });
  } catch (error: unknown) {
    if (generation !== authGeneration) return;
    if (isUnauthorizedSessionError(error)) {
      resetToUnauthenticated();
      return;
    }
    useAuthStore.setState({
      status: "initializing",
      initialized: false,
      sessionError: SESSION_RESTORE_ERROR,
    });
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: "initializing",
  initialized: false,
  authenticated: false,
  view: "login",
  pendingEmail: "",
  bootstrap: null,
  avatars: [],
  character: null,
  cosmetics: [],
  worldEnter: null,
  sessionError: null,
  logoutStatus: "idle",
  logoutError: null,

  setView: (view, email) =>
    set((state) => ({
      view,
      pendingEmail: email !== undefined ? email : state.pendingEmail,
    })),

  initialize: async () => {
    if (get().initialized) return;
    if (!inflightInitialize) {
      inflightInitialize = restoreSessionInternal().finally(() => {
        inflightInitialize = null;
      });
    }
    return inflightInitialize;
  },

  retryInitialize: async () => {
    if (inflightInitialize) return inflightInitialize;
    inflightInitialize = restoreSessionInternal().finally(() => {
      inflightInitialize = null;
    });
    return inflightInitialize;
  },

  completeLogin: async (accessToken: string) => {
    authGeneration += 1;
    const generation = authGeneration;
    await abortInflightRefresh();

    setAccessToken(accessToken);
    const bootstrap = await authService.getMe();
    if (generation !== authGeneration) return;
    const [avatars, character, cosmetics] = await Promise.all([
      authService.getAvatars(),
      authService.getCharacter().catch(() => null),
      authService.getCosmetics().catch(() => [] as CosmeticItemDto[]),
    ]);
    if (generation !== authGeneration) return;
    let worldEnter: WorldEnterDto | null = null;
    let nextView: AuthView = isAdminUser(bootstrap) ? "admin" : "character";
    if (!isAdminUser(bootstrap) && bootstrap.profile.characterConfigured) {
      try {
        worldEnter = await authService.enterWorld();
        if (generation !== authGeneration) return;
        nextView = "world";
      } catch {
        nextView = "character";
      }
    }

    set({
      status: "authenticated",
      initialized: true,
      authenticated: true,
      bootstrap,
      avatars,
      character,
      cosmetics,
      worldEnter,
      sessionError: null,
      logoutStatus: "idle",
      logoutError: null,
      view: nextView,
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

  saveCharacter: async (payload) => {
    const saved = await authService.saveCharacter(payload);
    set((state) => ({
      character: saved,
      bootstrap: state.bootstrap
        ? {
            ...state.bootstrap,
            profile: {
              ...state.bootstrap.profile,
              characterName: saved.displayName,
              avatar: saved.avatar ?? state.bootstrap.profile.avatar,
              characterConfigured: true,
            },
          }
        : null,
      worldEnter: state.worldEnter
        ? {
            ...state.worldEnter,
            characterName: saved.displayName,
            avatarCode: saved.avatar?.code ?? state.worldEnter.avatarCode,
            avatarModelUrl:
              saved.avatar?.modelUrl ?? state.worldEnter.avatarModelUrl,
          }
        : null,
    }));
    return saved;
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
    set({ worldEnter: null, view: "character" });
  },

  clearLogoutError: () => {
    set({ logoutStatus: "idle", logoutError: null });
  },

  logout: async () => {
    authGeneration += 1;
    set({ logoutStatus: "pending", logoutError: null });

    // Abort and wait for any in-flight refresh so a late refresh response with
    // Set-Cookie cannot arrive after logout and overwrite the cleared cookie.
    await abortInflightRefresh();

    try {
      await authService.logout();
      resetToUnauthenticated();
      return true;
    } catch {
      set({
        logoutStatus: "error",
        logoutError: LOGOUT_FAILED_ERROR,
      });
      return false;
    }
  },
}));

/** Reset internal singleton state — intended for automated tests only. */
export function resetAuthStoreForTest(): void {
  authGeneration += 1;
  if (inflightRefresh) {
    inflightRefresh.controller.abort();
    inflightRefresh = null;
  }
  inflightInitialize = null;
  setAccessToken(null);
  useAuthStore.setState({
    status: "initializing",
    initialized: false,
    authenticated: false,
    view: "login",
    pendingEmail: "",
    bootstrap: null,
    avatars: [],
    worldEnter: null,
    sessionError: null,
    logoutStatus: "idle",
    logoutError: null,
  });
}
