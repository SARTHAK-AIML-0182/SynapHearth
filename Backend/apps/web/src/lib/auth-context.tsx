'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthUserProfile } from '@platform/types';
import { apiFetch, setAccessToken } from './api-client';

interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'error';
}

interface AuthContextValue {
  user: AuthUserProfile | null;
  loading: boolean;
  refreshUser: () => Promise<AuthUserProfile | null>;
  logout: () => Promise<void>;
  setSessionFromAuthResponse: (accessToken: string, user: AuthUserProfile) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUserProfile | null> => {
    try {
      const profile = await apiFetch<AuthUserProfile>('/auth/me');
      setUser(profile);
      return profile;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch<{ accessToken: string }>('/auth/refresh', {
          method: 'POST',
          skipAuthRetry: true,
        });
        setAccessToken(res.accessToken);
        await refreshUser();
      } catch {
        setAccessToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshUser]);

  const setSessionFromAuthResponse = useCallback(
    (accessToken: string, nextUser: AuthUserProfile) => {
      setAccessToken(accessToken);
      setUser(nextUser);
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        refreshUser,
        logout,
        setSessionFromAuthResponse,
        pushToast,
      }}
    >
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-xl border p-4 shadow-lg bg-white ${
              t.variant === 'error'
                ? 'border-red-300 bg-red-50 text-red-900'
                : t.variant === 'success'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 text-slate-900'
            }`}
          >
            <p className="text-sm font-semibold">{t.title}</p>
            {t.description ? <p className="mt-0.5 text-xs opacity-85">{t.description}</p> : null}
          </div>
        ))}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AppProviders');
  return ctx;
}
