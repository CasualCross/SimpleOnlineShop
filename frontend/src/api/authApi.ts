import { getApiBaseUrl } from "../api";

const TOKEN_KEY = "simple_online_shop_token_v1";
const USER_KEY = "simple_online_shop_user_v1";

export interface AuthUser {
  userId: string;
  displayName: string;
  email: string;
  role: string;
}

export interface AuthResponse extends AuthUser {
  token: string;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getAuthToken(): string {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function getStoredUser(): AuthUser | null {
  try {
    if (!getAuthToken()) return null;
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(auth: AuthResponse): void {
  localStorage.setItem(TOKEN_KEY, auth.token);
  const user: AuthUser = {
    userId: auth.userId,
    displayName: auth.displayName,
    email: auth.email,
    role: auth.role,
  };
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const response = await fetch(`${getApiBaseUrl()}${normalizedPath}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    const validationError =
      errorBody?.errors && typeof errorBody.errors === "object"
        ? Object.values(errorBody.errors)
            .flat()
            .find((v) => typeof v === "string")
        : undefined;
    throw new ApiError(
      errorBody?.message ||
        validationError ||
        errorBody?.title ||
        `Request failed (${response.status})`,
      response.status
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function registerAccount(payload: {
  displayName: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginAccount(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const me = await apiFetch<{
    id: string;
    displayName: string;
    email: string;
    role: string;
  }>("/api/auth/me");

  return {
    userId: me.id,
    displayName: me.displayName,
    email: me.email,
    role: me.role,
  };
}
