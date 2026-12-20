'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, Spinner, EmptyState, Modal, Field } from '@/components/ui';
import { useAuth, pushToast } from '@/components/Providers';
import { faDate, faNum, ROLE_LABELS } from '@/lib/format';
import { Icon } from '@/components/icons';

type PatientRow = {
  id: string; code: string; firstName: string; lastName: string; phone: string;
  gender: string; birthDate?: string; createdAt: string;
  _count?: { appointments: number; invoices: number; treatmentPlans: number };
};

function PatientsInner() {
  const { session } = useAuth();
  const params = useSearchParams();
  const role = session?.user?.role || 'PATIENT';
  const [rows, setRows] = useState<PatientRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const autoFocusSearch = params.get('focus') === '1';

  const [form, setForm] = useState({
    firstName: '', lastName: '', phone: '', nationalId: '', gender: 'FEMALE', birthDate: '', notes: '',
    allergy: '', condition: '', medication: '',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const canCreate = ['ADMIN', 'MANAGER', 'DENTIST', 'RECEPTION'].includes(role);

  async function load(p = page, s = search) {
    setLoading(true);
    try {
      const data = await api<{ items: PatientRow[]; total: number }>('/patients', { query: { page: p, limit: 20, search: s } });
      setRows(data.items);
      setTotal(data.total);
      setError('');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => load(1, search), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  async function create() {
    setSaving(true);
    setFormError('');
    try {
      const body: any = {
        firstName: form.firstName, lastName: form.lastName, phone: form.phone,
        nationalId: form.nationalId || undefined, gender: form.gender,
        birthDate: form.birthDate || undefined, notes: form.notes || undefined,
      };
      if (form.allergy) body.allergies = [form.allergy];
      if (form.condition) body.conditions = [form.condition];
      if (form.medication) body.medications = [form.medication];
      await api('/patients', { method: 'POST', body });
      pushToast('پرونده بیمار با موفقیت ساخته شد', 'success');
      setShowCreate(false);
      setForm({ firstName: '', lastName: '', phone: '', nationalId: '', gender: 'FEMALE', birthDate: '', notes: '', allergy: '', condition: '', medication: '' });
      load(1, search);
    } catch (e: any) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const pages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">پرونده بیماران</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            {faNum(total)} پرونده ثبت شده {role !== 'PATIENT' && `— نقش شما: ${ROLE_LABELS[role]}`}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-auto">
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center" style={{ color: 'var(--muted)' }}>
              <Icon name="search" size={15} />
            </span>
            <input
              className="input !pr-9 sm:min-w-[260px]"
              placeholder="نام، موبایل، کد پرونده، کد ملی…"
              value={search}
              autoFocus={autoFocusSearch}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {canCreate && (
            <button className="btn btn-primary w-full shrink-0 whitespace-nowrap sm:w-auto" onClick={() => setShowCreate(true)}>
              <Icon name="plus" size={15} /> بیمار جدید
            </button>
          )}
        </div>
      </div>

      <Card className="!p-0 overflow-hidden">
        {loading ? (
          <Spinner />
        ) : error ? (
          <div className="p-4 text-sm text-red-600">{error}</div>
        ) : rows.length === 0 ? (
          <div className="p-6">
            <EmptyState title="بیماری پیدا نشد" hint="جست‌وجو را تغییر دهید یا پرونده جدیدی بسازید" />
          </div>
        ) : (
          <>
            {/* نمای موبایل: کارت هر بیمار */}
            <div className="divide-y md:hidden" style={{ borderColor: 'var(--border)' }}>
              {rows.map((p) => (
                <div key={p.id} className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold">
                        {p.firstName} {p.lastName}
                      </div>
                      <div className="tnum mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span dir="ltr" className="font-bold" style={{ color: 'var(--primary)' }}>{p.code}</span>
                        <span dir="ltr" style={{ color: 'var(--muted)' }}>{p.phone}</span>
                      </div>
                    </div>
                    <span
                      className="inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={
                        p.gender === 'MALE'
                          ? { color: '#0369a1', background: '#e0f2fe' }
                          : p.gender === 'FEMALE'
                            ? { color: '#be185d', background: '#fce7f3' }
                            : { color: '#475569', background: '#e2e8f0' }
                      }
                    >
                      {p.gender === 'MALE' ? 'مرد' : p.gender === 'FEMALE' ? 'زن' : 'سایر'}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="tnum flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]" style={{ color: 'var(--muted)' }}>
                      <span>{faNum(p._count?.appointments || 0)} نوبت</span>
                      <span>{faNum(p._count?.treatmentPlans || 0)} طرح درمان</span>
                      <span>ثبت: {faDate(p.createdAt)}</span>
                    </div>
                    <Link href={`/patients/${p.id}`} className="btn btn-primary shrink-0 !px-3 !py-1.5 !text-xs">
                      مشاهده پرونده
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* نمای دسکتاپ: جدول */}
            <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-right text-xs" style={{ color: 'var(--muted)', background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                  <th className="p-3 font-bold">کد پرونده</th>
                  <th className="p-3 font-bold">نام بیمار</th>
                  <th className="p-3 font-bold">موبایل</th>
                  <th className="p-3 font-bold">جنسیت</th>
                  <th className="p-3 font-bold">نوبت‌ها</th>
                  <th className="p-3 font-bold">طرح درمان</th>
                  <th className="p-3 font-bold">تاریخ ثبت</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="border-t transition hover:opacity-90" style={{ borderColor: 'var(--border)' }}>
                    <td className="tnum p-3 text-xs font-bold" dir="ltr" style={{ color: 'var(--primary)' }}>{p.code}</td>
                    <td className="p-3 font-bold">
                      {p.firstName} {p.lastName}
                    </td>
                    <td className="tnum p-3 text-xs" dir="ltr">{p.phone}</td>
                    <td className="p-3 text-xs">{p.gender === 'MALE' ? 'مرد' : p.gender === 'FEMALE' ? 'زن' : 'سایر'}</td>
                    <td className="tnum p-3 text-xs">{faNum(p._count?.appointments || 0)}</td>
                    <td className="tnum p-3 text-xs">{faNum(p._count?.treatmentPlans || 0)}</td>
                    <td className="tnum p-3 text-xs" style={{ color: 'var(--muted)' }}>{faDate(p.createdAt)}</td>
                    <td className="p-3 text-left">
                      <Link href={`/patients/${p.id}`} className="btn btn-outline !py-1 !px-2.5 !text-xs">
                        مشاهده پرونده
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
      </Card>

      {pages > 1 && !loading && (
        <div className="flex items-center justify-center gap-2">
          <button className="btn btn-outline !py-1.5" disabled={page <= 1} onClick={() => { const p = page - 1; setPage(p); load(p); }}>قبلی</button>
          <span className="tnum text-xs font-bold" style={{ color: 'var(--muted)' }}>
            صفحه {faNum(page)} از {faNum(pages)}
          </span>
          <button className="btn btn-outline !py-1.5" disabled={page >= pages} onClick={() => { const p = page + 1; setPage(p); load(p); }}>بعدی</button>
        </div>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="ثبت پرونده بیمار جدید" wide>
        <div className="grid max-h-[70vh] grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2">
          <Field label="نام *">
            <input className="input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
          </Field>
          <Field label="نام خانوادگی *">
            <input className="input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
          </Field>
          <Field label="شماره موبایل *" hint="09xxxxxxxxx">
            <input className="input tnum" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="09121234567" />
          </Field>
          <Field label="کد ملی">
            <input className="input tnum" dir="ltr" value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} />
          </Field>
          <Field label="جنسیت">
            <select className="input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
              <option value="FEMALE">زن</option>
              <option value="MALE">مرد</option>
              <option value="OTHER">سایر</option>
            </select>
          </Field>
          <Field label="تاریخ تولد">
            <input className="input" type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
          </Field>
          <Field label="آلرژی شناخته‌شده">
            <input className="input" value={form.allergy} onChange={(e) => setForm({ ...form, allergy: e.target.value })} placeholder="مثلاً پنی‌سیلین" />
          </Field>
          <Field label="بیماری زمینه‌ای">
            <input className="input" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} placeholder="مثلاً دیابت" />
          </Field>
          <Field label="داروی مصرفی">
            <input className="input" value={form.medication} onChange={(e) => setForm({ ...form, medication: e.target.value })} />
          </Field>
          <Field label="توضیحات">
            <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          {formError && (
            <div className="sm:col-span-2 rounded-lg px-3 py-2 text-xs font-bold text-red-600" style={{ background: '#fee2e2' }}>
              {formError}
            </div>
          )}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn btn-outline" onClick={() => setShowCreate(false)}>انصراف</button>
          <button className="btn btn-primary" onClick={create} disabled={saving || !form.firstName || !form.lastName || !form.phone}>
            {saving ? 'در حال ثبت…' : 'ثبت پرونده'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

export default function PatientsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <PatientsInner />
    </Suspense>
  );
}
