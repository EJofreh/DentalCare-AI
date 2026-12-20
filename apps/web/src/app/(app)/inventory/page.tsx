'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth, pushToast } from '@/components/Providers';
import { Card, CardTitle, Spinner, EmptyState, Badge, Tabs, Modal, Field, ConfirmButton } from '@/components/ui';
import { Icon } from '@/components/icons';
import { faDate, faNum, faMoney } from '@/lib/format';

const UNIT_LABELS: Record<string, string> = {
  UNIT: 'عدد', BOX: 'جعبه', BOTTLE: 'بطری', GRAM: 'گرم', ML: 'میلی‌لیتر', PACK: 'بسته',
};

const TX_LABELS: Record<string, string> = {
  PURCHASE: 'خرید', CONSUME: 'مصرف', ADJUSTMENT: 'انطباق', RETURN: 'مرجوعی', EXPIRE: 'انقضا',
};

export default function InventoryPage() {
  const { session } = useAuth();
  const role = session?.user?.role || 'MANAGER';
  const canManage = ['ADMIN', 'MANAGER'].includes(role);
  const canConsume = ['ADMIN', 'MANAGER', 'DENTIST', 'RECEPTION'].includes(role);

  const [view, setView] = useState<'items' | 'transactions' | 'alerts'>('items');
  const [items, setItems] = useState<any[]>([]);
  const [txs, setTxs] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [showItem, setShowItem] = useState(false);
  const [itemForm, setItemForm] = useState({ name: '', sku: '', unit: 'UNIT', quantity: '', minQuantity: '', reorderPoint: '', unitPrice: '', expiryDate: '' });
  const [showTx, setShowTx] = useState(false);
  const [txForm, setTxForm] = useState({ itemId: '', type: 'CONSUME', quantity: '', note: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [i, t, a] = await Promise.all([
        api<any[]>('/inventory/items'),
        api<any[]>('/inventory/transactions').catch(() => []),
        api<any[]>('/inventory/alerts').catch(() => []),
      ]);
      setItems(i);
      setTxs(t);
      setAlerts(a);
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createItem() {
    setSaving(true);
    try {
      await api('/inventory/items', {
        method: 'POST',
        body: {
          name: itemForm.name,
          sku: itemForm.sku || undefined,
          unit: itemForm.unit,
          quantity: Number(itemForm.quantity) || 0,
          minQuantity: Number(itemForm.minQuantity) || 0,
          reorderPoint: Number(itemForm.reorderPoint) || undefined,
          unitPrice: Number(itemForm.unitPrice) || 0,
          expiryDate: itemForm.expiryDate || undefined,
        },
      });
      pushToast('کالا به انبار اضافه شد', 'success');
      setShowItem(false);
      setItemForm({ name: '', sku: '', unit: 'UNIT', quantity: '', minQuantity: '', reorderPoint: '', unitPrice: '', expiryDate: '' });
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function createTx() {
    setSaving(true);
    try {
      await api('/inventory/transactions', {
        method: 'POST',
        body: {
          itemId: txForm.itemId,
          type: txForm.type,
          quantity: Number(txForm.quantity),
          note: txForm.note || undefined,
        },
      });
      pushToast('تراکنش انبار ثبت شد', 'success');
      setShowTx(false);
      setTxForm({ itemId: '', type: 'CONSUME', quantity: '', note: '' });
      load();
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  const filtered = items.filter((i) => !search || i.name.includes(search) || i.sku?.includes(search));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">انبار و مواد مصرفی</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            {faNum(items.length)} کالا · {faNum(alerts.length)} هشدار کمبود/انقضا
          </p>
        </div>
        <div className="flex gap-2">
          {canConsume && (
            <button className="btn btn-outline" onClick={() => setShowTx(true)}>
              <Icon name="plus" size={15} /> ثبت مصرف/خرید
            </button>
          )}
          {canManage && (
            <button className="btn btn-primary" onClick={() => setShowItem(true)}>
              <Icon name="plus" size={15} /> کالای جدید
            </button>
          )}
        </div>
      </div>

      <Tabs
        tabs={[
          { id: 'items', label: `کالاها (${items.length})` },
          { id: 'transactions', label: `تراکنش‌ها (${txs.length})` },
          { id: 'alerts', label: `هشدارها (${alerts.length})` },
        ]}
        active={view}
        onChange={(v) => setView(v as any)}
      />

      {loading ? (
        <Spinner />
      ) : view === 'items' ? (
        <>
          <input className="input !w-full !py-2 !text-sm" placeholder="جست‌وجوی نام یا کد کالا…" value={search} onChange={(e) => setSearch(e.target.value)} />
          {filtered.length === 0 ? (
            <Card>
              <EmptyState
                title="کالایی در انبار ثبت نشده"
                hint="ماسک، دستکش، بی‌حسی، کمپوزیت و… را با حداقل موجودی ثبت کنید تا هشدار کمبود بگیرید"
                action={canManage ? <button className="btn btn-primary mt-2" onClick={() => setShowItem(true)}>افزودن کالا</button> : undefined}
              />
            </Card>
          ) : (
            <Card className="!p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-right text-xs" style={{ color: 'var(--muted)', background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                      <th className="p-3 font-bold">کالا</th>
                      <th className="p-3 font-bold">موجودی</th>
                      <th className="p-3 font-bold">حداقل</th>
                      <th className="p-3 font-bold">قیمت واحد</th>
                      <th className="p-3 font-bold">انقضا</th>
                      <th className="p-3 font-bold">وضعیت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((it) => {
                      const low = it.quantity <= it.minQuantity;
                      const expired = it.expiryDate && new Date(it.expiryDate) < new Date();
                      const soon = it.expiryDate && !expired && new Date(it.expiryDate).getTime() - Date.now() < 90 * 86400000;
                      return (
                        <tr key={it.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                          <td className="p-3">
                            <div className="text-xs font-bold">{it.name}</div>
                            {it.sku && <div className="tnum text-[10px]" dir="ltr" style={{ color: 'var(--muted)' }}>{it.sku}</div>}
                          </td>
                          <td className="tnum p-3 text-xs font-extrabold">
                            {faNum(it.quantity)} <span style={{ color: 'var(--muted)' }}>{UNIT_LABELS[it.unit] || it.unit}</span>
                          </td>
                          <td className="tnum p-3 text-xs" style={{ color: 'var(--muted)' }}>{faNum(it.minQuantity)}</td>
                          <td className="tnum p-3 text-xs">{faMoney(it.unitPrice)}</td>
                          <td className="tnum p-3 text-[11px]" style={{ color: 'var(--muted)' }}>
                            {it.expiryDate ? faDate(it.expiryDate) : '—'}
                          </td>
                          <td className="p-3">
                            {expired ? (
                              <Badge label="منقضی" color="#dc2626" bg="#fee2e2" />
                            ) : low ? (
                              <Badge label="کمبود موجودی" color="#d97706" bg="#fef3c7" />
                            ) : soon ? (
                              <Badge label="نزدیک انقضا" color="#d97706" bg="#fef3c7" />
                            ) : (
                              <Badge label="مناسب" color="#16a34a" bg="#dcfce7" />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      ) : view === 'transactions' ? (
        <Card>
          <CardTitle>تراکنش‌های انبار</CardTitle>
          {txs.length === 0 ? (
            <EmptyState title="تراکنشی ثبت نشده" hint="خرید، مصرف و انطباق موجودی از اینجا ثبت می‌شود" />
          ) : (
            <div className="space-y-2">
              {txs.slice(0, 100).map((t) => (
                <div key={t.id} className="flex flex-wrap items-center gap-2 rounded-xl p-2.5 text-xs" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
                  <Badge label={TX_LABELS[t.type] || t.type} color={t.type === 'PURCHASE' ? '#16a34a' : t.type === 'CONSUME' ? '#d97706' : '#64748b'} bg={t.type === 'PURCHASE' ? '#dcfce7' : t.type === 'CONSUME' ? '#fef3c7' : '#e2e8f0'} />
                  <span className="min-w-0 flex-1 font-bold">{t.item.name}</span>
                  <span className="tnum">{t.type === 'PURCHASE' || t.type === 'RETURN' ? '+' : '−'}{faNum(Math.abs(t.quantity))}</span>
                  <span className="tnum" style={{ color: 'var(--muted)' }}>{faDate(t.createdAt)}</span>
                  {t.note && <span className="w-full text-[10px]" style={{ color: 'var(--muted)' }}>{t.note}</span>}
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <Card>
          <CardTitle>هشدارهای انبار</CardTitle>
          {alerts.length === 0 ? (
            <EmptyState title="هشداری وجود ندارد" hint="موجودی همه کالاها بالاتر از حداقل و تاریخ انقضا معتبر است" />
          ) : (
            <div className="space-y-2">
              {alerts.map((a) => (
                <div key={a.id} className="flex items-center gap-2 rounded-xl p-3 text-xs font-bold" style={{ background: '#fef3c7', color: '#92400e' }}>
                  <span>⚠️</span>
                  <span className="flex-1">{a.message}</span>
                  <span className="tnum text-[10px]">{faDate(a.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <Modal open={showItem} onClose={() => setShowItem(false)} title="افزودن کالا به انبار">
        <div className="max-h-[70vh] space-y-3 overflow-y-auto">
          <Field label="نام کالا *">
            <input className="input" value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} placeholder="مثلاً کمپوزیت نوری" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="کد کالا (SKU)">
              <input className="input tnum" dir="ltr" value={itemForm.sku} onChange={(e) => setItemForm({ ...itemForm, sku: e.target.value })} />
            </Field>
            <Field label="واحد">
              <select className="input" value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}>
                {Object.entries(UNIT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </Field>
            <Field label="موجودی اولیه">
              <input className="input tnum" dir="ltr" value={itemForm.quantity} onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value.replace(/\D/g, '') })} />
            </Field>
            <Field label="حداقل موجودی">
              <input className="input tnum" dir="ltr" value={itemForm.minQuantity} onChange={(e) => setItemForm({ ...itemForm, minQuantity: e.target.value.replace(/\D/g, '') })} />
            </Field>
            <Field label="نقطه سفارش مجدد">
              <input className="input tnum" dir="ltr" value={itemForm.reorderPoint} onChange={(e) => setItemForm({ ...itemForm, reorderPoint: e.target.value.replace(/\D/g, '') })} />
            </Field>
            <Field label="قیمت واحد (ریال)">
              <input className="input tnum" dir="ltr" value={itemForm.unitPrice} onChange={(e) => setItemForm({ ...itemForm, unitPrice: e.target.value.replace(/\D/g, '') })} />
            </Field>
          </div>
          <Field label="تاریخ انقضا">
            <input className="input" type="date" value={itemForm.expiryDate} onChange={(e) => setItemForm({ ...itemForm, expiryDate: e.target.value })} />
          </Field>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn btn-outline" onClick={() => setShowItem(false)}>انصراف</button>
          <button className="btn btn-primary" onClick={createItem} disabled={saving || !itemForm.name}>
            {saving ? 'در حال ثبت…' : 'ثبت کالا'}
          </button>
        </div>
      </Modal>

      <Modal open={showTx} onClose={() => setShowTx(false)} title="ثبت تراکنش انبار">
        <div className="space-y-3">
          <Field label="کالا *">
            <select className="input" value={txForm.itemId} onChange={(e) => setTxForm({ ...txForm, itemId: e.target.value })}>
              <option value="">— انتخاب کالا —</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>{i.name} (موجودی: {faNum(i.quantity)})</option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="نوع تراکنش">
              <select className="input" value={txForm.type} onChange={(e) => setTxForm({ ...txForm, type: e.target.value })}>
                <option value="CONSUME">مصرف</option>
                <option value="PURCHASE">خرید</option>
                <option value="ADJUSTMENT">انطباق موجودی</option>
                <option value="RETURN">مرجوعی</option>
                <option value="EXPIRE">انقضا</option>
              </select>
            </Field>
            <Field label="تعداد *">
              <input className="input tnum" dir="ltr" value={txForm.quantity} onChange={(e) => setTxForm({ ...txForm, quantity: e.target.value.replace(/\D/g, '') })} />
            </Field>
          </div>
          <Field label="توضیح">
            <input className="input" value={txForm.note} onChange={(e) => setTxForm({ ...txForm, note: e.target.value })} placeholder="مثلاً مصرف در جلسه درمان" />
          </Field>
          <div className="flex justify-end gap-2">
            <button className="btn btn-outline" onClick={() => setShowTx(false)}>انصراف</button>
            <button className="btn btn-primary" onClick={createTx} disabled={saving || !txForm.itemId || !txForm.quantity}>
              {saving ? 'در حال ثبت…' : 'ثبت تراکنش'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
