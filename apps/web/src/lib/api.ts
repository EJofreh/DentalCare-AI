'use client';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

export type Session = {
  accessToken: string;
  refreshToken: string;
  user: any;
};

const LS_KEY = 'dentalcare.session';

export function getSession(): Session | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function setSession(s: Session | null) {
  if (typeof window === 'undefined') return;
  if (s) localStorage.setItem(LS_KEY, JSON.stringify(s));
  else localStorage.removeItem(LS_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function tryRefresh(): Promise<boolean> {
  const s = getSession();
  if (!s?.refreshToken) return false;
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: s.refreshToken }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user });
    return true;
  } catch {
    return false;
  }
}

export async function api<T = any>(
  path: string,
  options: { method?: string; body?: any; query?: Record<string, any>; skipAuth?: boolean } = {},
): Promise<T> {
  const { method = 'GET', body, query, skipAuth } = options;
  let url = `${API_URL}${path}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
    }
    const qs = params.toString();
    if (qs) url += (url.includes('?') ? '&' : '?') + qs;
  }

  const doFetch = () => {
    const s = getSession();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (!skipAuth && s?.accessToken) headers.Authorization = `Bearer ${s.accessToken}`;
    return fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  };

  let res = await doFetch();
  if (res.status === 401 && !skipAuth) {
    const refreshed = await tryRefresh();
    if (refreshed) res = await doFetch();
    else {
      setSession(null);
      if (typeof window !== 'undefined' && !location.pathname.startsWith('/login')) {
        location.href = '/login';
      }
    }
  }

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }

  if (!res.ok) {
    const message =
      typeof data?.message === 'string'
        ? data.message
        : Array.isArray(data?.message)
          ? data.message[0]
          : `خطای ${res.status}`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

export function logout() {
  setSession(null);
  if (typeof window !== 'undefined') location.href = '/login';
}
