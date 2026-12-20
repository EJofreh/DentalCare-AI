'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth, pushToast } from '@/components/Providers';
import { Card, CardTitle, Spinner, EmptyState, Badge, Tabs, Modal, Field, ConfirmButton } from '@/components/ui';
import { Icon } from '@/components/icons';
import { faDateTime, faNum } from '@/lib/format';

const TYPE_LABELS: Record<string, string> = {
  RADIOGRAPHY: 'رادیوگرافی', OPG: 'OPG', CBCT: 'CBCT', INTRAORAL: 'درون‌دهانی',
  CLINICAL: 'بالینی', BEFORE: 'قبل از درمان', AFTER: 'بعد از درمان', LAB: 'آزمایشگاهی',
};

export default function DocumentsPage() {
  const { session } = useAuth();
  const role = session?.user?.role || 'DENTIST';
  const canUpload = ['ADMIN', 'MANAGER', 'DENTIST', 'RECEPTION'].includes(role);

  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [form, setForm] = useState({ patientId: '', type: 'RADIOGRAPHY', title: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api<any[]>('/documents', { query: { type: type || undefined } });
      setDocs(d);
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [type]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!showAdd) return;
    api<any>('/patients', { query: { limit: 100 } })
      .then((p) => setPatients(p.items))
      .catch(() => undefined);
  }, [showAdd]);

  async function register() {
    setSaving(true);
    try {
      await api('/documents', {
        method: 'POST',
        body: { patientId: form.patientId, type: form.type, title: form.title, fileKey: `manual/${Date.now()}` },
      });
      pushToast('سند ثبت شد', 'success');
      setShowAdd(false);
      setForm({ patientId: '', type: 'RADIOGRAPHY', title: '' });
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  const filtered = docs.filter(
    (d) =>
      !search ||
      d.title.includes(search) ||
      `${d.patient?.firstName} ${d.patient?.lastName}`.includes(search) ||
      d.patient?.code?.includes(search),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">اسناد و رادیوگرافی پزشکی</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            {faNum(docs.length)} سند ثبت‌شده · حذف اسناد فقط توسط مدیر انجام می‌شود
          </p>
        </div>
        {canUpload && (
          <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
            <Icon name="plus" size={15} /> ثبت سند
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          className="input !w-auto flex-1 !py-1.5 !text-xs"
          placeholder="جست‌وجوی عنوان یا نام بیمار…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input !w-auto !py-1.5 !text-xs" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">همه انواع</option>
          {Object.entries(TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <Spinner />
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="سندی پیدا نشد"
            hint="رادیوگرافی، عکس بالینی و گزارش‌های آزمایشگاهی بیماران اینجا ثبت می‌شوند"
            action={canUpload ? <button className="btn btn-primary mt-2" onClick={() => setShowAdd(true)}>ثبت اولین سند</button> : undefined}
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((d) => (
            <Card key={d.id} className="!p-3">
              <div className="flex items-start gap-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: 'color-mix(in srgb, var(--primary) 12%, transparent)', color: 'var(--primary)' }}>
                  <Icon name="file" size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-extrabold">{d.title}</div>
                  <div className="mt-0.5 text-[10px]" style={{ color: 'var(--muted)' }}>
                    {TYPE_LABELS[d.type] || d.type} · {faDateTime(d.createdAt)}
                  </div>
                  {d.patient && (
                    <Link href={`/patients/${d.patient.id}`} className="mt-1 inline-block text-[11px] font-bold" style={{ color: 'var(--primary)' }}>
                      {d.patient.firstName} {d.patient.lastName} ({d.patient.code})
                    </Link>
                  )}
                </div>
                {['ADMIN', 'MANAGER'].includes(role) && (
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
            </Card>
          ))}
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="ثبت سند پزشکی">
        <div className="space-y-3">
          <Field label="بیمار *">
            <select className="input" value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
              <option value="">— انتخاب بیمار —</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.code})</option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="نوع سند">
              <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {Object.entries(TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </Field>
            <Field label="عنوان *">
              <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="مثلاً OPG قبل از درمان" />
            </Field>
          </div>
          <div className="rounded-lg px-3 py-2 text-[11px]" style={{ background: 'color-mix(in srgb, var(--border) 35%, transparent)', color: 'var(--muted)' }}>
            در این نسخه فایل‌ها در MinIO ذخیره می‌شوند؛ آپلود فایل واقعی در فاز بعدی (آپلودر چندتایی) اضافه خواهد شد.
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn btn-outline" onClick={() => setShowAdd(false)}>انصراف</button>
            <button className="btn btn-primary" onClick={register} disabled={saving || !form.patientId || !form.title}>
              {saving ? 'در حال ثبت…' : 'ثبت سند'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
