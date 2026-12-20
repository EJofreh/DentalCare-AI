'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth, pushToast } from '@/components/Providers';
import { Card, CardTitle, Spinner, EmptyState, Badge, Tabs, Modal, Field } from '@/components/ui';
import { Icon } from '@/components/icons';
import { faDate, faMoney, faNum, TREATMENT_STATUSES } from '@/lib/format';

export default function TreatmentsPage() {
  const { session } = useAuth();
  const role = session?.user?.role || 'DENTIST';
  const canEdit = ['ADMIN', 'MANAGER', 'DENTIST'].includes(role);
  const canCreate = ['ADMIN', 'MANAGER', 'DENTIST', 'RECEPTION'].includes(role);

  const [view, setView] = useState<'plans' | 'treatments'>('plans');
  const [plans, setPlans] = useState<any[]>([]);
  const [treatments, setTreatments] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');
  const [patients, setPatients] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  const [planForm, setPlanForm] = useState<any>({
    patientId: '', title: '', diagnosis: '',
    items: [{ serviceId: '', toothNumber: '', description: '', price: 0, quantity: 1 }],
  });
  const [tForm, setTForm] = useState<any>({
    patientId: '', serviceId: '', toothNumber: '', description: '', price: 0, status: 'PLANNED',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, t, s] = await Promise.all([
        api<any[]>('/treatments/plans'),
        api<any[]>('/treatments'),
        api<any[]>('/catalog/services'),
      ]);
      setPlans(p);
      setTreatments(t);
      setServices(s);
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!showCreate) return;
    api<any>('/patients', { query: { search: patientSearch, limit: 20 } })
      .then((d) => setPatients(d.items))
      .catch(() => undefined);
  }, [showCreate, patientSearch]);

  async function createPlan() {
    setSaving(true);
    try {
      await api('/treatments/plans', {
        method: 'POST',
        body: {
          patientId: planForm.patientId,
          title: planForm.title,
          diagnosis: planForm.diagnosis || undefined,
          items: planForm.items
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
      pushToast('طرح درمان ثبت شد', 'success');
      setShowCreate(false);
      setPlanForm({ patientId: '', title: '', diagnosis: '', items: [{ serviceId: '', toothNumber: '', description: '', price: 0, quantity: 1 }] });
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function createTreatment() {
    setSaving(true);
    try {
      await api('/treatments', {
        method: 'POST',
        body: {
          patientId: tForm.patientId,
          serviceId: tForm.serviceId || undefined,
          toothNumber: tForm.toothNumber ? Number(tForm.toothNumber) : undefined,
          description: tForm.description || undefined,
          price: Number(tForm.price) || undefined,
          status: tForm.status,
        },
      });
      pushToast('درمان ثبت شد', 'success');
      setShowCreate(false);
      setTForm({ patientId: '', serviceId: '', toothNumber: '', description: '', price: 0, status: 'PLANNED' });
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function updateTreatment(t: any, status: string) {
    try {
      await api(`/treatments/${t.id}`, { method: 'PATCH', body: { status } });
      pushToast('وضعیت درمان به‌روزرسانی شد', 'success');
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">طرح درمان و درمان‌ها</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            {faNum(plans.length)} طرح درمان · {faNum(treatments.length)} درمان ثبت‌شده
          </p>
        </div>
        {canCreate && (
          <div className="flex gap-2">
            <button className="btn btn-outline" onClick={() => { setShowCreate(true); setView('treatments'); }}>
              <Icon name="plus" size={15} /> درمان
            </button>
            <button className="btn btn-primary" onClick={() => { setShowCreate(true); setView('plans'); }}>
              <Icon name="plus" size={15} /> طرح درمان
            </button>
          </div>
        )}
      </div>

      <Tabs
        tabs={[
          { id: 'plans', label: `طرح‌های درمان (${plans.length})` },
          { id: 'treatments', label: `درمان‌های انجام‌شده (${treatments.length})` },
        ]}
        active={view}
        onChange={(v) => setView(v as any)}
      />

      {loading ? (
        <Spinner />
      ) : view === 'plans' ? (
        plans.length === 0 ? (
          <Card>
            <EmptyState
              title="هنوز طرح درمانی ثبت نشده"
              hint="طرح درمان شامل قلم‌های درمانی با دندان، قیمت و اولویت است"
              action={canCreate ? <button className="btn btn-primary mt-2" onClick={() => setShowCreate(true)}>ساخت طرح درمان</button> : undefined}
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {plans.map((plan) => {
              const st = TREATMENT_STATUSES[plan.status] || TREATMENT_STATUSES.PLANNED;
              return (
                <Card key={plan.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold">{plan.title}</span>
                        <Badge label={st.label} color={st.color} bg={st.bg} />
                        {plan.approvedByPatient && <Badge label="تأیید بیمار" color="#16a34a" bg="#dcfce7" />}
                      </div>
                      <div className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                        <Link href={`/patients/${plan.patient.id}`} className="font-bold" style={{ color: 'var(--primary)' }}>
                          {plan.patient.firstName} {plan.patient.lastName}
                        </Link>
                        {' · '}
                        {plan.dentist ? `${plan.dentist.user.firstName} ${plan.dentist.user.lastName} · ` : ''}
                        {faDate(plan.createdAt)}
                        {plan.diagnosis ? ` · ${plan.diagnosis}` : ''}
                      </div>
                    </div>
                    <div className="text-left">
                      <div className="tnum text-sm font-extrabold" style={{ color: 'var(--primary)' }}>{faMoney(plan.totalAmount)}</div>
                      {canEdit && !['COMPLETED', 'CANCELLED'].includes(plan.status) && (
                        <button className="btn btn-outline mt-1 !py-1 !text-xs" onClick={() => toInvoice(plan)}>
                          تبدیل به فاکتور
                        </button>
                      )}
                    </div>
                  </div>
                  <table className="mt-3 w-full text-xs">
                    <thead>
                      <tr style={{ color: 'var(--muted)' }}>
                        <th className="p-2 text-right font-bold">شرح</th>
                        <th className="p-2 text-right font-bold">دندان</th>
                        <th className="p-2 text-right font-bold">مبلغ</th>
                        <th className="p-2 text-right font-bold">اولویت</th>
                      </tr>
                    </thead>
                    <tbody>
                      {plan.items.map((it: any) => (
                        <tr key={it.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                          <td className="p-2 font-bold">{it.description}</td>
                          <td className="tnum p-2">{it.toothNumber ? it.toothNumber.toLocaleString('fa-IR') : '—'}</td>
                          <td className="tnum p-2">{faMoney(it.price * it.quantity)}</td>
                          <td className="p-2">
                            <Badge
                              label={it.priority === 'URGENT' ? 'اورژانس' : it.priority === 'HIGH' ? 'زیاد' : it.priority === 'LOW' ? 'کم' : 'عادی'}
                              color={it.priority === 'URGENT' ? '#dc2626' : it.priority === 'HIGH' ? '#d97706' : '#64748b'}
                              bg={it.priority === 'URGENT' ? '#fee2e2' : it.priority === 'HIGH' ? '#fef3c7' : '#e2e8f0'}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              );
            })}
          </div>
        )
      ) : treatments.length === 0 ? (
        <Card>
          <EmptyState title="درمانی ثبت نشده" hint="درمان‌ها از طرح درمان یا به‌صورت مستقل ثبت می‌شوند" />
        </Card>
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-right text-xs" style={{ color: 'var(--muted)', background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                  <th className="p-3 font-bold">بیمار</th>
                  <th className="p-3 font-bold">شرح درمان</th>
                  <th className="p-3 font-bold">پزشک</th>
                  <th className="p-3 font-bold">مبلغ</th>
                  <th className="p-3 font-bold">وضعیت</th>
                  <th className="p-3 font-bold">تاریخ</th>
                </tr>
              </thead>
              <tbody>
                {treatments.map((t) => {
                  const st = TREATMENT_STATUSES[t.status] || TREATMENT_STATUSES.PLANNED;
                  return (
                    <tr key={t.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                      <td className="p-3">
                        <Link href={`/patients/${t.patient.id}`} className="text-xs font-bold" style={{ color: 'var(--primary)' }}>
                          {t.patient.firstName} {t.patient.lastName}
                        </Link>
                      </td>
                      <td className="p-3 text-xs font-bold">
                        {t.description}
                        {t.toothNumber && <span className="tnum mr-1" style={{ color: 'var(--muted)' }}>(دندان {t.toothNumber.toLocaleString('fa-IR')})</span>}
                      </td>
                      <td className="p-3 text-xs" style={{ color: 'var(--muted)' }}>
                        {t.dentist ? `${t.dentist.user.firstName} ${t.dentist.user.lastName}` : '—'}
                      </td>
                      <td className="tnum p-3 text-xs">{faMoney(t.price)}</td>
                      <td className="p-3">
                        {canEdit && ['PLANNED', 'APPROVED', 'IN_PROGRESS'].includes(t.status) ? (
                          <select className="input !w-auto !py-1 !text-[11px]" value={t.status} onChange={(e) => updateTreatment(t, e.target.value)}>
                            {['PLANNED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map((s) => (
                              <option key={s} value={s}>{TREATMENT_STATUSES[s].label}</option>
                            ))}
                          </select>
                        ) : (
                          <Badge label={st.label} color={st.color} bg={st.bg} />
                        )}
                      </td>
                      <td className="tnum p-3 text-[11px]" style={{ color: 'var(--muted)' }}>
                        {faDate(t.completedAt || t.startedAt || t.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* create modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title={view === 'plans' ? 'ثبت طرح درمان جدید' : 'ثبت درمان جدید'}
        wide
      >
        <div className="max-h-[70vh] space-y-3 overflow-y-auto">
          <Field label="بیمار *">
            <input
              className="input"
              placeholder="جست‌وجو با نام یا کد پرونده…"
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              onFocus={() => setPatientSearch('')}
            />
            <select
              className="input mt-1"
              value={view === 'plans' ? planForm.patientId : tForm.patientId}
              onChange={(e) =>
                view === 'plans'
                  ? setPlanForm({ ...planForm, patientId: e.target.value })
                  : setTForm({ ...tForm, patientId: e.target.value })
              }
            >
              <option value="">— انتخاب بیمار —</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.code})</option>
              ))}
            </select>
          </Field>

          {view === 'plans' ? (
            <>
              <Field label="عنوان طرح *">
                <input className="input" value={planForm.title} onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })} placeholder="مثلاً طرح درمان جامع" />
              </Field>
              <Field label="تشخیص">
                <textarea className="input" rows={2} value={planForm.diagnosis} onChange={(e) => setPlanForm({ ...planForm, diagnosis: e.target.value })} />
              </Field>
              <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>قلم‌های درمانی</div>
              {planForm.items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 rounded-xl p-2" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                  <select
                    className="input col-span-12 !py-1.5 !text-xs sm:col-span-4"
                    value={it.serviceId}
                    onChange={(e) => {
                      const svc = services.find((s) => s.id === e.target.value);
                      const next = [...planForm.items];
                      next[idx] = { ...it, serviceId: e.target.value, description: svc ? svc.name : it.description, price: svc ? svc.price : it.price };
                      setPlanForm({ ...planForm, items: next });
                    }}
                  >
                    <option value="">— بانک خدمات —</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({faMoney(s.price)})</option>
                    ))}
                  </select>
                  <input className="input col-span-12 !py-1.5 !text-xs sm:col-span-4" placeholder="شرح" value={it.description}
                    onChange={(e) => { const next = [...planForm.items]; next[idx] = { ...it, description: e.target.value }; setPlanForm({ ...planForm, items: next }); }} />
                  <input className="input col-span-4 !py-1.5 !text-xs sm:col-span-1" placeholder="دندان" value={it.toothNumber}
                    onChange={(e) => { const next = [...planForm.items]; next[idx] = { ...it, toothNumber: e.target.value.replace(/\D/g, '') }; setPlanForm({ ...planForm, items: next }); }} />
                  <input className="input col-span-5 !py-1.5 !text-xs sm:col-span-2" placeholder="مبلغ" value={it.price || ''}
                    onChange={(e) => { const next = [...planForm.items]; next[idx] = { ...it, price: e.target.value.replace(/\D/g, '') }; setPlanForm({ ...planForm, items: next }); }} />
                  <input className="input col-span-3 !py-1.5 !text-xs sm:col-span-1" placeholder="تعداد" value={it.quantity}
                    onChange={(e) => { const next = [...planForm.items]; next[idx] = { ...it, quantity: e.target.value.replace(/\D/g, '') }; setPlanForm({ ...planForm, items: next }); }} />
                </div>
              ))}
              <button
                className="btn btn-outline w-full !py-1.5"
                onClick={() => setPlanForm({ ...planForm, items: [...planForm.items, { serviceId: '', toothNumber: '', description: '', price: 0, quantity: 1 }] })}
              >
                + افزودن قلم
              </button>
              <div className="tnum flex justify-between rounded-lg px-3 py-2 text-sm font-extrabold" style={{ background: 'color-mix(in srgb, var(--primary) 12%, transparent)', color: 'var(--primary)' }}>
                <span>جمع کل</span>
                <span>{faMoney(planForm.items.reduce((s, i) => s + (Number(i.price) || 0) * (Number(i.quantity) || 1), 0))}</span>
              </div>
            </>
          ) : (
            <>
              <Field label="خدمت">
                <select
                  className="input"
                  value={tForm.serviceId}
                  onChange={(e) => {
                    const svc = services.find((s) => s.id === e.target.value);
                    setTForm({ ...tForm, serviceId: e.target.value, description: svc ? svc.name : tForm.description, price: svc ? svc.price : tForm.price });
                  }}
                >
                  <option value="">— انتخاب از بانک خدمات —</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({faMoney(s.price)})</option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="دندان (FDI)">
                  <input className="input tnum" placeholder="مثلاً 36" value={tForm.toothNumber}
                    onChange={(e) => setTForm({ ...tForm, toothNumber: e.target.value.replace(/\D/g, '') })} />
                </Field>
                <Field label="وضعیت">
                  <select className="input" value={tForm.status} onChange={(e) => setTForm({ ...tForm, status: e.target.value })}>
                    {['PLANNED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED'].map((s) => (
                      <option key={s} value={s}>{TREATMENT_STATUSES[s].label}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="شرح درمان">
                <input className="input" value={tForm.description} onChange={(e) => setTForm({ ...tForm, description: e.target.value })} />
              </Field>
              <Field label="مبلغ (ریال)">
                <input className="input tnum" dir="ltr" value={tForm.price || ''} onChange={(e) => setTForm({ ...tForm, price: e.target.value.replace(/\D/g, '') })} />
              </Field>
            </>
          )}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn btn-outline" onClick={() => setShowCreate(false)}>انصراف</button>
          <button
            className="btn btn-primary"
            disabled={saving || !(view === 'plans' ? planForm.patientId && planForm.title : tForm.patientId)}
            onClick={view === 'plans' ? createPlan : createTreatment}
          >
            {saving ? 'در حال ثبت…' : 'ثبت'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
