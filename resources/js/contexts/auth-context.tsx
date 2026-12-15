"use client";

import * as React from "react";

import api, {
  clearSession,
  getStoredToken,
  storeSession,
  storeUser,
} from "@/lib/api";
import type { AuthResponse, User } from "@/types";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  loginWithToken: (token: string) => Promise<User>;
  logout: () => void;
  updateUser: (user: User) => void;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(true);

  const loadUser = React.useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get<{ user: User }>("/auth/me");
      setUser(data.user);
      storeUser(data.user);
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = React.useCallback(
    async (email: string, password: string, remember = true) => {
      const { data } = await api.post<AuthResponse>("/auth/login", {
        email,
        password,
        remember,
      });
      storeSession(data.token, data.user, remember);
      setUser(data.user);
      return data.user;
    },
    [],
  );

  const register = React.useCallback(
    async (name: string, email: string, password: string) => {
      const { data } = await api.post<AuthResponse>("/auth/register", {
        name,
        email,
        password,
      });
      storeSession(data.token, data.user);
      setUser(data.user);
      return data.user;
    },
    [],
  );

  // Dipakai setelah callback OAuth Gitea: backend sudah bikin JWT-nya,
  // tinggal simpan token terus ambil profil user via /auth/me.
  const loginWithToken = React.useCallback(async (token: string) => {
    window.localStorage.setItem("token", token);
    const { data } = await api.get<{ user: User }>("/auth/me");
    storeUser(data.user);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = React.useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  const updateUser = React.useCallback((updated: User) => {
    setUser(updated);
    storeUser(updated);
  }, []);

  const value = React.useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      loginWithToken,
      logout,
      updateUser,
    }),
    [user, loading, login, register, loginWithToken, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth harus dipakai di dalam AuthProvider");
  }
  return context;
}
