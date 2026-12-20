'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth, pushToast } from '@/components/Providers';
import { Card, CardTitle, Spinner, EmptyState, Modal, Field, Badge, Tabs, ConfirmButton } from '@/components/ui';
import { Icon } from '@/components/icons';
import { Odontogram, ToothDetailPanel, ToothRecord } from '@/components/Odontogram';
import { PrintHeader, PrintFooter, PrintButton } from '@/components/Print';
import {
  faDate, faDateTime, faMoney, faNum, faTime,
  TOOTH_CONDITIONS, APPOINTMENT_STATUSES, INVOICE_STATUSES, TREATMENT_STATUSES, ROLE_LABELS,
} from '@/lib/format';

export default function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const role = session?.user?.role || 'PATIENT';

  const [patient, setPatient] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('info');

  const load = useCallback(async () => {
    try {
      setPatient(await api(`/patients/${id}`));
      setError('');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Spinner />;
  if (error) return <Card className="text-sm text-red-600">{error}</Card>;
  if (!patient) return null;

  const canEdit = ['ADMIN', 'MANAGER', 'DENTIST', 'RECEPTION'].includes(role);

  const tabs = [
    { id: 'info', label: 'اطلاعات پزشکی' },
    { id: 'odontogram', label: 'نمودار دندان' },
    { id: 'plans', label: 'طرح درمان' },
    { id: 'appointments', label: 'نوبت‌ها' },
    { id: 'billing', label: 'مالی' },
    { id: 'documents', label: 'اسناد و رضایت‌نامه' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Link href="/patients" className="btn btn-ghost shrink-0 !px-2" title="بازگشت">
            <Icon name="arrow" size={16} />
          </Link>
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold text-white sm:h-12 sm:w-12 sm:text-lg"
            style={{ background: 'var(--primary)' }}
          >
            {patient.firstName?.charAt(0)}
            {patient.lastName?.charAt(0)}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold sm:text-lg">
              {patient.firstName} {patient.lastName}
            </h1>
            <div className="tnum mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] sm:text-xs" dir="rtl" style={{ color: 'var(--muted)' }}>
              <span dir="ltr">{patient.code}</span>
              <span dir="ltr">{patient.phone}</span>
              {patient.nationalId && <span>کد ملی: {patient.nationalId}</span>}
              {patient.birthDate && <span>تولد: {faDate(patient.birthDate)}</span>}
              <span>{patient.gender === 'MALE' ? 'مرد' : patient.gender === 'FEMALE' ? 'زن' : 'سایر'}</span>
            </div>
          </div>
        </div>
        {canEdit && (
          <div className="flex w-full gap-2 sm:w-auto">
            <Link href={`/appointments?patientId=${patient.id}`} className="btn btn-primary w-full whitespace-nowrap sm:w-auto">
              <Icon name="calendar" size={15} /> نوبت جدید
            </Link>
          </div>
        )}
      </div>

      {patient.allergies?.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold" style={{ background: '#fee2e2', color: '#b91c1c' }}>
          <span>⚠️ آلرژی:</span>
          {patient.allergies.map((a: any) => (
            <span key={a.id} className="rounded-full bg-white/60 px-2 py-0.5">
              {a.substance} {a.reaction ? `(${a.reaction})` : ''}
            </span>
          ))}
        </div>
      )}

      <Tabs tabs={tabs} active={tab} onChange={setTab} />

      <div
        className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2"
        style={{ background: 'color-mix(in srgb, var(--border) 28%, transparent)' }}
      >
        <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
          <span className="hidden sm:inline">
            خروجی بخش «{tabs.find((t) => t.id === tab)?.label}» — با دکمهٔ روبه‌رو چاپ کنید یا در پنجرهٔ چاپ گزینهٔ «Save as PDF» را برای ذخیره انتخاب کنید.
          </span>
          <span className="sm:hidden">چاپ یا ذخیرهٔ PDF بخش «{tabs.find((t) => t.id === tab)?.label}»</span>
        </span>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <PrintButton className="w-full sm:w-auto" label={`پرینت / ذخیره «${tabs.find((t) => t.id === tab)?.label}»`} />
        </div>
      </div>

      <div className="print-area">
        <PrintHeader
          section={tabs.find((t) => t.id === tab)?.label || ''}
          patientName={`${patient.firstName} ${patient.lastName}`}
          patientCode={patient.code}
        />
        {tab === 'info' && <InfoTab patient={patient} canEdit={canEdit} onSaved={load} />}
        {tab === 'odontogram' && <OdontogramTab patientId={patient.id} canEdit={['ADMIN', 'MANAGER', 'DENTIST'].includes(role)} />}
        {tab === 'plans' && <PlansTab patient={patient} canEdit={canEdit} />}
        {tab === 'appointments' && <AppointmentsTab patient={patient} canEdit={canEdit} />}
        {tab === 'billing' && <BillingTab patient={patient} canEdit={canEdit} />}
        {tab === 'documents' && <DocumentsTab patient={patient} canEdit={canEdit} role={role} />}
        <PrintFooter />
      </div>
    </div>
  );
}

/* ---------------- اطلاعات پزشکی ---------------- */

function InfoTab({ patient, canEdit, onSaved }: { patient: any; canEdit: boolean; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({
    firstName: patient.firstName || '',
    lastName: patient.lastName || '',
    phone: patient.phone || '',
    nationalId: patient.nationalId || '',
    address: patient.address || '',
    notes: patient.notes || '',
    birthDate: patient.birthDate ? patient.birthDate.slice(0, 10) : '',
    gender: patient.gender || 'FEMALE',
  });
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState({ type: 'ALLERGY', title: '', detail: '' });
  const [adding, setAdding] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await api(`/patients/${patient.id}`, { method: 'PATCH', body: form });
      pushToast('اطلاعات بیمار به‌روزرسانی شد', 'success');
      await onSaved();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function addHistory() {
    if (!history.title) return;
    setAdding(true);
    try {
      await api(`/patients/${patient.id}/history`, { method: 'POST', body: history });
      pushToast('شرح حال ثبت شد', 'success');
      setHistory({ type: 'ALLERGY', title: '', detail: '' });
      await onSaved();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setAdding(false);
    }
  }

  const list = (items: any[], render: (x: any) => React.ReactNode, empty: string) =>
    items?.length ? (
      <ul className="space-y-1.5">
        {items.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-lg px-3 py-2 text-xs" style={{ background: 'color-mix(in srgb, var(--border) 35%, transparent)' }}>
            <span className="min-w-0 font-bold break-words">{render(x)}</span>
            <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
              {faDate(x.createdAt)}
            </span>
          </li>
        ))}
      </ul>
    ) : (
      <div className="text-xs" style={{ color: 'var(--muted)' }}>
        {empty}
      </div>
    );

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardTitle>مشخصات هویتی و تماس</CardTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="نام">
            <input className="input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} disabled={!canEdit} />
          </Field>
          <Field label="نام خانوادگی">
            <input className="input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} disabled={!canEdit} />
          </Field>
          <Field label="موبایل">
            <input className="input tnum" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} disabled={!canEdit} />
          </Field>
          <Field label="کد ملی">
            <input className="input tnum" dir="ltr" value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} disabled={!canEdit} />
          </Field>
          <Field label="تاریخ تولد">
            <input className="input" type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} disabled={!canEdit} />
          </Field>
          <Field label="جنسیت">
            <select className="input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} disabled={!canEdit}>
              <option value="FEMALE">زن</option>
              <option value="MALE">مرد</option>
              <option value="OTHER">سایر</option>
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="آدرس">
              <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} disabled={!canEdit} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="یادداشت بالینی">
              <textarea className="input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} disabled={!canEdit} />
            </Field>
          </div>
        </div>
        {canEdit && (
          <div className="mt-3 flex justify-end">
            <button className="btn btn-primary" onClick={save} disabled={saving}>
              {saving ? 'در حال ذخیره…' : 'ذخیره تغییرات'}
            </button>
          </div>
        )}
        <div className="mt-4 grid grid-cols-3 gap-2 border-t pt-3 text-center text-xs" style={{ borderColor: 'var(--border)' }}>
          <div>
            <div className="tnum font-extrabold" style={{ color: 'var(--primary)' }}>{faNum(patient._count?.appointments ?? patient.appointments?.length ?? 0)}</div>
            <div style={{ color: 'var(--muted)' }}>نوبت</div>
          </div>
          <div>
            <div className="tnum font-extrabold" style={{ color: 'var(--primary)' }}>{faNum(patient.treatmentPlans?.length ?? 0)}</div>
            <div style={{ color: 'var(--muted)' }}>طرح درمان</div>
          </div>
          <div>
            <div className="tnum font-extrabold" style={{ color: 'var(--primary)' }}>{faNum(patient.invoices?.length ?? 0)}</div>
            <div style={{ color: 'var(--muted)' }}>فاکتور</div>
          </div>
        </div>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardTitle>افزودن شرح حال</CardTitle>
          <div className="space-y-2">
            <select className="input !py-1.5 !text-xs" value={history.type} onChange={(e) => setHistory({ ...history, type: e.target.value })} disabled={!canEdit}>
              <option value="ALLERGY">آلرژی</option>
              <option value="CONDITION">بیماری زمینه‌ای</option>
              <option value="MEDICATION">داروی مصرفی</option>
            </select>
            <input className="input !py-1.5 !text-xs" placeholder="عنوان (مثلاً پنی‌سیلین)" value={history.title} onChange={(e) => setHistory({ ...history, title: e.target.value })} disabled={!canEdit} />
            <input className="input !py-1.5 !text-xs" placeholder="توضیح/دوز (اختیاری)" value={history.detail} onChange={(e) => setHistory({ ...history, detail: e.target.value })} disabled={!canEdit} />
            <button className="btn btn-outline w-full !py-1.5" onClick={addHistory} disabled={!canEdit || adding || !history.title}>
              {adding ? 'در حال ثبت…' : 'ثبت'}
            </button>
          </div>
        </Card>

        <Card>
          <CardTitle>آلرژی‌ها</CardTitle>
          {list(patient.allergies, (a) => `${a.substance}${a.reaction ? ` — ${a.reaction}` : ''}`, 'آلرژی ثبت نشده')}
        </Card>
        <Card>
          <CardTitle>بیماری‌های زمینه‌ای</CardTitle>
          {list(patient.conditions, (c) => `${c.name}${c.notes ? ` — ${c.notes}` : ''}`, 'بیماری ثبت نشده')}
        </Card>
        <Card>
          <CardTitle>داروهای مصرفی</CardTitle>
          {list(patient.medications, (m) => `${m.name}${m.dose ? ` — ${m.dose}` : ''}`, 'دارویی ثبت نشده')}
        </Card>
        {patient.contacts?.length > 0 && (
          <Card>
            <CardTitle>تماس اضطراری</CardTitle>
            {patient.contacts.map((c: any) => (
              <div key={c.id} className="text-xs">
                <span className="font-bold">{c.name}</span> ({c.relation}) — <span className="tnum" dir="ltr">{c.phone}</span>
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}

/* ---------------- نمودار دندان ---------------- */

function OdontogramTab({ patientId, canEdit }: { patientId: string; canEdit: boolean }) {
  const [data, setData] = useState<{ teeth: ToothRecord[]; history: any[] } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api(`/patients/${patientId}/odontogram`));
      setError('');
    } catch (e: any) {
      setError(e.message);
    }
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <Card className="text-sm text-red-600">{error}</Card>;
  if (!data) return <Spinner />;

  const record = selected != null ? data.teeth.find((t) => t.toothNumber === selected) : undefined;

  async function saveTooth(condition: string, surfaces: Record<string, string>) {
    if (selected == null) return;
    setSaving(true);
    try {
      await api(`/patients/${patientId}/odontogram/${selected}`, {
        method: 'PUT',
        body: { condition, surfaces: Object.keys(surfaces).length ? surfaces : undefined },
      });
      pushToast(`وضعیت دندان ${selected.toLocaleString('fa-IR')} ثبت شد`, 'success');
      await load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2 lg:!p-3 2xl:!p-4">
        <CardTitle
          action={
            <span className="hidden text-[11px] sm:inline" style={{ color: 'var(--muted)' }}>
              برای ثبت، روی دندان کلیک کنید
            </span>
          }
        >
          نمودار دندان (FDI · Universal · Palmer)
        </CardTitle>
        <p className="mb-2 text-[11px] sm:hidden" style={{ color: 'var(--muted)' }}>
          برای ثبت، روی دندان ضربه بزنید.
        </p>
        <Odontogram
          teeth={data.teeth}
          selected={selected}
          onSelect={(t) => {
            setSelected(t);
            if (typeof window !== 'undefined' && window.innerWidth < 1024) {
              setTimeout(() => document.getElementById('tooth-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
            }
          }}
        />
      </Card>

      <div className="space-y-4" id="tooth-panel">
        <Card>
          {selected == null ? (
            <EmptyState title="دندانی انتخاب نشده" hint="روی یکی از دندان‌ها کلیک کنید تا وضعیت آن را ببینید یا ویرایش کنید" />
          ) : (
            <ToothDetailPanel tooth={selected} record={record} canEdit={canEdit} onSave={saveTooth} saving={saving} />
          )}
        </Card>

        <Card>
          <CardTitle>آخرین تغییرات</CardTitle>
          <div className="space-y-1.5">
            {data.history.length === 0 && <div className="text-xs" style={{ color: 'var(--muted)' }}>تغییری ثبت نشده</div>}
            {data.history.slice(0, 8).map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-1 rounded-lg px-2.5 py-1.5 text-[11px]" style={{ background: 'color-mix(in srgb, var(--border) 35%, transparent)' }}>
                <span className="font-bold">
                  دندان {h.toothNumber.toLocaleString('fa-IR')} → {TOOTH_CONDITIONS[h.condition]?.label}
                </span>
                <span className="tnum shrink-0 text-[10px]" style={{ color: 'var(--muted)' }}>{faDateTime(h.createdAt)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ---------------- طرح درمان ---------------- */

function PlansTab({ patient, canEdit }: { patient: any; canEdit: boolean }) {
  const [plans, setPlans] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [items, setItems] = useState<any[]>([{ serviceId: '', toothNumber: '', description: '', price: 0, quantity: 1 }]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, s] = await Promise.all([
        api<any[]>('/treatments/plans', { query: { patientId: patient.id } }),
        api<any[]>('/catalog/services'),
      ]);
      setPlans(p);
      setServices(s);
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [patient.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function createPlan() {
    setSaving(true);
    try {
      await api('/treatments/plans', {
        method: 'POST',
        body: {
          patientId: patient.id,
          title,
          diagnosis: diagnosis || undefined,
          items: items
            .filter((i) => i.description || i.serviceId)
            .map((i) => ({
              serviceId: i.serviceId || undefined,
              toothNumber: i.toothNumber ? Number(i.toothNumber) : undefined,
              description: i.description || undefined,
              price: Number(i.price) || 0,
              quantity: Number(i.quantity) || 1,
            })),
        },
      });
      pushToast('طرح درمان ساخته شد', 'success');
      setShowCreate(false);
      setTitle('');
      setDiagnosis('');
      setItems([{ serviceId: '', toothNumber: '', description: '', price: 0, quantity: 1 }]);
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function toInvoice(plan: any) {
    try {
      const inv = await api(`/treatments/plans/${plan.id}/to-invoice`, { method: 'POST', body: {} });
      pushToast(`فاکتور ${inv.number} صادر شد`, 'success');
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    }
  }

  async function setItemStatus(item: any, status: string) {
    try {
      await api(`/treatments/plans/items/${item.id}`, { method: 'PATCH', body: { status } });
      pushToast('وضعیت قلم به‌روزرسانی شد', 'success');
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-bold">{faNum(plans.length)} طرح درمان</div>
        {canEdit && (
          <button className="btn btn-primary w-full whitespace-nowrap sm:w-auto" onClick={() => setShowCreate(true)}>
            <Icon name="plus" size={15} /> طرح درمان جدید
          </button>
        )}
      </div>

      {loading ? (
        <Spinner />
      ) : plans.length === 0 ? (
        <Card>
          <EmptyState
            title="طرح درمانی ثبت نشده"
            hint="طرح درمان شامل قلم‌های درمانی با قیمت و اولویت است و می‌تواند به فاکتور تبدیل شود"
            action={
              canEdit ? (
                <button className="btn btn-primary mt-2" onClick={() => setShowCreate(true)}>
                  ساخت اولین طرح درمان
                </button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        plans.map((plan) => {
          const st = TREATMENT_STATUSES[plan.status] || TREATMENT_STATUSES.PLANNED;
          return (
            <Card key={plan.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold">{plan.title}</span>
                    <Badge label={st.label} color={st.color} bg={st.bg} />
                    {plan.approvedByPatient && <Badge label="تأیید بیمار" color="#16a34a" bg="#dcfce7" />}
                  </div>
                  <div className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                    {plan.dentist ? `پزشک: ${plan.dentist.user.firstName} ${plan.dentist.user.lastName} · ` : ''}
                    {faDate(plan.createdAt)}
                    {plan.diagnosis ? ` · تشخیص: ${plan.diagnosis}` : ''}
                  </div>
                </div>
                <div className="text-left">
                  <div className="tnum text-sm font-extrabold" style={{ color: 'var(--primary)' }}>
                    {faMoney(plan.totalAmount)}
                  </div>
                  {canEdit && plan.status !== 'COMPLETED' && plan.status !== 'CANCELLED' && (
                    <button className="btn btn-outline mt-1 !py-1 !text-xs" onClick={() => toInvoice(plan)}>
                      تبدیل به فاکتور
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[580px] text-xs">
                <thead>
                  <tr style={{ color: 'var(--muted)' }}>
                    <th className="p-2 text-right font-bold">شرح درمان</th>
                    <th className="p-2 text-right font-bold">دندان</th>
                    <th className="p-2 text-right font-bold">تعداد</th>
                    <th className="p-2 text-right font-bold">مبلغ واحد</th>
                    <th className="p-2 text-right font-bold">وضعیت</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.items.map((it: any) => {
                    const ist = TREATMENT_STATUSES[it.status] || { label: it.status, color: '#64748b', bg: '#e2e8f0' };
                    return (
                      <tr key={it.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                        <td className="p-2 font-bold">{it.description}</td>
                        <td className="tnum p-2">{it.toothNumber ? it.toothNumber.toLocaleString('fa-IR') : '—'}</td>
                        <td className="tnum p-2">{it.quantity.toLocaleString('fa-IR')}</td>
                        <td className="tnum p-2">{faMoney(it.price)}</td>
                        <td className="p-2">
                          {canEdit && it.status !== 'COMPLETED' && it.status !== 'REJECTED' && it.status !== 'CANCELLED' ? (
                            <select
                              className="input !w-auto !py-1 !text-[11px]"
                              value={it.status}
                              onChange={(e) => setItemStatus(it, e.target.value)}
                            >
                              {['PROPOSED', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map((s) => (
                                <option key={s} value={s}>
                                  {s === 'PROPOSED' ? 'پیشنهادی' : s === 'APPROVED' ? 'تأییدشده' : s === 'REJECTED' ? 'ردشده' : s === 'IN_PROGRESS' ? 'در حال انجام' : s === 'COMPLETED' ? 'تکمیل‌شده' : 'لغوشده'}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <Badge label={ist.label} color={ist.color} bg={ist.bg} />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </Card>
          );
        })
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="طرح درمان جدید" wide>
        <div className="max-h-[70vh] space-y-3 overflow-y-auto">
          <Field label="عنوان طرح درمان *">
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً طرح درمان جامع — ترمیم و ریشه" />
          </Field>
          <Field label="تشخیص/توضیح">
            <textarea className="input" rows={2} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
          </Field>

          <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
            قلم‌های درمانی
          </div>
          {items.map((it, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 rounded-xl p-2" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
              <select
                className="input col-span-12 !py-1.5 !text-xs sm:col-span-4"
                value={it.serviceId}
                onChange={(e) => {
                  const svc = services.find((s) => s.id === e.target.value);
                  const next = [...items];
                  next[idx] = { ...it, serviceId: e.target.value, description: svc ? svc.name : it.description, price: svc ? svc.price : it.price };
                  setItems(next);
                }}
              >
                <option value="">— از بانک خدمات —</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({faMoney(s.price)})
                  </option>
                ))}
              </select>
              <input
                className="input col-span-12 !py-1.5 !text-xs sm:col-span-4"
                placeholder="شرح (در صورت نیاز)"
                value={it.description}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...it, description: e.target.value };
                  setItems(next);
                }}
              />
              <input
                className="input col-span-4 !py-1.5 !text-xs sm:col-span-1"
                placeholder="دندان"
                value={it.toothNumber}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...it, toothNumber: e.target.value };
                  setItems(next);
                }}
              />
              <input
                className="input col-span-5 !py-1.5 !text-xs sm:col-span-2"
                placeholder="مبلغ (ریال)"
                value={it.price || ''}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...it, price: e.target.value.replace(/\D/g, '') };
                  setItems(next);
                }}
              />
              <input
                className="input col-span-3 !py-1.5 !text-xs sm:col-span-1"
                placeholder="تعداد"
                value={it.quantity}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...it, quantity: e.target.value.replace(/\D/g, '') };
                  setItems(next);
                }}
              />
            </div>
          ))}
          <button
            className="btn btn-outline w-full !py-1.5"
            onClick={() => setItems([...items, { serviceId: '', toothNumber: '', description: '', price: 0, quantity: 1 }])}
          >
            + افزودن قلم
          </button>

          <div className="tnum flex justify-between rounded-lg px-3 py-2 text-sm font-extrabold" style={{ background: 'color-mix(in srgb, var(--primary) 12%, transparent)', color: 'var(--primary)' }}>
            <span>جمع کل</span>
            <span>
              {faMoney(items.reduce((s, i) => s + (Number(i.price) || 0) * (Number(i.quantity) || 1), 0))}
            </span>
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn btn-outline" onClick={() => setShowCreate(false)}>
            انصراف
          </button>
          <button className="btn btn-primary" onClick={createPlan} disabled={saving || !title || items.filter((i) => i.description || i.serviceId).length === 0}>
            {saving ? 'در حال ثبت…' : 'ثبت طرح درمان'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- نوبت‌ها ---------------- */

function AppointmentsTab({ patient, canEdit }: { patient: any; canEdit: boolean }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setRows(await api('/appointments', { query: { patientId: patient.id } }));
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [patient.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(id: string, status: string) {
    try {
      await api(`/appointments/${id}/status`, { method: 'PATCH', body: { status } });
      pushToast('وضعیت نوبت به‌روزرسانی شد', 'success');
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    }
  }

  return (
    <Card>
      <CardTitle
        action={
          canEdit ? (
            <Link href={`/appointments?patientId=${patient.id}`} className="btn btn-primary !py-1.5 !text-xs">
              <Icon name="plus" size={13} /> نوبت جدید
            </Link>
          ) : undefined
        }
      >
        نوبت‌های این بیمار
      </CardTitle>
      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState title="نوبتی ثبت نشده" />
      ) : (
        <div className="space-y-2">
          {rows.map((a) => {
            const st = APPOINTMENT_STATUSES[a.status] || APPOINTMENT_STATUSES.PENDING;
            return (
              <div key={a.id} className="rounded-xl p-3" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="tnum text-xs font-extrabold" style={{ color: 'var(--primary)' }}>
                    {faDateTime(a.startAt)}
                  </div>
                  <Badge label={st.label} color={st.color} bg={st.bg} />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-1 text-xs">
                    <span className="font-bold">
                      {a.dentist.user.firstName} {a.dentist.user.lastName}
                    </span>
                    {a.chair ? <span style={{ color: 'var(--muted)' }}> · {a.chair.name}</span> : null}
                    {a.reason ? <div style={{ color: 'var(--muted)' }}>{a.reason}</div> : null}
                  </div>
                  {canEdit && !['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(a.status) && (
                    <select
                      className="input !w-full !py-1.5 !text-[11px] sm:!w-auto"
                      value={a.status}
                      onChange={(e) => setStatus(a.id, e.target.value)}
                    >
                      {['CONFIRMED', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'].map((s) => (
                        <option key={s} value={s}>
                          {APPOINTMENT_STATUSES[s].label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/* ---------------- مالی ---------------- */

function BillingTab({ patient, canEdit }: { patient: any; canEdit: boolean }) {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [payFor, setPayFor] = useState<any>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('CASH');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setInvoices(await api('/billing/invoices', { query: { patientId: patient.id } }));
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [patient.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function pay() {
    setSaving(true);
    try {
      await api(`/billing/invoices/${payFor.id}/payments`, {
        method: 'POST',
        body: { amount: Number(amount), method },
      });
      pushToast('پرداخت ثبت شد', 'success');
      setPayFor(null);
      setAmount('');
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function addInstallments(inv: any) {
    try {
      const remaining = inv.total - inv.paidAmount;
      await api(`/billing/invoices/${inv.id}/installments`, {
        method: 'POST',
        body: { count: 3, firstDueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10) },
      });
      pushToast(`اقساط ۳ ماهه برای مانده ${faMoney(remaining)} ثبت شد`, 'success');
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    }
  }

  const canPay = ['ADMIN', 'MANAGER', 'RECEPTION', 'ACCOUNTANT'].includes(useAuth().session?.user?.role || '');

  return (
    <div className="space-y-4">
      {loading ? (
        <Spinner />
      ) : invoices.length === 0 ? (
        <Card>
          <EmptyState title="فاکتوری برای این بیمار صادر نشده" hint="فاکتور از طرح درمان یا بخش مالی ساخته می‌شود" />
        </Card>
      ) : (
        invoices.map((inv) => {
          const st = INVOICE_STATUSES[inv.status] || INVOICE_STATUSES.ISSUED;
          const remaining = inv.total - inv.paidAmount;
          return (
            <Card key={inv.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="tnum text-sm font-extrabold" dir="ltr">{inv.number}</span>
                    <Badge label={st.label} color={st.color} bg={st.bg} />
                  </div>
                  <div className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                    صادرشده: {faDate(inv.issuedAt)} {inv.dueAt ? `· سررسید: ${faDate(inv.dueAt)}` : ''}
                  </div>
                </div>
                <div className="tnum text-left text-xs">
                  <div>کل: <b>{faMoney(inv.total)}</b></div>
                  <div style={{ color: 'var(--muted)' }}>پرداخت‌شده: {faMoney(inv.paidAmount)}</div>
                  <div style={{ color: remaining > 0 ? '#d97706' : '#16a34a' }}>
                    <b>مانده: {faMoney(remaining)}</b>
                  </div>
                </div>
              </div>

              <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[340px] text-xs">
                <tbody>
                  {inv.items.map((it: any) => (
                    <tr key={it.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                      <td className="p-2 font-bold">{it.description}</td>
                      <td className="tnum p-2 whitespace-nowrap">×{it.quantity.toLocaleString('fa-IR')}</td>
                      <td className="tnum p-2 text-left whitespace-nowrap">{faMoney(it.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>

              {inv.installments?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {inv.installments.map((ins: any) => (
                    <div key={ins.id} className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px]" style={{ background: 'color-mix(in srgb, var(--border) 35%, transparent)' }}>
                      <span className="tnum">{faDate(ins.dueAt)}</span>
                      <b className="tnum">{faMoney(ins.amount)}</b>
                      {ins.status === 'COMPLETED' ? (
                        <Badge label="پرداخت‌شده" color="#16a34a" bg="#dcfce7" />
                      ) : canPay ? (
                        <button
                          className="btn btn-outline !py-0.5 !px-2 !text-[10px]"
                          onClick={async () => {
                            try {
                              await api(`/billing/installments/${ins.id}/pay`, { method: 'POST' });
                              pushToast('قسط پرداخت شد', 'success');
                              load();
                            } catch (e: any) {
                              pushToast(e.message, 'error');
                            }
                          }}
                        >
                          پرداخت قسط
                        </button>
                      ) : (
                        <Badge label="در انتظار" color="#d97706" bg="#fef3c7" />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {remaining > 0 && canPay && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button className="btn btn-primary !py-1.5 !text-xs" onClick={() => { setPayFor(inv); setAmount(String(remaining)); }}>
                    ثبت پرداخت
                  </button>
                  {inv.installments?.length === 0 && (
                    <button className="btn btn-outline !py-1.5 !text-xs" onClick={() => addInstallments(inv)}>
                      تقسیم به ۳ قسط
                    </button>
                  )}
                </div>
              )}
            </Card>
          );
        })
      )}

      <Modal open={!!payFor} onClose={() => setPayFor(null)} title={`ثبت پرداخت — ${payFor?.number || ''}`}>
        <div className="space-y-3">
          <Field label="مبلغ (ریال) *">
            <input className="input tnum" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="روش پرداخت">
            <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="CASH">نقدی</option>
              <option value="CARD">کارت به کارت</option>
              <option value="ONLINE">پرداخت آنلاین</option>
              <option value="INSTALLMENT">اقساط</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2">
            <button className="btn btn-outline" onClick={() => setPayFor(null)}>انصراف</button>
            <button className="btn btn-primary" onClick={pay} disabled={saving || !amount || Number(amount) <= 0}>
              {saving ? 'در حال ثبت…' : 'ثبت پرداخت'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- اسناد و رضایت‌نامه ---------------- */

function DocumentsTab({ patient, canEdit, role }: { patient: any; canEdit: boolean; role: string }) {
  const [docs, setDocs] = useState<any[]>([]);
  const [consents, setConsents] = useState<any[]>(patient.consents || []);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('CLINICAL');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setDocs(await api('/documents', { query: { patientId: patient.id } }));
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [patient.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function register() {
    setSaving(true);
    try {
      await api('/documents', {
        method: 'POST',
        body: { patientId: patient.id, type, title, fileKey: `manual/${Date.now()}` },
      });
      pushToast('سند ثبت شد', 'success');
      setTitle('');
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function signConsent() {
    try {
      const c = await api('/documents/consent', {
        method: 'POST',
        body: {
          patientId: patient.id,
          title: 'رضایت‌نامه درمان دندان‌پزشکی',
          content:
            'من بیمار/ولی بیمار، ضمن دریافت توضیحات لازم دربارهٔ روند درمان پیشنهادی، رضایت خود را برای انجام درمان‌های دندان‌پزشکی اعلام می‌دارم و می‌دانم که نتیجه درمان ممکن است متفاوت از انتظار باشد.',
        },
      });
      setConsents([c, ...consents]);
      pushToast('رضایت‌نامه ثبت و امضا شد', 'success');
    } catch (e: any) {
      pushToast(e.message, 'error');
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardTitle>اسناد و تصاویر پزشکی</CardTitle>
        {loading ? (
          <Spinner />
        ) : docs.length === 0 ? (
          <EmptyState title="سندی ثبت نشده" hint="رادیوگرافی، عکس بالینی و گزارش‌های آزمایشگاهی اینجا ثبت می‌شوند" />
        ) : (
          <div className="space-y-2">
            {docs.map((d) => (
              <div key={d.id} className="flex items-center gap-2 rounded-xl p-2.5" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                <Icon name="file" size={16} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold">{d.title}</div>
                  <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                    {d.type} · {faDateTime(d.createdAt)}
                  </div>
                </div>
                {canEdit && role !== 'PATIENT' && (
                  <ConfirmButton
                    className="btn btn-ghost !px-2 !text-red-500"
                    confirmText="حذف؟"
                    onConfirm={async () => {
                      try {
                        await api(`/documents/${d.id}/delete`, { method: 'POST' });
                        pushToast('سند حذف شد', 'success');
                        load();
                      } catch (e: any) {
                        pushToast(e.message, 'error');
                      }
                    }}
                  >
                    <Icon name="trash" size={14} />
                  </ConfirmButton>
                )}
              </div>
            ))}
          </div>
        )}
        {canEdit && role !== 'PATIENT' && (
          <div className="mt-3 flex flex-col gap-2 border-t pt-3 sm:flex-row" style={{ borderColor: 'var(--border)' }}>
            <select className="input !py-1.5 !text-xs sm:!w-36" value={type} onChange={(e) => setType(e.target.value)}>
              {['RADIOGRAPHY', 'OPG', 'CBCT', 'INTRAORAL', 'CLINICAL', 'BEFORE', 'AFTER', 'LAB'].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <input className="input !py-1.5 !text-xs" placeholder="عنوان سند" value={title} onChange={(e) => setTitle(e.target.value)} />
            <button className="btn btn-primary whitespace-nowrap !py-1.5 !text-xs" onClick={register} disabled={saving || !title}>
              {saving ? '…' : 'ثبت سند'}
            </button>
          </div>
        )}
      </Card>

      <Card>
        <CardTitle>رضایت‌نامه‌ها</CardTitle>
        <div className="space-y-2">
          {consents.length === 0 && <div className="text-xs" style={{ color: 'var(--muted)' }}>رضایت‌نامه‌ای امضا نشده</div>}
          {consents.map((c) => (
            <div key={c.id} className="rounded-lg p-2.5 text-xs" style={{ background: 'color-mix(in srgb, var(--border) 35%, transparent)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b className="min-w-0">{c.title}</b>
                <Badge label={c.isAccepted ? 'امضاشده' : 'ثبت‌نشده'} color={c.isAccepted ? '#16a34a' : '#d97706'} bg={c.isAccepted ? '#dcfce7' : '#fef3c7'} />
              </div>
              <div className="mt-1 line-clamp-3" style={{ color: 'var(--muted)' }}>{c.content}</div>
              <div className="tnum mt-1 text-[10px]" style={{ color: 'var(--muted)' }}>{faDateTime(c.signedAt || c.createdAt)}</div>
            </div>
          ))}
        </div>
        {(canEdit || role === 'PATIENT') && (
          <button className="btn btn-outline mt-3 w-full !py-1.5 !text-xs" onClick={signConsent}>
            ثبت و امضای رضایت‌نامه درمان
          </button>
        )}
      </Card>
    </div>
  );
}
