'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/components/Providers';
import { Card, CardTitle, Spinner, EmptyState, Badge } from '@/components/ui';
import { Icon } from '@/components/icons';
import { faMoneyShort, faNum, faTime, APPOINTMENT_STATUSES, TOOTH_CONDITIONS } from '@/lib/format';

type Dash = {
  patientCount: number;
  todayAppointments: number;
  pendingAppointments: number;
  monthRevenue: number;
  openInvoices: number;
  lowStockCount: number;
  treatmentByStatus: { status: string; count: number }[];
  topServices: { name: string; revenue: number; count: number }[];
  revenueLast7Days: { date: string; total: number }[];
  latestPatients: any[];
  upcomingAppointments: any[];
};

export default function DashboardPage() {
  const { session } = useAuth();
  const [data, setData] = useState<Dash | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<Dash>('/reports/dashboard')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <Card className="text-sm text-red-600">{error}</Card>;
  if (!data) return <Spinner />;

  const maxRevenue = Math.max(...data.revenueLast7Days.map((d) => d.total), 1);
  const maxService = Math.max(...data.topServices.map((s) => s.revenue), 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold">داشبورد مدیریتی</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            خوش آمدید {session?.user?.firstName} — مرور کلی عملکرد کلینیک
          </p>
        </div>
        <Link href="/appointments" className="btn btn-primary">
          <Icon name="plus" size={15} /> نوبت جدید
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card flex items-start gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: '#0d94881a', color: '#0d9488' }}>
            <Icon name="users" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>کل بیماران</div>
            <div className="tnum text-xl font-extrabold">{faNum(data.patientCount)}</div>
          </div>
        </div>
        <div className="card flex items-start gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: '#0284c71a', color: '#0284c7' }}>
            <Icon name="calendar" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>نوبت‌های امروز</div>
            <div className="tnum text-xl font-extrabold">{faNum(data.todayAppointments)}</div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>{faNum(data.pendingAppointments)} در انتظار تأیید</div>
          </div>
        </div>
        <div className="card flex items-start gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: '#16a34a1a', color: '#16a34a' }}>
            <Icon name="money" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>دریافتی ماه جاری</div>
            <div className="tnum text-lg font-extrabold">{faMoneyShort(data.monthRevenue)}</div>
          </div>
        </div>
        <div className="card flex items-start gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: '#d977061a', color: '#d97706' }}>
            <Icon name="box" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>هشدارها</div>
            <div className="tnum text-xl font-extrabold">{faNum(data.lowStockCount)}</div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>{faNum(data.openInvoices)} فاکتور باز</div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle
            action={
              <Link href="/reports" className="text-xs font-bold" style={{ color: 'var(--primary)' }}>
                گزارش کامل ←
              </Link>
            }
          >
            دریافتی ۷ روز اخیر
          </CardTitle>
          <div className="flex h-40 items-end gap-2">
            {data.revenueLast7Days.map((d) => (
              <div key={d.date} className="group flex flex-1 flex-col items-center gap-1">
                <div className="text-[9px] font-bold opacity-0 transition group-hover:opacity-100" style={{ color: 'var(--primary)' }}>
                  {d.total > 0 ? faMoneyShort(d.total) : ''}
                </div>
                <div
                  className="w-full rounded-t-md transition-all"
                  style={{
                    height: `${Math.max(4, (d.total / maxRevenue) * 130)}px`,
                    background: d.total > 0 ? 'var(--primary)' : 'var(--border)',
                  }}
                />
                <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                  {new Date(d.date).toLocaleDateString('fa-IR', { weekday: 'short' })}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardTitle>نوبت‌های امروز</CardTitle>
          <div className="space-y-2">
            {data.upcomingAppointments.length === 0 && <EmptyState title="امروز نوبتی ثبت نشده" />}
            {data.upcomingAppointments.slice(0, 6).map((a: any) => {
              const st = APPOINTMENT_STATUSES[a.status] || APPOINTMENT_STATUSES.PENDING;
              return (
                <div key={a.id} className="flex items-center gap-2 rounded-xl p-2" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                  <div className="tnum text-xs font-extrabold" style={{ color: 'var(--primary)' }}>
                    {faTime(a.startAt)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold">
                      {a.patient.firstName} {a.patient.lastName}
                    </div>
                    <div className="truncate text-[10px]" style={{ color: 'var(--muted)' }}>
                      {a.dentist.user.firstName} {a.dentist.user.lastName} {a.reason ? `— ${a.reason}` : ''}
                    </div>
                  </div>
                  <Badge label={st.label} color={st.color} bg={st.bg} />
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>خدمات پردرآمد</CardTitle>
          <div className="space-y-2">
            {data.topServices.length === 0 && <EmptyState title="داده‌ای ثبت نشده" />}
            {data.topServices.map((s, i) => (
              <div key={i}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold">{s.name}</span>
                  <span className="tnum" style={{ color: 'var(--muted)' }}>
                    {faMoneyShort(s.revenue)} ({faNum(s.count)})
                  </span>
                </div>
                <div className="h-2 rounded-full" style={{ background: 'color-mix(in srgb, var(--border) 60%, transparent)' }}>
                  <div className="h-2 rounded-full" style={{ width: `${(s.revenue / maxService) * 100}%`, background: 'var(--primary)' }} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardTitle
            action={
              <Link href="/patients" className="text-xs font-bold" style={{ color: 'var(--primary)' }}>
                همه بیماران ←
              </Link>
            }
          >
            آخرین بیماران ثبت‌شده
          </CardTitle>
          <div className="space-y-2">
            {data.latestPatients.map((p: any) => (
              <Link
                key={p.id}
                href={`/patients/${p.id}`}
                className="flex items-center gap-2 rounded-xl p-2 transition hover:opacity-80"
                style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-extrabold text-white" style={{ background: 'var(--primary)' }}>
                  {p.firstName?.charAt(0)}
                  {p.lastName?.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold">
                    {p.firstName} {p.lastName}
                  </div>
                  <div className="tnum truncate text-[10px]" dir="ltr" style={{ color: 'var(--muted)' }}>
                    {p.code} · {p.phone}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <CardTitle>وضعیت درمان‌ها</CardTitle>
        <div className="flex flex-wrap gap-3">
          {data.treatmentByStatus.map((t) => {
            const label =
              t.status === 'PLANNED' ? 'برنامه‌ریزی‌شده'
              : t.status === 'APPROVED' ? 'تأییدشده'
              : t.status === 'IN_PROGRESS' ? 'در حال انجام'
              : t.status === 'COMPLETED' ? 'تکمیل‌شده'
              : 'لغوشده';
            const color = TOOTH_CONDITIONS.HEALTHY.color;
            return (
              <div key={t.status} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold" style={{ background: 'color-mix(in srgb, var(--border) 35%, transparent)' }}>
                <span className="h-2 w-2 rounded-full" style={{ background: t.status === 'COMPLETED' ? '#16a34a' : t.status === 'IN_PROGRESS' ? '#d97706' : 'var(--muted)' }} />
                {label}
                <span className="tnum" style={{ color: 'var(--muted)' }}>{faNum(t.count)}</span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
