import type { UserStatus } from "../types";

export function getInitials(name: string | null, email: string): string {
  const source = (name && name.trim()) || email;
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function formatDateTime(value: string | null): string {
  if (!value) return "Chưa đăng nhập";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleString("vi-VN");
}

export function formatRelativeTime(value: string | null): string {
  if (!value) return "Chưa đăng nhập";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  const diffMs = Date.now() - parsed.getTime();
  if (diffMs < 60_000) return "Vừa xong";
  if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)} phút trước`;
  if (diffMs < 86_400_000) return `${Math.floor(diffMs / 3_600_000)} giờ trước`;
  return parsed.toLocaleDateString("vi-VN");
}

export function formatStatusLabel(status: UserStatus): string {
  if (status === "ACTIVE") return "Hoạt động";
  if (status === "SUSPENDED") return "Tạm khóa";
  if (status === "INACTIVE") return "Không hoạt động";
  return "Đã xóa";
}
