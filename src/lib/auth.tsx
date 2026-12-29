"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, onUnauthorized, refreshAccessToken, setAccessToken } from "@/lib/api";
import type { AuthResponse, User } from "@/lib/types";

type AuthState =
  | { status: "loading"; user: null }
  | { status: "authenticated"; user: User }
  | { status: "unauthenticated"; user: null };

type AuthContextValue = AuthState & {
  login: (input: { email: string; password: string }) => Promise<User>;
  signup: (input: {
    name: string;
    email: string;
    password: string;
    /** the first account is created in this currency */
    currencyId: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ status: "loading", user: null });

  // On load: the access token is gone (memory only), so try the refresh cookie,
  // then ask who we are.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refreshAccessToken();
        const { user } = await api<{ user: User }>("/auth/me");
        if (!cancelled) setState({ status: "authenticated", user });
      } catch {
        setAccessToken(null);
        if (!cancelled) setState({ status: "unauthenticated", user: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // session expired mid-use (refresh token revoked or timed out)
  useEffect(
    () =>
      onUnauthorized(() => {
        queryClient.clear();
        setState({ status: "unauthenticated", user: null });
      }),
    [queryClient],
  );

  const authenticate = useCallback(
    async (path: "/auth/login" | "/auth/signup", body: Record<string, string>) => {
      const { user, accessToken } = await api<AuthResponse>(path, {
        method: "POST",
        body,
        auth: false,
      });
      setAccessToken(accessToken);
      queryClient.clear();
      setState({ status: "authenticated", user });
      return user;
    },
    [queryClient],
  );

  const login = useCallback<AuthContextValue["login"]>(
    ({ email, password }) => authenticate("/auth/login", { email, password }),
    [authenticate],
  );

  const signup = useCallback<AuthContextValue["signup"]>(
    ({ name, email, password, currencyId }) =>
      authenticate("/auth/signup", { name, email, password, currencyId }),
    [authenticate],
  );

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST", auth: false });
    } finally {
      setAccessToken(null);
      queryClient.clear();
      setState({ status: "unauthenticated", user: null });
    }
  }, [queryClient]);

  const value = useMemo(
    () => ({ ...state, login, signup, logout }),
    [state, login, signup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
