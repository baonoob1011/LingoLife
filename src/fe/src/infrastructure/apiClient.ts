const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export interface FieldErrorDetail {
  field: string;

  message: string;
}

export interface ApiEnvelope<T> {
  success: boolean;

  code: string;

  message: string;

  data: T;

  errors?: FieldErrorDetail[];
}

export class ApiError extends Error {
  readonly status: number;

  readonly code: string;

  readonly errors: FieldErrorDetail[];

  constructor(
    message: string,
    status: number,
    code = "REQUEST_FAILED",
    errors: FieldErrorDetail[] = [],
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

let inMemoryAccessToken: string | null = null;
let refreshHandler: (() => Promise<string | null>) | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function registerRefreshHandler(
  handler: () => Promise<string | null>,
): void {
  refreshHandler = handler;
}

export function resolveApiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export function resolveWsUrl(wsPath: string, ticket: string): string {
  const base = API_BASE
    ? API_BASE.replace(/^http/, "ws")
    : `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}`;
  return `${base}${wsPath}?ticket=${encodeURIComponent(ticket)}`;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {},
): Promise<T> {
  const { skipAuthRefresh, headers: rawHeaders, ...rest } = options;
  const headers = new Headers(rawHeaders);
  if (!headers.has("Content-Type") && rest.body) {
    headers.set("Content-Type", "application/json");
  }
  if (inMemoryAccessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${inMemoryAccessToken}`);
  }

  let response = await fetch(resolveApiUrl(path), {
    ...rest,
    headers,
    credentials: "include",
  });

  if (response.status === 401 && !skipAuthRefresh && refreshHandler) {
    const nextToken = await refreshHandler();
    if (nextToken) {
      headers.set("Authorization", `Bearer ${nextToken}`);
      response = await fetch(resolveApiUrl(path), {
        ...rest,
        headers,
        credentials: "include",
      });
    }
  }

  const text = await response.text();
  let envelope: ApiEnvelope<T> | null = null;
  if (text) {
    try {
      envelope = JSON.parse(text) as ApiEnvelope<T>;
    } catch {
      envelope = null;
    }
  }

  if (!response.ok || (envelope && !envelope.success)) {
    throw new ApiError(
      envelope?.message || `Request failed (${response.status})`,
      response.status,
      envelope?.code || "HTTP_ERROR",
      envelope?.errors || [],
    );
  }

  return envelope ? envelope.data : (undefined as T);
}
