import axios from "axios";

export const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

export const TOKEN_KEY = "token";
export const USER_KEY = "user";

export function getApiRouteUrl(routeUrl: string) {
  const apiOrigin = new URL(API_BASE_URL, window.location.origin).origin;
  return new URL(routeUrl, apiOrigin).toString();
}

export function getStoredToken() {
  if (typeof window === "undefined") return null;
  return (
    window.localStorage.getItem(TOKEN_KEY) ??
    window.sessionStorage.getItem(TOKEN_KEY)
  );
}

/**
 * Simpan sesi. `remember` = true memakai localStorage (tetap setelah browser
 * ditutup); false memakai sessionStorage (habis saat tab ditutup).
 */
export function storeSession(
  token: string,
  user: unknown,
  remember = true,
) {
  if (typeof window === "undefined") return;
  const target = remember ? window.localStorage : window.sessionStorage;
  const stale = remember ? window.sessionStorage : window.localStorage;
  stale.removeItem(TOKEN_KEY);
  stale.removeItem(USER_KEY);
  target.setItem(TOKEN_KEY, token);
  target.setItem(USER_KEY, JSON.stringify(user));
}

/** Simpan cache user di storage yang sedang menyimpan sesi. */
export function storeUser(user: unknown) {
  if (typeof window === "undefined") return;
  const storage = window.localStorage.getItem(TOKEN_KEY)
    ? window.localStorage
    : window.sessionStorage;
  storage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(USER_KEY);
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      clearSession();
      if (
        typeof window !== "undefined" &&
        window.location.pathname !== "/login"
      ) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  },
);

/** Ambil pesan error dari response backend, dengan fallback yang ramah. */
export function apiErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: string } | undefined;
    if (data?.error) return data.error;
  }
  return fallback;
}

export default api;
