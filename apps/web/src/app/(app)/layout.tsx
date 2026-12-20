'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/Providers';
import { Spinner } from '@/components/ui';
import { Icon, IconName } from '@/components/icons';
import { ROLE_LABELS, initials } from '@/lib/format';
import { isAndroidApp, openAndroidServerSettings } from '@/lib/android';

type NavItem = { href: string; label: string; icon: IconName; roles?: string[] };

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'داشبورد', icon: 'dashboard' },
  { href: '/patients', label: 'بیماران', icon: 'users', roles: ['ADMIN', 'MANAGER', 'DENTIST', 'RECEPTION', 'ACCOUNTANT', 'PATIENT'] },
  { href: '/appointments', label: 'نوبت‌دهی', icon: 'calendar' },
  { href: '/treatments', label: 'طرح درمان و درمان', icon: 'tooth' },
  { href: '/billing', label: 'مالی و فاکتور', icon: 'wallet' },
  { href: '/inventory', label: 'انبار', icon: 'box', roles: ['ADMIN', 'MANAGER', 'DENTIST', 'RECEPTION', 'ACCOUNTANT'] },
  { href: '/documents', label: 'اسناد پزشکی', icon: 'file' },
  { href: '/reports', label: 'گزارش‌ها', icon: 'chart', roles: ['ADMIN', 'MANAGER', 'DENTIST', 'ACCOUNTANT'] },
  { href: '/assistant', label: 'دستیار هوشمند', icon: 'spark', roles: ['ADMIN', 'MANAGER', 'DENTIST', 'ACCOUNTANT'] },
  { href: '/settings', label: 'تنظیمات و کاربران', icon: 'gear', roles: ['ADMIN', 'MANAGER'] },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { session, ready, logout, theme, toggleTheme, branding } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [androidApp, setAndroidApp] = useState(false);

  useEffect(() => {
    setAndroidApp(isAndroidApp());
  }, []);

  useEffect(() => {
    if (ready && !session) router.replace('/login');
  }, [ready, session, router]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  if (!ready || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="در حال بررسی نشست…" />
      </div>
    );
  }

  const user = session.user || {};
  const role = user.role || 'PATIENT';
  const nav = NAV.filter((n) => !n.roles || n.roles.includes(role));

  const SidebarContent = (
    <nav className="flex h-full flex-col gap-1 p-3">
      <div className="mb-4 flex items-center gap-2 px-2 pt-1">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl text-lg text-white" style={{ background: 'var(--primary)' }}>
          🦷
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold leading-tight" title={branding.appName}>{branding.appName}</div>
          <div className="truncate text-[10px]" style={{ color: 'var(--muted)' }} title={branding.clinicName}>
            {branding.clinicName}
          </div>
        </div>
      </div>

      {nav.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + '/');
        return (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-bold transition"
            style={
              active
                ? { background: 'color-mix(in srgb, var(--primary) 14%, transparent)', color: 'var(--primary)' }
                : { color: 'var(--muted)' }
            }
          >
            <Icon name={item.icon} size={17} />
            {item.label}
          </Link>
        );
      })}

      <div className="mt-auto space-y-1 pt-3">
        <div className="mx-2 mb-2 rounded-xl p-3" style={{ background: 'color-mix(in srgb, var(--primary) 10%, transparent)' }}>
          <div className="flex items-center gap-2">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold text-white"
              style={{ background: 'var(--primary)' }}
            >
              {initials(user.firstName, user.lastName)}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">
                {user.firstName} {user.lastName}
              </div>
              <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                {ROLE_LABELS[role] || role}
              </div>
            </div>
          </div>
        </div>
        {androidApp && (
          <button
            onClick={openAndroidServerSettings}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-bold transition"
            style={{ color: 'var(--muted)' }}
          >
            <Icon name="gear" size={17} />
            تغییر سرور برنامه
          </button>
        )}
        <button onClick={logout} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-bold text-red-500 transition hover:bg-red-500/10">
          <Icon name="logout" size={17} />
          خروج
        </button>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-screen">
      {/* desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-60 shrink-0 border-l lg:block" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
        {SidebarContent}
      </aside>

      {/* mobile drawer */}
      {menuOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && setMenuOpen(false)}>
          <div className="absolute inset-0" style={{ background: 'rgba(15,23,42,.5)' }} />
          <aside className="absolute inset-y-0 right-0 w-64 border-l" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
            {SidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="no-print sticky top-0 z-30 flex items-center gap-3 border-b px-4 py-3 backdrop-blur"
          style={{ borderColor: 'var(--border)', background: 'color-mix(in srgb, var(--surface) 88%, transparent)' }}
        >
          <button className="btn btn-ghost !px-2 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="منو">
            ☰
          </button>
          <div className="hidden text-sm font-bold sm:block">{NAV.find((n) => pathname.startsWith(n.href))?.label || 'داشبورد'}</div>

          <div className="mx-auto flex-1 max-w-md">
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center" style={{ color: 'var(--muted)' }}>
                <Icon name="search" size={15} />
              </span>
              <input
                className="input !py-2 !pr-9"
                placeholder="جست‌وجوی بیمار با نام، موبایل یا کد پرونده…"
                onFocus={() => router.push('/patients?focus=1')}
                readOnly
              />
            </div>
          </div>

          <button className="btn btn-ghost !px-2" onClick={toggleTheme} title="تغییر تم">
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
          </button>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
