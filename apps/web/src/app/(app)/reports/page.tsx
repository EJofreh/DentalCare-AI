'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { pushToast } from '@/components/Providers';
import { Card, CardTitle, Spinner, EmptyState, Badge, Tabs } from '@/components/ui';
import { Icon } from '@/components/icons';
import { faDate, faMoney, faMoneyShort, faNum } from '@/lib/format';
import { PrintHeader, PrintFooter, PrintButton } from '@/components/Print';

export default function ReportsPage() {
  const [view, setView] = useState<'revenue' | 'dentists' | 'noshow'>('revenue');
  const [revenue, setRevenue] = useState<any>(null);
  const [dentists, setDentists] = useState<any[]>([]);
  const [noshow, setNoshow] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api<any>('/reports/revenue'),
      api<any[]>('/reports/dentists'),
      api<any>('/reports/no-show').catch(() => null),
    ])
      .then(([r, d, n]) => {
        setRevenue(r);
        setDentists(d);
        setNoshow(n);
        setError('');
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;
  if (error) return <Card className="text-sm text-red-600">{error}</Card>;

  const days = revenue?.days || [];
  const maxDay = Math.max(1, ...days.map((d: any) => d.income));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">گزارش‌ها و تحلیل‌ها</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            همه اعداد از دیتابیس واقعی محاسبه می‌شوند · بازه: ۳۰ روز اخیر
          </p>
        </div>
        <div className="no-print">
          <PrintButton label="پرینت / ذخیره گزارش" />
        </div>
      </div>

      <div className="print-area">
        <PrintHeader
          section={view === 'revenue' ? 'گزارش درآمد و هزینه' : view === 'dentists' ? 'گزارش عملکرد پزشکان' : 'گزارش نوبت‌های ازدست‌رفته'}
        />

      <Tabs
        tabs={[
          { id: 'revenue', label: 'درآمد و هزینه' },
          { id: 'dentists', label: 'عملکرد پزشکان' },
          { id: 'noshow', label: 'نوبت‌های ازدست‌رفته' },
        ]}
        active={view}
        onChange={(v) => setView(v as any)}
      />

      {view === 'revenue' && revenue && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="card p-4">
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>دریافتی</div>
              <div className="tnum mt-1 text-lg font-extrabold" style={{ color: '#16a34a' }}>{faMoneyShort(revenue.totalIncome)}</div>
            </div>
            <div className="card p-4">
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>هزینه‌ها</div>
              <div className="tnum mt-1 text-lg font-extrabold" style={{ color: '#dc2626' }}>{faMoneyShort(revenue.totalExpense)}</div>
            </div>
            <div className="card p-4">
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>سود خالص</div>
              <div className="tnum mt-1 text-lg font-extrabold" style={{ color: 'var(--primary)' }}>{faMoneyShort(revenue.totalIncome - revenue.totalExpense)}</div>
            </div>
            <div className="card p-4">
              <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>میانگین روزانه</div>
              <div className="tnum mt-1 text-lg font-extrabold">{faMoneyShort(Math.round(revenue.totalIncome / 30))}</div>
            </div>
          </div>

          <Card>
            <CardTitle>روند دریافتی روزانه (۳۰ روز)</CardTitle>
            {days.length === 0 ? (
              <EmptyState title="داده‌ای در این بازه نیست" />
            ) : (
              <div className="flex h-48 items-end gap-[3px]">
                {days.map((d: any) => (
                  <div key={d.date} className="group relative flex-1" title={`${faDate(d.date)} — ${faMoney(d.income)}`}>
                    <div
                      className="w-full rounded-t transition-all"
                      style={{
                        height: `${Math.max(3, (d.income / maxDay) * 160)}px`,
                        background: d.income > 0 ? 'var(--primary)' : 'color-mix(in srgb, var(--border) 60%, transparent)',
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
            <div className="tnum mt-2 flex justify-between text-[10px]" style={{ color: 'var(--muted)' }}>
              <span>{days.length ? faDate(days[0].date) : ''}</span>
              <span>{days.length ? faDate(days[days.length - 1].date) : ''}</span>
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardTitle>صورتحساب‌ها بر اساس وضعیت</CardTitle>
              <table className="w-full text-xs">
                <tbody>
                  {(revenue.invoicesByStatus || []).map((r: any) => (
                    <tr key={r.status} className="border-t" style={{ borderColor: 'var(--border)' }}>
                      <td className="p-2 font-bold">{r.status}</td>
                      <td className="tnum p-2">{faNum(r._count)} فاکتور</td>
                      <td className="tnum p-2 text-left">{faMoney(r._sum?.total ?? 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Card>
              <CardTitle>بیماران جدید</CardTitle>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl p-3" style={{ background: 'color-mix(in srgb, var(--primary) 10%, transparent)' }}>
                  <div className="tnum text-2xl font-extrabold" style={{ color: 'var(--primary)' }}>{faNum(revenue.newPatients)}</div>
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>بیمار در ۳۰ روز</div>
                </div>
                <div className="rounded-xl p-3" style={{ background: 'color-mix(in srgb, var(--border) 40%, transparent)' }}>
                  <div className="tnum text-2xl font-extrabold">{faNum(revenue.totalPatients)}</div>
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>کل بیماران</div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {view === 'dentists' && (
        <Card className="!p-0 overflow-hidden">
          {dentists.length === 0 ? (
            <EmptyState title="داده‌ای برای پزشکان نیست" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-right text-xs" style={{ color: 'var(--muted)', background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                    <th className="p-3 font-bold">پزشک</th>
                    <th className="p-3 font-bold">تعداد نوبت</th>
                    <th className="p-3 font-bold">درمان تکمیل‌شده</th>
                    <th className="p-3 font-bold">فروش</th>
                    <th className="p-3 font-bold">نرخ عدم حضور</th>
                  </tr>
                </thead>
                <tbody>
                  {dentists.map((d, idx) => (
                    <tr key={idx} className="border-t" style={{ borderColor: 'var(--border)' }}>
                      <td className="p-3 text-xs font-bold">{d.name}</td>
                      <td className="tnum p-3 text-xs">{faNum(d.appointments)}</td>
                      <td className="tnum p-3 text-xs">{faNum(d.completedTreatments)}</td>
                      <td className="tnum p-3 text-xs font-extrabold" style={{ color: 'var(--primary)' }}>{faMoney(d.revenue)}</td>
                      <td className="p-3">
                        <Badge
                          label={`${faNum(d.noShowRate)}٪`}
                          color={d.noShowRate > 20 ? '#dc2626' : d.noShowRate > 10 ? '#d97706' : '#16a34a'}
                          bg={d.noShowRate > 20 ? '#fee2e2' : d.noShowRate > 10 ? '#fef3c7' : '#dcfce7'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {view === 'noshow' && noshow && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardTitle>نوبت‌های ازدست‌رفته ۳۰ روز اخیر</CardTitle>
            {!noshow.rows?.length ? (
              <EmptyState title="نوبت ازدست‌رفته‌ای نیست" hint="همه بیماران سر وقت رسیده‌اند 🎉" />
            ) : (
              <div className="space-y-2">
                {noshow.rows.map((r: any) => (
                  <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl p-2.5 text-xs" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                    <span className="tnum font-bold" style={{ color: 'var(--primary)' }}>{faDate(r.startAt)}</span>
                    <span className="min-w-0 flex-1 font-bold">{r.patient.firstName} {r.patient.lastName}</span>
                    <span style={{ color: 'var(--muted)' }}>{r.dentist.user.firstName} {r.dentist.user.lastName}</span>
                    <Badge label={r.status === 'NO_SHOW' ? 'عدم حضور' : 'لغو'} color={r.status === 'NO_SHOW' ? '#dc2626' : '#64748b'} bg={r.status === 'NO_SHOW' ? '#fee2e2' : '#e2e8f0'} />
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <CardTitle>خلاصه</CardTitle>
            <div className="space-y-3 text-center">
              <div className="rounded-xl p-3" style={{ background: '#fee2e2' }}>
                <div className="tnum text-2xl font-extrabold" style={{ color: '#dc2626' }}>{faNum(noshow.count)}</div>
                <div className="text-[11px] font-bold" style={{ color: '#b91c1c' }}>نوبت ازدست‌رفته</div>
              </div>
              <div className="rounded-xl p-3" style={{ background: 'color-mix(in srgb, var(--border) 40%, transparent)' }}>
                <div className="tnum text-2xl font-extrabold" style={{ color: 'var(--primary)' }}>{faNum(noshow.total)}</div>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>کل نوبت‌ها</div>
              </div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                نرخ عدم حضور: <b style={{ color: 'var(--primary)' }}>{faNum(noshow.rate)}٪</b>
              </div>
            </div>
          </Card>
        </div>
      )}
        <PrintFooter />
      </div>
    </div>
  );
}
