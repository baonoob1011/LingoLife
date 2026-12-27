import { apiFetch } from "../../infrastructure/apiClient";
import type {
  AvatarDto,
  PlayerBootstrapDto,
  PlayerProfileDto,
  PlayerSettingsDto,
  RegisterResponse,
  TokenResponse,
  WorldEnterDto,
} from "./types";

export const authService = {
  register(payload: { email: string; password: string; displayName: string }) {
    return apiFetch<RegisterResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  verifyEmail(payload: { email: string; code: string }) {
    return apiFetch<void>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  resendVerification(email: string) {
    return apiFetch<void>("/api/auth/resend-verification", {
      method: "POST",
      body: JSON.stringify({ email }),
      skipAuthRefresh: true,
    });
  },

  login(payload: { identifier: string; password: string }) {
    return apiFetch<TokenResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  refresh() {
    return apiFetch<TokenResponse>("/api/auth/refresh", {
      method: "POST",
      skipAuthRefresh: true,
    });
  },

  logout() {
    return apiFetch<void>("/api/auth/logout", {
      method: "POST",
      skipAuthRefresh: true,
    });
  },

  forgotPassword(email: string) {
    return apiFetch<void>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
      skipAuthRefresh: true,
    });
  },

  resetPassword(payload: { email: string; code: string; newPassword: string }) {
    return apiFetch<void>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  getMe() {
    return apiFetch<PlayerBootstrapDto>("/api/auth/me", { method: "GET" });
  },

  getAvatars() {
    return apiFetch<AvatarDto[]>("/api/avatars", { method: "GET" });
  },

  updateProfile(payload: {
    characterName?: string;
    avatarId?: number;
    englishLevel?: PlayerProfileDto["englishLevel"];
    preferredLanguage?: string;
  }) {
    return apiFetch<PlayerProfileDto>("/api/player/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  updateSettings(payload: PlayerSettingsDto) {
    return apiFetch<PlayerSettingsDto>("/api/player/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  enterWorld() {
    return apiFetch<WorldEnterDto>("/api/world/enter", { method: "POST" });
  },
};
