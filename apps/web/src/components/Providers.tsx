'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getSession, logout, setSession, Session } from '@/lib/api';
import { markAndroidAppFromUrl } from '@/lib/android';

export type Branding = {
  appName: string;
  clinicName: string;
  phone?: string | null;
  address?: string | null;
  printFooter?: string | null;
};

export const DEFAULT_BRANDING: Branding = {
  appName: 'DentalCare AI',
  clinicName: 'کلینیک دندان‌پزشکی دنتال‌کیر',
  phone: null,
  address: null,
  printFooter: null,
};

const BRANDING_KEY = 'dentalcare.branding';

type AuthCtx = {
  session: Session | null;
  ready: boolean;
  setSession: (s: Session | null) => void;
  logout: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  branding: Branding;
  updateBranding: (b: Partial<Branding>) => void;
};

const Ctx = createContext<AuthCtx>({
  session: null,
  ready: false,
  setSession: () => {},
  logout: () => {},
  theme: 'light',
  toggleTheme: () => {},
  branding: DEFAULT_BRANDING,
  updateBranding: () => {},
});

export function Providers({ children }: { children: React.ReactNode }) {
  const [session, setSess] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [branding, setBranding] = useState<Branding>(DEFAULT_BRANDING);

  useEffect(() => {
    markAndroidAppFromUrl();
    setSess(getSession());
    setReady(true);
    const saved = localStorage.getItem('dentalcare.theme');
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const t = (saved === 'dark' || (!saved && prefersDark) ? 'dark' : 'light') as 'light' | 'dark';
    setTheme(t);
    document.documentElement.classList.toggle('dark', t === 'dark');

    // برندینگ: ابتدا از کش محلی، سپس از سرور (عمومی، بدون نیاز به ورود)
    try {
      const cached = localStorage.getItem(BRANDING_KEY);
      if (cached) setBranding({ ...DEFAULT_BRANDING, ...JSON.parse(cached) });
    } catch {
      /* ignore */
    }
    api<Branding>('/organization/branding', { skipAuth: true })
      .then((b) => {
        const merged = { ...DEFAULT_BRANDING, ...b };
        setBranding(merged);
        try {
          localStorage.setItem(BRANDING_KEY, JSON.stringify(merged));
        } catch {
          /* ignore */
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    document.title = `${branding.appName} — ${branding.clinicName}`;
  }, [branding]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('dentalcare.theme', next);
      document.documentElement.classList.toggle('dark', next === 'dark');
      return next;
    });
  }, []);

  const update = useCallback((s: Session | null) => {
    setSession(s);
    setSess(s);
  }, []);

  const updateBranding = useCallback((b: Partial<Branding>) => {
    setBranding((prev) => {
      const next = { ...prev, ...b };
      try {
        localStorage.setItem(BRANDING_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  return (
    <Ctx.Provider
      value={{ session, ready, setSession: update, logout, theme, toggleTheme, branding, updateBranding }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);

/** Simple toast store */
type Toast = { id: number; message: string; kind: 'success' | 'error' | 'info' };
let toastListeners: ((t: Toast[]) => void)[] = [];
let toasts: Toast[] = [];
let seq = 0;

export function pushToast(message: string, kind: Toast['kind'] = 'info') {
  const t = { id: ++seq, message, kind };
  toasts = [...toasts, t];
  toastListeners.forEach((l) => l(toasts));
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    toastListeners.forEach((l) => l(toasts));
  }, 4200);
}

export function ToastHost() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => {
    toastListeners.push(setItems);
    return () => {
      toastListeners = toastListeners.filter((l) => l !== setItems);
    };
  }, []);
  return (
    <div className="fixed bottom-4 left-1/2 z-[100] flex -translate-x-1/2 flex-col gap-2 no-print">
      {items.map((t) => (
        <div
          key={t.id}
          className="card px-4 py-3 text-sm font-semibold shadow-lg"
          style={{
            borderColor: t.kind === 'success' ? '#16a34a' : t.kind === 'error' ? '#dc2626' : 'var(--border)',
            color: t.kind === 'success' ? '#16a34a' : t.kind === 'error' ? '#dc2626' : 'var(--text)',
          }}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
