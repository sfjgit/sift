// File: AuthProvider.tsx
// Path: src/features/auth/AuthProvider.tsx
//
// Session = GET /auth/me (the API client refreshes once on 401). The payload
// carries the permission map, so show/hide checks need no extra request.
//
// The last known session is also kept in localStorage so a reload paints from
// it immediately and revalidates behind, instead of showing a full-page loader
// for a whole round trip (AppShell gates every route on isLoading).
//
// Why that is safe: the permission map is already client-side and is only ever
// used to show or hide controls — every endpoint re-checks on the server, so a
// tampered cache reveals buttons that then 403. A session rejected by the
// server clears the cache and redirects. The window of risk is a user seeing
// their OWN stale data for one frame before the revalidation lands.

'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/lib/api/endpoints';
import { purgeQueryCache } from '@/lib/query/persist';
import { onSessionExpired } from '@/lib/api/client';
import type { SessionUser } from '@/types/org';
import type { ApiError } from '@/lib/api/client';

const SESSION_KEY = 'sift-session-v1';

function readCachedSession(): SessionUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

function writeCachedSession(user: SessionUser | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (user) window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // storage full or blocked — the session still works, it just will not
    // survive a reload without a round trip
  }
}

interface AuthContextValue {
  user: SessionUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  /** true after a 401 that couldn't be refreshed — the gate redirects with a notice */
  expired: boolean;
  login: (email: string, password: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [expired, setExpired] = useState(false);

  const reload = useCallback(async () => {
    try {
      const me = await authApi.me();
      setUser(me);
      writeCachedSession(me);
      setExpired(false);
    } catch (err) {
      // Only the server rejecting us ends the session. A network blip or a 5xx
      // must NOT sign out someone we already painted from cache.
      const status = (err as ApiError)?.status;
      if (status === 401 || status === 403) {
        setUser(null);
        writeCachedSession(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // paint the last known session with no network, then revalidate behind
    const cached = readCachedSession();
    if (cached) {
      setUser(cached);
      setIsLoading(false);
    }
    void reload();
  }, [reload]);

  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(
    () =>
      onSessionExpired(() => {
        if (userRef.current) setExpired(true);
        setUser(null);
        writeCachedSession(null);
        qc.clear();
        void purgeQueryCache();
      }),
    [qc]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const u = await authApi.login(email, password);
      qc.clear();
      await purgeQueryCache();
      setUser(u);
      writeCachedSession(u);
      setExpired(false);
      return u;
    },
    [qc]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      writeCachedSession(null);
      qc.clear();
      await purgeQueryCache();
    }
  }, [qc]);

  const value = useMemo(
    () => ({ user, isLoading, isAuthenticated: !!user, expired, login, logout, reload }),
    [user, isLoading, expired, login, logout, reload]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
