'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth, pushToast } from '@/components/Providers';
import { Card, CardTitle, Spinner, EmptyState, Badge, Tabs, Modal, Field, ConfirmButton } from '@/components/ui';
import { Icon } from '@/components/icons';
import { faDate, faMoney, faMoneyShort, faNum, INVOICE_STATUSES, TREATMENT_STATUSES } from '@/lib/format';
import { PrintHeader, PrintFooter } from '@/components/Print';

const EXPENSE_LABELS: Record<string, string> = {
  RENT: 'اجاره', SALARY: 'حقوق', UTILITIES: 'قبوض', MATERIALS: 'مواد مصرفی',
  EQUIPMENT: 'تجهیزات', MARKETING: 'تبلیغات', OTHER: 'سایر',
};

export default function BillingPage() {
  const { session } = useAuth();
  const role = session?.user?.role || 'ACCOUNTANT';
  const canManage = ['ADMIN', 'MANAGER', 'ACCOUNTANT'].includes(role);
  const canPay = ['ADMIN', 'MANAGER', 'RECEPTION', 'ACCOUNTANT'].includes(role);

  const [view, setView] = useState<'invoices' | 'expenses' | 'settlements'>('invoices');
  const [invoices, setInvoices] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [revenue, setRevenue] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const [showInvoice, setShowInvoice] = useState(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [invForm, setInvForm] = useState<any>({
    patientId: '', discount: 0,
    items: [{ serviceId: '', description: '', quantity: 1, unitPrice: 0 }],
  });
  const [payFor, setPayFor] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('CASH');
  const [showExpense, setShowExpense] = useState(false);
  const [expForm, setExpForm] = useState({ title: '', amount: '', category: 'OTHER', note: '' });
  const [saving, setSaving] = useState(false);
  const [printTarget, setPrintTarget] = useState<string | null>(null);

  useEffect(() => {
    document.body.classList.toggle('print-one', !!printTarget);
    if (!printTarget) return;
    const t = setTimeout(() => window.print(), 100);
    return () => clearTimeout(t);
  }, [printTarget]);

  useEffect(() => {
    const reset = () => {
      setPrintTarget(null);
      document.body.classList.remove('print-one');
    };
    window.addEventListener('afterprint', reset);
    return () => window.removeEventListener('afterprint', reset);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [i, r] = await Promise.all([
        api<any[]>('/billing/invoices', { query: { status: status || undefined } }),
        api<any>('/reports/revenue').catch(() => null),
      ]);
      setInvoices(i);
      setRevenue(r);
      if (canManage) {
        const [e, s] = await Promise.all([
          api<any[]>('/billing/expenses').catch(() => []),
          api<any[]>('/billing/settlements').catch(() => []),
        ]);
        setExpenses(e);
        setSettlements(s);
      }
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [status, canManage]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!showInvoice) return;
    Promise.all([
      api<any>('/patients', { query: { limit: 100 } }),
      api<any[]>('/catalog/services'),
    ])
      .then(([p, s]) => { setPatients(p.items); setServices(s); })
      .catch(() => undefined);
  }, [showInvoice]);

  async function createInvoice() {
    setSaving(true);
    try {
      const inv = await api('/billing/invoices', {
        method: 'POST',
        body: {
          patientId: invForm.patientId,
          discount: Number(invForm.discount) || 0,
          items: invForm.items
            .filter((i) => i.serviceId || i.description)
            .map((i) => ({
              serviceId: i.serviceId || undefined,
              description: i.description || undefined,
              quantity: Number(i.quantity) || 1,
              unitPrice: Number(i.unitPrice) || 0,
            })),
        },
      });
      pushToast(`فاکتور ${inv.number} صادر شد`, 'success');
      setShowInvoice(false);
      setInvForm({ patientId: '', discount: 0, items: [{ serviceId: '', description: '', quantity: 1, unitPrice: 0 }] });
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function pay() {
    setSaving(true);
    try {
      await api(`/billing/invoices/${payFor.id}/payments`, {
        method: 'POST',
        body: { amount: Number(payAmount), method: payMethod },
      });
      pushToast('پرداخت ثبت شد', 'success');
      setPayFor(null);
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function createExpense() {
    setSaving(true);
    try {
      await api('/billing/expenses', {
        method: 'POST',
        body: { title: expForm.title, amount: Number(expForm.amount), category: expForm.category, note: expForm.note || undefined },
      });
      pushToast('هزینه ثبت شد', 'success');
      setShowExpense(false);
      setExpForm({ title: '', amount: '', category: 'OTHER', note: '' });
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function createSettlement() {
    const dentists = await api<any[]>('/organization/dentists').catch(() => []);
    if (!dentists.length) return pushToast('پزشکی ثبت نشده است', 'error');
    const d = dentists[0];
    const from = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toISOString().slice(0, 10);
    const to = new Date(new Date().getFullYear(), new Date().getMonth(), 0).toISOString().slice(0, 10);
    try {
      const s = await api('/billing/settlements', {
        method: 'POST',
        body: { dentistId: d.id, periodFrom: from, periodTo: to, note: 'تسویه ماهانه خودکار' },
      });
      pushToast(`تسویه ${s.commissionAmount.toLocaleString('fa-IR')} ریال برای ${d.user.firstName} ${d.user.lastName} ثبت شد`, 'success');
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    }
  }

  const filtered = invoices.filter(
    (i) =>
      !search ||
      i.number.includes(search) ||
      `${i.patient.firstName} ${i.patient.lastName}`.includes(search) ||
      i.patient.phone?.includes(search),
  );

  const totalIncome = revenue?.totalIncome ?? 0;
  const totalExpense = revenue?.totalExpense ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">مالی، فاکتور و حسابداری</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            همه مبالغ به ریال و با اعداد صحیح (بدون اعشار) ثبت می‌شوند
          </p>
        </div>
        <div className="flex gap-2">
          {canManage && (
            <button className="btn btn-outline" onClick={() => setShowExpense(true)}>
              <Icon name="plus" size={15} /> ثبت هزینه
            </button>
          )}
          {canPay && (
            <button className="btn btn-primary" onClick={() => setShowInvoice(true)}>
              <Icon name="plus" size={15} /> فاکتور جدید
            </button>
          )}
        </div>
      </div>

      {revenue && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="card p-4">
            <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>دریافتی (۳۰ روز)</div>
            <div className="tnum mt-1 text-lg font-extrabold" style={{ color: '#16a34a' }}>{faMoneyShort(totalIncome)}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>هزینه‌ها (۳۰ روز)</div>
            <div className="tnum mt-1 text-lg font-extrabold" style={{ color: '#dc2626' }}>{faMoneyShort(totalExpense)}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>سود خالص</div>
            <div className="tnum mt-1 text-lg font-extrabold" style={{ color: 'var(--primary)' }}>{faMoneyShort(totalIncome - totalExpense)}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>صورتحساب‌ها</div>
            <div className="tnum mt-1 text-lg font-extrabold">{faNum(revenue.invoiceCount)} فاکتور</div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>کل {faMoneyShort(revenue.invoiceTotal)} · وصولی {faMoneyShort(revenue.invoicePaid)}</div>
          </div>
        </div>
      )}

      <Tabs
        tabs={[
          { id: 'invoices', label: `فاکتورها (${invoices.length})` },
          { id: 'expenses', label: `هزینه‌ها (${expenses.length})` },
          { id: 'settlements', label: `تسویه پزشکان (${settlements.length})` },
        ]}
        active={view}
        onChange={(v) => setView(v as any)}
      />

      {loading ? (
        <Spinner />
      ) : view === 'invoices' ? (
        <>
          <div className="flex flex-wrap gap-2">
            <input className="input !w-auto flex-1 !py-1.5 !text-xs" placeholder="جست‌وجوی شماره فاکتور یا نام بیمار…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="input !w-auto !py-1.5 !text-xs" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">همه وضعیت‌ها</option>
              {Object.entries(INVOICE_STATUSES).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState
                title="فاکتوری پیدا نشد"
                hint="فاکتور از طرح درمان یا این صفحه قابل صدور است"
                action={canPay ? <button className="btn btn-primary mt-2" onClick={() => setShowInvoice(true)}>صدور فاکتور</button> : undefined}
              />
            </Card>
          ) : (
            <div className="space-y-3">
              {filtered.map((inv) => {
                const st = INVOICE_STATUSES[inv.status] || INVOICE_STATUSES.ISSUED;
                const remaining = inv.total - inv.paidAmount;
                return (
                  <Card key={inv.id} className={`print-area ${printTarget === inv.id ? 'print-active' : ''}`}>
                    <PrintHeader
                      section="فاکتور"
                      patientName={`${inv.patient.firstName} ${inv.patient.lastName}`}
                      patientCode={inv.patient.code}
                      extra={`شماره فاکتور: ${inv.number}`}
                    />
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="tnum text-sm font-extrabold" dir="ltr">{inv.number}</span>
                          <Badge label={st.label} color={st.color} bg={st.bg} />
                          <button
                            className="btn btn-ghost !px-2 !py-1 !text-[11px] no-print"
                            onClick={() => setPrintTarget(inv.id)}
                            title="چاپ این فاکتور یا ذخیره به‌صورت PDF"
                          >
                            🖨 پرینت فاکتور
                          </button>
                        </div>
                        <div className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                          <Link href={`/patients/${inv.patient.id}`} className="font-bold" style={{ color: 'var(--primary)' }}>
                            {inv.patient.firstName} {inv.patient.lastName}
                          </Link>
                          {' · '}{faDate(inv.issuedAt)}
                          {inv.notes ? ` · ${inv.notes}` : ''}
                        </div>
                      </div>
                      <div className="tnum text-left text-xs">
                        <div>کل: <b>{faMoney(inv.total)}</b> {inv.discount > 0 && <span style={{ color: 'var(--muted)' }}>(تخفیف {faMoney(inv.discount)})</span>}</div>
                        <div style={{ color: 'var(--muted)' }}>پرداخت‌شده: {faMoney(inv.paidAmount)}</div>
                        <div style={{ color: remaining > 0 ? '#d97706' : '#16a34a' }}><b>مانده: {faMoney(remaining)}</b></div>
                      </div>
                    </div>

                    <table className="mt-3 w-full text-xs">
                      <tbody>
                        {inv.items.map((it: any) => (
                          <tr key={it.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                            <td className="p-2 font-bold">{it.description}</td>
                            <td className="tnum p-2">×{it.quantity.toLocaleString('fa-IR')}</td>
                            <td className="tnum p-2 text-left">{faMoney(it.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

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
                      <div className="mt-3 flex gap-2">
                        <button className="btn btn-primary !py-1.5 !text-xs" onClick={() => { setPayFor(inv); setPayAmount(String(remaining)); }}>
                          ثبت پرداخت
                        </button>
                        {(!inv.installments || inv.installments.length === 0) && (
                          <button
                            className="btn btn-outline !py-1.5 !text-xs"
                            onClick={async () => {
                              try {
                                await api(`/billing/invoices/${inv.id}/installments`, {
                                  method: 'POST',
                                  body: { count: 3, firstDueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10) },
                                });
                                pushToast('اقساط ۳ ماهه ثبت شد', 'success');
                                load();
                              } catch (e: any) {
                                pushToast(e.message, 'error');
                              }
                            }}
                          >
                            تقسیم به ۳ قسط
                          </button>
                        )}
                        {canManage && inv.paidAmount === 0 && (
                          <ConfirmButton
                            className="btn btn-outline !py-1.5 !text-xs"
                            confirmText="لغو شود؟"
                            onConfirm={async () => {
                              try {
                                await api(`/billing/invoices/${inv.id}/cancel`, { method: 'POST' });
                                pushToast('فاکتور لغو شد', 'success');
                                load();
                              } catch (e: any) {
                                pushToast(e.message, 'error');
                              }
                            }}
                          >
                            لغو فاکتور
                          </ConfirmButton>
                        )}
                      </div>
                    )}
                    <PrintFooter />
                  </Card>
                );
              })}
            </div>
          )}
        </>
      ) : view === 'expenses' ? (
        <Card>
          <CardTitle>هزینه‌های کلینیک</CardTitle>
          {!canManage ? (
            <EmptyState title="دسترسی محدود" hint="مشاهده هزینه‌ها فقط برای مدیر و حسابدار مجاز است" />
          ) : expenses.length === 0 ? (
            <EmptyState title="هزینه‌ای ثبت نشده" action={<button className="btn btn-primary mt-2" onClick={() => setShowExpense(true)}>ثبت هزینه</button>} />
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr style={{ color: 'var(--muted)' }}>
                  <th className="p-2 text-right font-bold">عنوان</th>
                  <th className="p-2 text-right font-bold">دسته</th>
                  <th className="p-2 text-right font-bold">مبلغ</th>
                  <th className="p-2 text-right font-bold">تاریخ</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((e) => (
                  <tr key={e.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                    <td className="p-2 font-bold">{e.title}</td>
                    <td className="p-2">{EXPENSE_LABELS[e.category] || e.category}</td>
                    <td className="tnum p-2" style={{ color: '#dc2626' }}>{faMoney(e.amount)}</td>
                    <td className="tnum p-2" style={{ color: 'var(--muted)' }}>{faDate(e.spentAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      ) : (
        <Card>
          <CardTitle action={canManage ? <button className="btn btn-outline !py-1 !text-xs" onClick={createSettlement}>تسویه ماهانه</button> : undefined}>
            تسویه حساب پزشکان
          </CardTitle>
          {!canManage ? (
            <EmptyState title="دسترسی محدود" hint="تسویه فقط برای مدیر و حسابدار مجاز است" />
          ) : settlements.length === 0 ? (
            <EmptyState title="تسویه‌ای ثبت نشده" hint="مبنای محاسبه: درمان‌های تکمیل‌شده پزشک در بازه × درصد کارمزد" />
          ) : (
            <div className="space-y-2">
              {settlements.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl p-3" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                  <div className="min-w-0 flex-1 text-xs">
                    <b>{s.dentist.user.firstName} {s.dentist.user.lastName}</b>
                    <div style={{ color: 'var(--muted)' }}>
                      {faDate(s.periodFrom)} تا {faDate(s.periodTo)} · کارمزد {faNum(s.commissionRate)}٪
                    </div>
                  </div>
                  <div className="tnum text-left text-xs">
                    <div>فروش: {faMoney(s.grossAmount)}</div>
                    <b style={{ color: 'var(--primary)' }}>سهم پزشک: {faMoney(s.commissionAmount)}</b>
                  </div>
                  {s.status === 'COMPLETED' ? (
                    <Badge label="پرداخت‌شده" color="#16a34a" bg="#dcfce7" />
                  ) : canManage ? (
                    <button
                      className="btn btn-primary !py-1 !text-xs"
                      onClick={async () => {
                        try {
                          await api(`/billing/settlements/${s.id}/pay`, { method: 'PATCH' });
                          pushToast('تسویه پرداخت شد', 'success');
                          load();
                        } catch (e: any) {
                          pushToast(e.message, 'error');
                        }
                      }}
                    >
                      پرداخت
                    </button>
                  ) : (
                    <Badge label="در انتظار" color="#d97706" bg="#fef3c7" />
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* invoice modal */}
      <Modal open={showInvoice} onClose={() => setShowInvoice(false)} title="صدور فاکتور جدید" wide>
        <div className="max-h-[70vh] space-y-3 overflow-y-auto">
          <Field label="بیمار *">
            <select className="input" value={invForm.patientId} onChange={(e) => setInvForm({ ...invForm, patientId: e.target.value })}>
              <option value="">— انتخاب بیمار —</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.code})</option>
              ))}
            </select>
          </Field>
          {invForm.items.map((it, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 rounded-xl p-2" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
              <select
                className="input col-span-12 !py-1.5 !text-xs sm:col-span-5"
                value={it.serviceId}
                onChange={(e) => {
                  const svc = services.find((s) => s.id === e.target.value);
                  const next = [...invForm.items];
                  next[idx] = { ...it, serviceId: e.target.value, description: svc ? svc.name : it.description, unitPrice: svc ? svc.price : it.unitPrice };
                  setInvForm({ ...invForm, items: next });
                }}
              >
                <option value="">— بانک خدمات —</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({faMoney(s.price)})</option>
                ))}
              </select>
              <input className="input col-span-12 !py-1.5 !text-xs sm:col-span-4" placeholder="شرح" value={it.description}
                onChange={(e) => { const next = [...invForm.items]; next[idx] = { ...it, description: e.target.value }; setInvForm({ ...invForm, items: next }); }} />
              <input className="input col-span-4 !py-1.5 !text-xs sm:col-span-1" placeholder="تعداد" value={it.quantity}
                onChange={(e) => { const next = [...invForm.items]; next[idx] = { ...it, quantity: e.target.value.replace(/\D/g, '') }; setInvForm({ ...invForm, items: next }); }} />
              <input className="input col-span-8 !py-1.5 !text-xs sm:col-span-2" placeholder="مبلغ واحد" value={it.unitPrice || ''}
                onChange={(e) => { const next = [...invForm.items]; next[idx] = { ...it, unitPrice: e.target.value.replace(/\D/g, '') }; setInvForm({ ...invForm, items: next }); }} />
            </div>
          ))}
          <button
            className="btn btn-outline w-full !py-1.5"
            onClick={() => setInvForm({ ...invForm, items: [...invForm.items, { serviceId: '', description: '', quantity: 1, unitPrice: 0 }] })}
          >
            + افزودن قلم
          </button>
          <div className="grid grid-cols-2 gap-3">
            <Field label="تخفیف (ریال)">
              <input className="input tnum" dir="ltr" value={invForm.discount || ''} onChange={(e) => setInvForm({ ...invForm, discount: e.target.value.replace(/\D/g, '') })} />
            </Field>
            <div className="tnum flex items-end justify-between rounded-lg px-3 py-2 text-sm font-extrabold" style={{ background: 'color-mix(in srgb, var(--primary) 12%, transparent)', color: 'var(--primary)' }}>
              <span>جمع</span>
              <span>{faMoney(Math.max(0, invForm.items.reduce((s, i) => s + (Number(i.unitPrice) || 0) * (Number(i.quantity) || 1), 0) - (Number(invForm.discount) || 0)))}</span>
            </div>
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn btn-outline" onClick={() => setShowInvoice(false)}>انصراف</button>
          <button className="btn btn-primary" onClick={createInvoice} disabled={saving || !invForm.patientId || invForm.items.filter((i) => i.serviceId || i.description).length === 0}>
            {saving ? 'در حال صدور…' : 'صدور فاکتور'}
          </button>
        </div>
      </Modal>

      {/* payment modal */}
      <Modal open={!!payFor} onClose={() => setPayFor(null)} title={`ثبت پرداخت — ${payFor?.number || ''}`}>
        <div className="space-y-3">
          <Field label="مبلغ (ریال) *">
            <input className="input tnum" dir="ltr" value={payAmount} onChange={(e) => setPayAmount(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="روش پرداخت">
            <select className="input" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
              <option value="CASH">نقدی</option>
              <option value="CARD">کارت به کارت</option>
              <option value="ONLINE">پرداخت آنلاین</option>
              <option value="INSTALLMENT">اقساط</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2">
            <button className="btn btn-outline" onClick={() => setPayFor(null)}>انصراف</button>
            <button className="btn btn-primary" onClick={pay} disabled={saving || !payAmount || Number(payAmount) <= 0}>
              {saving ? 'در حال ثبت…' : 'ثبت پرداخت'}
            </button>
          </div>
        </div>
      </Modal>

      {/* expense modal */}
      <Modal open={showExpense} onClose={() => setShowExpense(false)} title="ثبت هزینه کلینیک">
        <div className="space-y-3">
          <Field label="عنوان هزینه *">
            <input className="input" value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} placeholder="مثلاً خرید مواد مصرفی" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="مبلغ (ریال) *">
              <input className="input tnum" dir="ltr" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value.replace(/\D/g, '') })} />
            </Field>
            <Field label="دسته‌بندی">
              <select className="input" value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}>
                {Object.entries(EXPENSE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="توضیح">
            <input className="input" value={expForm.note} onChange={(e) => setExpForm({ ...expForm, note: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <button className="btn btn-outline" onClick={() => setShowExpense(false)}>انصراف</button>
            <button className="btn btn-primary" onClick={createExpense} disabled={saving || !expForm.title || !expForm.amount}>
              {saving ? '…' : 'ثبت هزینه'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
