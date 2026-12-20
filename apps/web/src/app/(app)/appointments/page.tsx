'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth, pushToast } from '@/components/Providers';
import { Card, CardTitle, Spinner, EmptyState, Modal, Field, Badge, Tabs, ConfirmButton } from '@/components/ui';
import { Icon } from '@/components/icons';
import { APPOINTMENT_STATUSES, faDate, faDateTime, faNum, faTime, dayName } from '@/lib/format';

const STATUS_FLOW = ['CONFIRMED', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];

function AppointmentsInner() {
  const { session } = useAuth();
  const params = useSearchParams();
  const role = session?.user?.role || 'RECEPTION';
  const canEdit = ['ADMIN', 'MANAGER', 'DENTIST', 'RECEPTION'].includes(role);

  const [view, setView] = useState<'day' | 'list' | 'waiting'>('day');
  const [day, setDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [dentists, setDentists] = useState<any[]>([]);
  const [chairs, setChairs] = useState<any[]>([]);
  const [waiting, setWaiting] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    patientId: params.get('patientId') || '',
    dentistId: '',
    chairId: '',
    date: new Date().toISOString().slice(0, 10),
    start: '10:00',
    duration: 30,
    reason: '',
    title: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const from = new Date(day + 'T00:00:00');
      const to = new Date(from.getTime() + 24 * 3600 * 1000);
      const [a, w] = await Promise.all([
        api<any[]>('/appointments', { query: { from: from.toISOString(), to: to.toISOString() } }),
        api<any[]>('/appointments/waiting-list').catch(() => []),
      ]);
      setRows(a);
      setWaiting(w);
      setError('');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [day]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    Promise.all([
      api<any>('/patients', { query: { limit: 100 } }),
      api<any[]>('/organization/dentists'),
      api<any[]>('/organization/chairs').catch(() => []),
    ])
      .then(([p, d, c]) => {
        setPatients(p.items || p);
        setDentists(d);
        setChairs(c);
      })
      .catch(() => undefined);
  }, []);

  async function create() {
    setSaving(true);
    try {
      const startAt = new Date(`${form.date}T${form.start}:00`);
      const endAt = new Date(startAt.getTime() + Number(form.duration) * 60000);
      await api('/appointments', {
        method: 'POST',
        body: {
          patientId: form.patientId,
          dentistId: form.dentistId,
          chairId: form.chairId || undefined,
          startAt: startAt.toISOString(),
          endAt: endAt.toISOString(),
          reason: form.reason || undefined,
          title: form.title || undefined,
        },
      });
      pushToast('نوبت ثبت شد', 'success');
      setShowCreate(false);
      setForm((f) => ({ ...f, patientId: '', reason: '', title: '' }));
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(id: string, status: string) {
    try {
      await api(`/appointments/${id}/status`, { method: 'PATCH', body: { status } });
      pushToast('وضعیت نوبت به‌روزرسانی شد', 'success');
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    }
  }

  async function reschedule(a: any) {
    const newDate = prompt(`زمان جدید نوبت ${a.patient.firstName} (مثال: ${day} 15:00):`, `${day} 15:00`);
    if (!newDate) return;
    try {
      const startAt = new Date(newDate.replace(' ', 'T') + ':00');
      const durationMs = new Date(a.endAt).getTime() - new Date(a.startAt).getTime();
      const endAt = new Date(startAt.getTime() + (durationMs > 0 ? durationMs : 30 * 60000));
      await api(`/appointments/${a.id}/reschedule`, { method: 'POST', body: { startAt: startAt.toISOString(), endAt: endAt.toISOString() } });
      pushToast('نوبت جابه‌جا شد', 'success');
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    }
  }

  async function remind(a: any) {
    try {
      const r = await api(`/appointments/${a.id}/remind`, { method: 'POST' });
      pushToast(`یادآوری پیامکی ثبت شد: ${r.message.slice(0, 40)}…`, 'success');
    } catch (e: any) {
      pushToast(e.message, 'error');
    }
  }

  async function addWaiting() {
    const p = prompt('کد پرونده یا نام بیمار را وارد کنید:');
    if (!p) return;
    const found = patients.find(
      (x: any) => x.code === p || `${x.firstName} ${x.lastName}`.includes(p) || x.phone === p,
    );
    if (!found) {
      pushToast('بیمار پیدا نشد', 'error');
      return;
    }
    try {
      await api('/appointments/waiting-list', { method: 'POST', body: { patientId: found.id, note: 'افزوده‌شده از لیست انتظار' } });
      pushToast('به لیست انتظار اضافه شد', 'success');
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    }
  }

  const dayRows = [...rows].sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">نوبت‌دهی و تقویم</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            {dayName(day)} {faDate(day)} · {faNum(rows.length)} نوبت
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && (
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
              <Icon name="plus" size={15} /> نوبت جدید
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs
          tabs={[
            { id: 'day', label: 'نمای روزانه' },
            { id: 'list', label: 'همه نوبت‌ها' },
            { id: 'waiting', label: `لیست انتظار (${waiting.length})` },
          ]}
          active={view}
          onChange={(v) => setView(v as any)}
        />
        {view === 'day' && (
          <div className="flex items-center gap-1">
            <button className="btn btn-outline !px-2 !py-1" onClick={() => { const d = new Date(day); d.setDate(d.getDate() - 1); setDay(d.toISOString().slice(0, 10)); }}>→</button>
            <input className="input !w-auto !py-1.5 !text-xs" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
            <button className="btn btn-outline !px-2 !py-1" onClick={() => { const d = new Date(day); d.setDate(d.getDate() + 1); setDay(d.toISOString().slice(0, 10)); }}>←</button>
            <button className="btn btn-ghost !py-1 !text-xs" onClick={() => setDay(new Date().toISOString().slice(0, 10))}>امروز</button>
          </div>
        )}
      </div>

      {loading ? (
        <Spinner />
      ) : error ? (
        <Card className="text-sm text-red-600">{error}</Card>
      ) : view === 'waiting' ? (
        <Card>
          <CardTitle action={canEdit ? <button className="btn btn-outline !py-1 !text-xs" onClick={addWaiting}>+ افزودن</button> : undefined}>
            لیست انتظار بیماران
          </CardTitle>
          {waiting.length === 0 ? (
            <EmptyState title="لیست انتظار خالی است" hint="بیمارانی که نوبت فوری ندارند اینجا ثبت می‌شوند" />
          ) : (
            <div className="space-y-2">
              {waiting.map((w) => (
                <div key={w.id} className="flex flex-wrap items-center gap-2 rounded-xl p-2.5" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold">
                      {w.patient.firstName} {w.patient.lastName}
                      <span className="tnum mr-2 text-[10px]" dir="ltr" style={{ color: 'var(--muted)' }}>{w.patient.phone}</span>
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                      {w.priority === 'HIGH' ? 'اولویت بالا' : w.priority === 'URGENT' ? 'اورژانس' : 'عادی'} · {faDate(w.createdAt)}
                      {w.note ? ` · ${w.note}` : ''}
                    </div>
                  </div>
                  {canEdit && (
                    <ConfirmButton
                      className="btn btn-outline !py-1 !text-xs"
                      confirmText="حل شد"
                      onConfirm={async () => {
                        try {
                          await api(`/appointments/waiting-list/${w.id}/resolve`, { method: 'PATCH' });
                          pushToast('از لیست انتظار حذف شد', 'success');
                          load();
                        } catch (e: any) {
                          pushToast(e.message, 'error');
                        }
                      }}
                    >
                      حل شد
                    </ConfirmButton>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : view === 'list' ? (
        <AllAppointments canEdit={canEdit} onStatus={setStatus} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardTitle>{dayName(day)} — نوبت‌های روز</CardTitle>
            {dayRows.length === 0 ? (
              <EmptyState
                title="برای این روز نوبتی ثبت نشده"
                hint="با دکمه «نوبت جدید» برای بیمار وقت بگیرید"
                action={canEdit ? <button className="btn btn-primary mt-2" onClick={() => setShowCreate(true)}>ثبت نوبت</button> : undefined}
              />
            ) : (
              <div className="space-y-2">
                {dayRows.map((a) => {
                  const st = APPOINTMENT_STATUSES[a.status] || APPOINTMENT_STATUSES.PENDING;
                  return (
                    <div key={a.id} className="flex flex-wrap items-center gap-2 rounded-xl p-3" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                      <div className="w-16 text-center">
                        <div className="tnum text-sm font-extrabold" style={{ color: 'var(--primary)' }}>{faTime(a.startAt)}</div>
                        <div className="tnum text-[10px]" style={{ color: 'var(--muted)' }}>{faTime(a.endAt)}</div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold">
                          {a.patient.firstName} {a.patient.lastName}
                          <span className="tnum mr-2 text-[10px]" dir="ltr" style={{ color: 'var(--muted)' }}>{a.patient.code}</span>
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                          {a.dentist.user.firstName} {a.dentist.user.lastName}
                          {a.chair ? ` · ${a.chair.name}` : ''}
                          {a.reason ? ` · ${a.reason}` : ''}
                        </div>
                      </div>
                      <Badge label={st.label} color={st.color} bg={st.bg} />
                      {canEdit && (
                        <div className="flex flex-wrap gap-1">
                          <select className="input !w-auto !py-1 !text-[11px]" value={a.status} onChange={(e) => setStatus(a.id, e.target.value)}>
                            {STATUS_FLOW.map((s) => (
                              <option key={s} value={s}>{APPOINTMENT_STATUSES[s].label}</option>
                            ))}
                          </select>
                          <button className="btn btn-ghost !px-2 !py-1 !text-[11px]" title="جابه‌جایی" onClick={() => reschedule(a)}>⏱</button>
                          {['MANAGER', 'RECEPTION'].includes(role) && (
                            <button className="btn btn-ghost !px-2 !py-1 !text-[11px]" title="یادآوری پیامکی" onClick={() => remind(a)}>📩</button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card>
            <CardTitle>خلاصه روز</CardTitle>
            <div className="grid grid-cols-2 gap-2 text-center">
              {['CONFIRMED', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'].map((s) => {
                const count = rows.filter((r) => r.status === s).length;
                const st = APPOINTMENT_STATUSES[s];
                return (
                  <div key={s} className="rounded-xl p-2" style={{ background: st.bg }}>
                    <div className="tnum text-lg font-extrabold" style={{ color: st.color }}>{faNum(count)}</div>
                    <div className="text-[10px] font-bold" style={{ color: st.color }}>{st.label}</div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 border-t pt-3 text-xs" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
              برای جلوگیری از تداخل، سیستم به‌صورت خودکار هم‌پوشانی زمانی پزشک و یونیت را بررسی می‌کند و در صورت تداخل خطای ۴۰۹ می‌دهد.
            </div>
          </Card>
        </div>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="ثبت نوبت جدید" wide>
        <div className="grid max-h-[70vh] grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2">
          <Field label="بیمار *">
            <select className="input" value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
              <option value="">— انتخاب بیمار —</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.firstName} {p.lastName} ({p.code})
                </option>
              ))}
            </select>
          </Field>
          <Field label="پزشک *">
            <select className="input" value={form.dentistId} onChange={(e) => setForm({ ...form, dentistId: e.target.value })}>
              <option value="">— انتخاب پزشک —</option>
              {dentists.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.user.firstName} {d.user.lastName} {d.specialty ? `(${d.specialty})` : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field label="یونیت (صندلی)">
            <select className="input" value={form.chairId} onChange={(e) => setForm({ ...form, chairId: e.target.value })}>
              <option value="">— خودکار —</option>
              {chairs.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="تاریخ *">
            <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="ساعت شروع *">
            <input className="input" type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
          </Field>
          <Field label="مدت (دقیقه)">
            <select className="input" value={form.duration} onChange={(e) => setForm({ ...form, duration: Number(e.target.value) })}>
              {[15, 20, 30, 45, 60, 90, 120].map((d) => (
                <option key={d} value={d}>{d} دقیقه</option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="دلیل مراجعه">
              <input className="input" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="مثلاً معاینه، عصب‌کشی…" />
            </Field>
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn btn-outline" onClick={() => setShowCreate(false)}>انصراف</button>
          <button className="btn btn-primary" onClick={create} disabled={saving || !form.patientId || !form.dentistId}>
            {saving ? 'در حال ثبت…' : 'ثبت نوبت'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function AllAppointments({ canEdit, onStatus }: { canEdit: boolean; onStatus: (id: string, s: string) => Promise<void> }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setLoading(true);
    api<any[]>('/appointments', { query: { status: status || undefined } })
      .then(setRows)
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [status]);

  const filtered = rows.filter(
    (r) =>
      !search ||
      `${r.patient.firstName} ${r.patient.lastName}`.includes(search) ||
      r.patient.phone?.includes(search) ||
      r.reason?.includes(search),
  );

  return (
    <Card>
      <div className="mb-3 flex flex-wrap gap-2">
        <input className="input !w-auto flex-1 !py-1.5 !text-xs" placeholder="جست‌وجو در نوبت‌ها…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="input !w-auto !py-1.5 !text-xs" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">همه وضعیت‌ها</option>
          {Object.entries(APPOINTMENT_STATUSES).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
      </div>
      {loading ? (
        <Spinner />
      ) : filtered.length === 0 ? (
        <EmptyState title="نوبتی پیدا نشد" />
      ) : (
        <div className="space-y-2">
          {filtered.slice(0, 100).map((a) => {
            const st = APPOINTMENT_STATUSES[a.status] || APPOINTMENT_STATUSES.PENDING;
            return (
              <div key={a.id} className="flex flex-wrap items-center gap-2 rounded-xl p-2.5" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                <div className="tnum w-32 text-[11px] font-bold" style={{ color: 'var(--primary)' }}>
                  {faDateTime(a.startAt)}
                </div>
                <div className="min-w-0 flex-1 text-xs">
                  <b>{a.patient.firstName} {a.patient.lastName}</b>
                  <span style={{ color: 'var(--muted)' }}> · {a.dentist.user.firstName} {a.dentist.user.lastName}</span>
                  {a.reason && <div className="text-[10px]" style={{ color: 'var(--muted)' }}>{a.reason}</div>}
                </div>
                <Badge label={st.label} color={st.color} bg={st.bg} />
                {canEdit && (
                  <select className="input !w-auto !py-1 !text-[11px]" value={a.status} onChange={(e) => onStatus(a.id, e.target.value)}>
                    {STATUS_FLOW.map((s) => (
                      <option key={s} value={s}>{APPOINTMENT_STATUSES[s].label}</option>
                    ))}
                  </select>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export default function AppointmentsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <AppointmentsInner />
    </Suspense>
  );
}
