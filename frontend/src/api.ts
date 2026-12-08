const rawBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:5117" : "");

// Removes a trailing slash if you accidentally type https://example.com/
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, "");

export function getApiBaseUrl(): string {
  if (!API_BASE_URL) {
    throw new Error(
      "Missing VITE_API_BASE_URL (or VITE_API_URL) environment variable."
    );
  }
  return API_BASE_URL;
}

export async function apiGet<T>(path: string): Promise<T> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const response = await fetch(`${getApiBaseUrl()}${normalizedPath}`);

  if (!response.ok) {
    throw new Error(`API request failed with status ${response.status}`);
  }

  return response.json() as Promise<T>;
}
