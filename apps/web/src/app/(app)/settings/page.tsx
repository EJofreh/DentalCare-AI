'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth, pushToast } from '@/components/Providers';
import { Card, CardTitle, Spinner, EmptyState, Badge, Tabs, Modal, Field, ConfirmButton } from '@/components/ui';
import { Icon } from '@/components/icons';
import { faDateTime, faNum, ROLE_LABELS } from '@/lib/format';

const ROLE_COLORS: Record<string, { color: string; bg: string }> = {
  ADMIN: { color: '#7c3aed', bg: '#ede9fe' },
  MANAGER: { color: '#0369a1', bg: '#e0f2fe' },
  DENTIST: { color: '#0f766e', bg: '#ccfbf1' },
  RECEPTION: { color: '#b45309', bg: '#fef3c7' },
  ACCOUNTANT: { color: '#166534', bg: '#dcfce7' },
  PATIENT: { color: '#64748b', bg: '#e2e8f0' },
};

export default function SettingsPage() {
  const { session } = useAuth();
  const me = session?.user;
  const [view, setView] = useState<'branding' | 'users' | 'org' | 'audit'>('branding');

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold">تنظیمات، کاربران و ممیزی</h1>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          ورودی: {me?.email} · نقش: {ROLE_LABELS[me?.role || ''] || me?.role}
        </p>
      </div>

      <Tabs
        tabs={[
          { id: 'branding', label: 'نام و برندینگ' },
          { id: 'users', label: 'کاربران' },
          { id: 'org', label: 'سازمان و شعبه‌ها' },
          { id: 'audit', label: 'گزارش ممیزی' },
        ]}
        active={view}
        onChange={(v) => setView(v as any)}
      />

      {view === 'branding' && <BrandingTab />}
      {view === 'users' && <UsersTab />}
      {view === 'org' && <OrgTab />}
      {view === 'audit' && <AuditTab />}
    </div>
  );
}

/* ---------------- نام و برندینگ ---------------- */

function BrandingTab() {
  const { branding, updateBranding, session } = useAuth();
  const canEdit = ['ADMIN', 'MANAGER'].includes(session?.user?.role || '');
  const [form, setForm] = useState({
    appName: branding.appName || '',
    clinicName: branding.clinicName || '',
    phone: branding.phone || '',
    address: branding.address || '',
    printFooter: branding.printFooter || '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      appName: branding.appName || '',
      clinicName: branding.clinicName || '',
      phone: branding.phone || '',
      address: branding.address || '',
      printFooter: branding.printFooter || '',
    });
  }, [branding]);

  async function save() {
    setSaving(true);
    try {
      const res = await api<any>('/organization/branding', { method: 'PATCH', body: form });
      updateBranding(res);
      pushToast('نام برنامه و کلینیک ذخیره شد', 'success');
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardTitle>نام برنامه و نام کلینیک</CardTitle>
        <p className="mb-3 text-[11px]" style={{ color: 'var(--muted)' }}>
          این نام‌ها در سایدبار، صفحه ورود، عنوان مرورگر و سربرگ/پانوشت همهٔ خروجی‌های چاپی (پرونده بیمار، فاکتور و گزارش‌ها) استفاده می‌شوند.
        </p>
        {!canEdit && (
          <div
            className="mb-3 rounded-xl px-3 py-2 text-[11px] font-bold"
            style={{ background: '#fef3c7', color: '#92400e' }}
          >
            فقط مدیر یا مدیر ارشد می‌تواند نام برنامه و کلینیک را تغییر دهد. مقادیر فعلی به‌صورت فقط‌خواندنی نمایش داده می‌شوند.
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="نام برنامه (برند) *">
            <input
              className="input"
              value={form.appName}
              disabled={!canEdit}
              onChange={(e) => setForm({ ...form, appName: e.target.value })}
              placeholder="مثلاً DentalCare AI"
            />
          </Field>
          <Field label="نام کلینیک *">
            <input
              className="input"
              value={form.clinicName}
              disabled={!canEdit}
              onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
              placeholder="مثلاً کلینیک دندان‌پزشکی دنتال‌کیر"
            />
          </Field>
          <Field label="تلفن کلینیک">
            <input
              className="input tnum"
              dir="ltr"
              value={form.phone}
              disabled={!canEdit}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="021-88776655"
            />
          </Field>
          <Field label="آدرس کلینیک">
            <input
              className="input"
              value={form.address}
              disabled={!canEdit}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="تهران، خیابان …"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="متن پانوشت چاپ">
              <textarea
                className="input"
                rows={2}
                value={form.printFooter}
                disabled={!canEdit}
                onChange={(e) => setForm({ ...form, printFooter: e.target.value })}
                placeholder="مثلاً این پرونده توسط سامانه … تولید شده است"
              />
            </Field>
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <button
            className="btn btn-primary"
            onClick={save}
            disabled={saving || !canEdit || !form.appName.trim() || !form.clinicName.trim()}
          >
            {saving ? 'در حال ذخیره…' : 'ذخیره نام‌ها'}
          </button>
        </div>
      </Card>

      <Card>
        <CardTitle>پیش‌نمایش</CardTitle>
        <div className="rounded-xl p-3" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl text-lg text-white" style={{ background: 'var(--primary)' }}>
              🦷
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold">{form.appName || '—'}</div>
              <div className="truncate text-[10px]" style={{ color: 'var(--muted)' }}>
                {form.clinicName || '—'}
              </div>
            </div>
          </div>
        </div>
        <div className="mt-3 rounded-xl border p-3 text-center text-[11px]" style={{ borderColor: 'var(--border)' }}>
          <div className="text-sm font-extrabold">{form.clinicName || 'نام کلینیک'}</div>
          <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
            {form.appName}
            {form.phone ? ` · ${form.phone}` : ''}
          </div>
          <div className="mt-2 border-t pt-2 text-[10px]" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
            {form.printFooter || 'متن پانوشت چاپ در اینجا نمایش داده می‌شود'}
          </div>
        </div>
      </Card>
    </div>
  );
}

/* ---------------- کاربران ---------------- */

function UsersTab() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ email: '', password: '', firstName: '', lastName: '', phone: '', role: 'RECEPTION' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await api('/users'));
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function create() {
    setSaving(true);
    try {
      await api('/users', { method: 'POST', body: form });
      pushToast('کاربر ساخته شد', 'success');
      setShowCreate(false);
      setForm({ email: '', password: '', firstName: '', lastName: '', phone: '', role: 'RECEPTION' });
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function update(u: any, patch: any) {
    try {
      await api(`/users/${u.id}`, { method: 'PATCH', body: patch });
      pushToast('کاربر به‌روزرسانی شد', 'success');
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Icon name="plus" size={15} /> کاربر جدید
        </button>
      </div>

      {loading ? (
        <Spinner />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-right text-xs" style={{ color: 'var(--muted)', background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                  <th className="p-3 font-bold">نام</th>
                  <th className="p-3 font-bold">ایمیل</th>
                  <th className="p-3 font-bold">نقش</th>
                  <th className="p-3 font-bold">وضعیت</th>
                  <th className="p-3 font-bold">آخرین ورود</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const rc = ROLE_COLORS[u.role] || ROLE_COLORS.PATIENT;
                  return (
                    <tr key={u.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                      <td className="p-3">
                        <div className="text-xs font-bold">{u.firstName} {u.lastName}</div>
                        {u.phone && <div className="tnum text-[10px]" dir="ltr" style={{ color: 'var(--muted)' }}>{u.phone}</div>}
                      </td>
                      <td className="p-3 text-[11px]" dir="ltr" style={{ color: 'var(--muted)' }}>{u.email}</td>
                      <td className="p-3">
                        <select
                          className="input !w-auto !py-1 !text-[11px]"
                          value={u.role}
                          onChange={(e) => update(u, { role: e.target.value })}
                        >
                          {['ADMIN', 'MANAGER', 'DENTIST', 'RECEPTION', 'ACCOUNTANT', 'PATIENT'].map((r) => (
                            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        <button
                          className={`btn !py-1 !text-[11px] ${u.isActive ? 'btn-outline' : 'btn-primary'}`}
                          onClick={() => update(u, { isActive: !u.isActive })}
                        >
                          {u.isActive ? 'فعال' : 'غیرفعال'}
                        </button>
                      </td>
                      <td className="tnum p-3 text-[11px]" style={{ color: 'var(--muted)' }}>
                        {u.lastLoginAt ? faDateTime(u.lastLoginAt) : 'هرگز'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="ساخت کاربر جدید">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="نام *">
            <input className="input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
          </Field>
          <Field label="نام خانوادگی *">
            <input className="input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
          </Field>
          <Field label="ایمیل *">
            <input className="input" dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="رمز عبور *">
            <input className="input" dir="ltr" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <Field label="موبایل">
            <input className="input tnum" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="نقش">
            <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {['ADMIN', 'MANAGER', 'DENTIST', 'RECEPTION', 'ACCOUNTANT'].map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn btn-outline" onClick={() => setShowCreate(false)}>انصراف</button>
          <button
            className="btn btn-primary"
            onClick={create}
            disabled={saving || !form.email || !form.password || !form.firstName || !form.lastName}
          >
            {saving ? 'در حال ساخت…' : 'ساخت کاربر'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- سازمان ---------------- */

function OrgTab() {
  const [branches, setBranches] = useState<any[]>([]);
  const [chairs, setChairs] = useState<any[]>([]);
  const [dentists, setDentists] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [branchForm, setBranchForm] = useState({ name: '', address: '', phone: '' });
  const [chairForm, setChairForm] = useState({ name: '', branchId: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [b, c, d] = await Promise.all([
        api<any[]>('/organization/branches'),
        api<any[]>('/organization/chairs').catch(() => []),
        api<any[]>('/organization/dentists'),
      ]);
      setBranches(b);
      setChairs(c);
      setDentists(d);
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function addBranch() {
    setSaving(true);
    try {
      await api('/organization/branches', { method: 'POST', body: branchForm });
      pushToast('شعبه اضافه شد', 'success');
      setBranchForm({ name: '', address: '', phone: '' });
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function addChair() {
    setSaving(true);
    try {
      await api('/organization/chairs', { method: 'POST', body: { ...chairForm, branchId: chairForm.branchId || branches[0]?.id } });
      pushToast('یونیت اضافه شد', 'success');
      setChairForm({ name: '', branchId: '' });
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardTitle>شعبه‌ها</CardTitle>
        {branches.length === 0 ? (
          <EmptyState title="شعبه‌ای ثبت نشده" />
        ) : (
          <div className="space-y-2">
            {branches.map((b) => (
              <div key={b.id} className="rounded-xl p-3 text-xs" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                <div className="flex items-center justify-between">
                  <b className="text-sm">{b.name}</b>
                  {b.isMain && <Badge label="شعبه اصلی" color="#7c3aed" bg="#ede9fe" />}
                </div>
                <div className="mt-1" style={{ color: 'var(--muted)' }}>
                  {b.address || 'آدرس ثبت نشده'}
                  {b.phone && <span className="tnum mr-2" dir="ltr">{b.phone}</span>}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
          <input className="input !flex-1 !py-1.5 !text-xs" placeholder="نام شعبه" value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} />
          <input className="input !flex-1 !py-1.5 !text-xs" placeholder="آدرس" value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} />
          <input className="input !w-32 !py-1.5 !text-xs" dir="ltr" placeholder="تلفن" value={branchForm.phone} onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })} />
          <button className="btn btn-primary !py-1.5 !text-xs" onClick={addBranch} disabled={saving || !branchForm.name}>
            افزودن شعبه
          </button>
        </div>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardTitle>یونیت‌ها (صندلی‌ها)</CardTitle>
          <div className="space-y-1.5">
            {chairs.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs" style={{ background: 'color-mix(in srgb, var(--border) 35%, transparent)' }}>
                <b>{c.name}</b>
                <span className="text-[10px]" style={{ color: 'var(--muted)' }}>{c.branch?.name}</span>
              </div>
            ))}
            {chairs.length === 0 && <div className="text-xs" style={{ color: 'var(--muted)' }}>یونیتی ثبت نشده</div>}
          </div>
          <div className="mt-3 flex gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
            <input className="input !flex-1 !py-1.5 !text-xs" placeholder="نام یونیت" value={chairForm.name} onChange={(e) => setChairForm({ ...chairForm, name: e.target.value })} />
            <button className="btn btn-outline !py-1.5 !text-xs" onClick={addChair} disabled={saving || !chairForm.name}>
              افزودن
            </button>
          </div>
        </Card>

        <Card>
          <CardTitle>پزشکان ({dentists.length})</CardTitle>
          <div className="space-y-1.5">
            {dentists.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs" style={{ background: 'color-mix(in srgb, var(--border) 35%, transparent)' }}>
                <b>{d.user.firstName} {d.user.lastName}</b>
                <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                  {d.specialty || 'عمومی'} · کارمزد {faNum(d.commissionRate)}٪
                </span>
              </div>
            ))}
            {dentists.length === 0 && <div className="text-xs" style={{ color: 'var(--muted)' }}>پزشکی ثبت نشده</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ---------------- لاگ ممیزی ---------------- */

function AuditTab() {
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');

  useEffect(() => {
    setLoading(true);
    api<any>('/audit-logs', { query: { page, limit: 30, action: action || undefined } })
      .then((d) => {
        setRows(d.items);
        setTotal(d.total);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [page, action]);

  const pages = Math.max(1, Math.ceil(total / 30));

  function onFilterChange(e: any) {
    setPage(1);
    setAction(e.target.value);
  }

  const titleAction = (
    <div className="flex items-center gap-2">
      <input className="input !w-36 !py-1 !text-[11px]" placeholder="فیلتر action…" value={action} onChange={onFilterChange} />
      <span className="tnum text-[11px]" style={{ color: 'var(--muted)' }}>{faNum(total)} رکورد</span>
    </div>
  );

  return (
    <Card>
      <CardTitle action={titleAction}>
        {'گزارش ممیزی (Audit Log)'}
      </CardTitle>
      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState title="رکوردی پیدا نشد" hint="هر تغییر مهم در سیستم (ایجاد/ویرایش/حذف/ورود) اینجا ثبت می‌شود" />
      ) : (
        <div className="space-y-1.5">
          {rows.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-[11px]" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
              <Badge
                label={r.action}
                color={r.action.startsWith('CREATE') ? '#16a34a' : r.action.startsWith('DELETE') ? '#dc2626' : r.action.startsWith('LOGIN') ? '#7c3aed' : '#0369a1'}
                bg={r.action.startsWith('CREATE') ? '#dcfce7' : r.action.startsWith('DELETE') ? '#fee2e2' : r.action.startsWith('LOGIN') ? '#ede9fe' : '#e0f2fe'}
              />
              <span className="min-w-0 flex-1 font-bold" dir="auto">
                {r.user ? `${r.user.firstName} ${r.user.lastName}` : '—'}
                <span className="mx-1" style={{ color: 'var(--muted)' }}>·</span>
                <span style={{ color: 'var(--muted)' }}>{r.entity}</span>
                {r.entityId && <span className="tnum mr-1" dir="ltr" style={{ color: 'var(--muted)' }}>{String(r.entityId).slice(0, 8)}</span>}
              </span>
              <span className="tnum" style={{ color: 'var(--muted)' }}>{faDateTime(r.createdAt)}</span>
            </div>
          ))}
        </div>
      )}
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-center gap-2">
          <button className="btn btn-outline !py-1 !text-xs" disabled={page <= 1} onClick={() => setPage(page - 1)}>قبلی</button>
          <span className="tnum text-xs" style={{ color: 'var(--muted)' }}>صفحه {faNum(page)} از {faNum(pages)}</span>
          <button className="btn btn-outline !py-1 !text-xs" disabled={page >= pages} onClick={() => setPage(page + 1)}>بعدی</button>
        </div>
      )}
    </Card>
  );
}
