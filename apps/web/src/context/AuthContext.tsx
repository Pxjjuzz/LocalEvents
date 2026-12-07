import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { Theme, UserProfile } from "@led/shared";
import { api } from "../lib/api";
import type { MeResponse } from "../lib/types";

const THEME_KEY = "led-theme";

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  error: string | null;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  login: (identifier: string, password: string) => Promise<UserProfile>;
  signup: (input: {
    email: string;
    username: string;
    displayName: string;
    password: string;
  }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (user: UserProfile | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle("light", theme === "light");
  document.documentElement.style.colorScheme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private mode: the theme still applies for this session.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [theme, setThemeState] = useState<Theme>(readStoredTheme);

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: () => api<MeResponse>("/api/auth/me"),
    staleTime: Infinity,
    retry: false,
  });

  const user = meQuery.data?.user ?? null;

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const preference = meQuery.data?.user?.preferences.theme;
    if (!preference) return;
    setThemeState((current) => (current === preference ? current : preference));
  }, [meQuery.data?.user?.preferences.theme]);

  const setTheme = useCallback(
    (next: Theme) => {
      setThemeState(next);
      applyTheme(next);
      if (meQuery.data?.user) {
        void api("/api/me/preferences", { method: "PUT", body: { theme: next } }).then(() => {
          void queryClient.invalidateQueries({ queryKey: ["me"] });
        }).catch(() => {
          // A failed preference write must not block the visual theme.
        });
      }
    },
    [meQuery.data?.user, queryClient],
  );

  const login = useCallback(
    async (identifier: string, password: string) => {
      const result = await api<{ user: UserProfile }>("/api/auth/login", {
        method: "POST",
        body: { identifier, password },
      });
      queryClient.setQueryData<MeResponse>(["me"], (previous) => ({
        user: result.user,
        csrfToken: previous?.csrfToken ?? "",
      }));
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      return result.user;
    },
    [queryClient],
  );

  const signup = useCallback(
    async (input: { email: string; username: string; displayName: string; password: string }) => {
      const result = await api<{ user: UserProfile }>("/api/auth/signup", {
        method: "POST",
        body: input,
      });
      queryClient.setQueryData<MeResponse>(["me"], (previous) => ({
        user: result.user,
        csrfToken: previous?.csrfToken ?? "",
      }));
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      return result.user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" });
    queryClient.setQueryData<MeResponse>(["me"], (previous) => ({
      user: null,
      csrfToken: previous?.csrfToken ?? "",
    }));
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "me" && query.queryKey[0] !== "meta" });
  }, [queryClient]);

  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["me"] });
  }, [queryClient]);

  const setUser = useCallback(
    (next: UserProfile | null) => {
      queryClient.setQueryData<MeResponse>(["me"], (previous) => ({
        user: next,
        csrfToken: previous?.csrfToken ?? "",
      }));
    },
    [queryClient],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading: meQuery.isLoading,
      error: meQuery.isError ? "Could not load your session." : null,
      theme,
      setTheme,
      login,
      signup,
      logout,
      refresh,
      setUser,
    }),
    [user, meQuery.isLoading, meQuery.isError, theme, setTheme, login, signup, logout, refresh, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
