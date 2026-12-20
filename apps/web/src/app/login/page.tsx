'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth, pushToast } from '@/components/Providers';
import { Field } from '@/components/ui';
import { Icon } from '@/components/icons';
import { isAndroidApp, markAndroidAppFromUrl, openAndroidServerSettings } from '@/lib/android';

const DEMO_ACCOUNTS = [
  { email: 'admin@dentalcare.ir', label: 'مدیر سازمان' },
  { email: 'doctor@dentalcare.ir', label: 'دندان‌پزشک' },
  { email: 'reception@dentalcare.ir', label: 'منشی' },
  { email: 'accountant@dentalcare.ir', label: 'حسابدار' },
];

export default function LoginPage() {
  const { session, ready, setSession, branding } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('admin@dentalcare.ir');
  const [password, setPassword] = useState('123456');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [androidApp, setAndroidApp] = useState(false);

  useEffect(() => {
    markAndroidAppFromUrl();
    setAndroidApp(isAndroidApp());
  }, []);

  useEffect(() => {
    if (ready && session) router.replace('/dashboard');
  }, [ready, session, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const path = mode === 'login' ? '/auth/login' : '/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : { email, password, firstName, lastName, phone, gender: 'FEMALE' };
      const data = await api(path, { method: 'POST', body, skipAuth: true });
      setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user });
      pushToast(mode === 'login' ? 'خوش آمدید' : 'حساب شما ساخته شد', 'success');
      router.replace('/dashboard');
    } catch (err: any) {
      setError(err.message || 'خطا در ورود');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl text-2xl text-white" style={{ background: 'var(--primary)' }}>
            🦷
          </div>
          <h1 className="text-xl font-extrabold">{branding.appName}</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
            {branding.clinicName}
          </p>
          {branding.phone && (
            <p className="tnum mt-0.5 text-[11px]" dir="ltr" style={{ color: 'var(--muted)' }}>
              {branding.phone}
            </p>
          )}
        </div>

        <div className="card p-6">
          <div className="mb-4 flex gap-1 rounded-xl p-1" style={{ background: 'color-mix(in srgb, var(--border) 45%, transparent)' }}>
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className="flex-1 rounded-lg py-2 text-xs font-bold transition"
                style={
                  mode === m
                    ? { background: 'var(--surface)', color: 'var(--primary)' }
                    : { color: 'var(--muted)' }
                }
              >
                {m === 'login' ? 'ورود' : 'ثبت‌نام بیمار'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-3">
            {mode === 'register' && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="نام">
                  <input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                </Field>
                <Field label="نام خانوادگی">
                  <input className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                </Field>
              </div>
            )}
            <Field label="ایمیل">
              <input
                className="input"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
              />
            </Field>
            {mode === 'register' && (
              <Field label="شماره موبایل" hint="مثال: 09121234567">
                <input
                  className="input tnum"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  pattern="09[0-9]{9}"
                  required
                />
              </Field>
            )}
            <Field label="رمز عبور">
              <input
                className="input"
                type="password"
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </Field>

            {error && (
              <div className="rounded-lg px-3 py-2 text-xs font-bold text-red-600" style={{ background: '#fee2e2' }}>
                {error}
              </div>
            )}

            <button className="btn btn-primary w-full" disabled={loading}>
              {loading ? 'در حال ورود…' : mode === 'login' ? 'ورود به سامانه' : 'ثبت‌نام و ورود'}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-4 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
              <div className="mb-2 text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                حساب‌های نمونه (رمز: 123456)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((a) => (
                  <button
                    key={a.email}
                    type="button"
                    className="btn btn-outline !py-1.5 !text-xs"
                    onClick={() => {
                      setEmail(a.email);
                      setPassword('123456');
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {androidApp && (
          <button
            type="button"
            onClick={openAndroidServerSettings}
            className="mt-3 w-full rounded-xl border px-3 py-2.5 text-xs font-bold transition"
            style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
          >
            تغییر آدرس سرور برنامه
          </button>
        )}

        <p className="mt-4 flex items-center justify-center gap-1 text-center text-[11px]" style={{ color: 'var(--muted)' }}>
          <Icon name="check" size={13} /> داده‌های شما با نقش‌بندی دقیق و ثبت فعالیت (Audit) محافظت می‌شود
        </p>
      </div>
    </div>
  );
}
