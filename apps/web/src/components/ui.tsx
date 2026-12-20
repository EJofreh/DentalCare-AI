'use client';

import React, { useEffect } from 'react';

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`card p-4 ${className}`}>{children}</div>;
}

export function CardTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="text-sm font-bold">{children}</h3>
      {action}
    </div>
  );
}

export function Badge({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap"
      style={{ color, background: bg }}
    >
      {label}
    </span>
  );
}

export function StatCard({
  title,
  value,
  hint,
  accent = 'var(--primary)',
  icon,
}: {
  title: string;
  value: React.ReactNode;
  hint?: string;
  accent?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="card flex items-start gap-3 p-4">
      {icon && (
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
          style={{ background: `${accent}1a`, color: accent }}
        >
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
          {title}
        </div>
        <div className="tnum mt-1 truncate text-xl font-extrabold">{value}</div>
        {hint && (
          <div className="mt-1 text-[11px]" style={{ color: 'var(--muted)' }}>
            {hint}
          </div>
        )}
      </div>
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
  error,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  error?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold" style={{ color: 'var(--muted)' }}>
        {label}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-[11px]" style={{ color: 'var(--muted)' }}>{hint}</span>}
      {error && <span className="mt-1 block text-[11px] font-bold text-red-600">{error}</span>}
    </label>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 pt-16"
      style={{ background: 'rgba(15,23,42,0.5)' }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={`card w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} p-5 shadow-2xl`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-extrabold">{title}</h2>
          <button className="btn btn-ghost !px-2" onClick={onClose} aria-label="بستن">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed p-8 text-center" style={{ borderColor: 'var(--border)' }}>
      <div className="text-3xl">🪥</div>
      <div className="text-sm font-bold">{title}</div>
      {hint && (
        <div className="max-w-sm text-xs" style={{ color: 'var(--muted)' }}>
          {hint}
        </div>
      )}
      {action}
    </div>
  );
}

export function Spinner({ label = 'در حال بارگذاری…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 p-6 text-sm" style={{ color: 'var(--muted)' }}>
      <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      {label}
    </div>
  );
}

export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: string; label: string }[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="no-print flex flex-wrap gap-1 rounded-xl p-1" style={{ background: 'color-mix(in srgb, var(--border) 45%, transparent)' }}>
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className="flex-1 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition sm:flex-none"
          style={
            active === t.id
              ? { background: 'var(--surface)', color: 'var(--primary)', boxShadow: '0 1px 2px rgba(0,0,0,.06)' }
              : { color: 'var(--muted)' }
          }
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function ConfirmButton({
  children,
  onConfirm,
  confirmText = 'مطمئنید؟',
  className = 'btn btn-danger',
  disabled,
}: {
  children: React.ReactNode;
  onConfirm: () => void | Promise<void>;
  confirmText?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [armed, setArmed] = React.useState(false);
  return (
    <button
      className={className}
      disabled={disabled}
      onClick={() => {
        if (armed) {
          setArmed(false);
          void onConfirm();
        } else {
          setArmed(true);
          setTimeout(() => setArmed(false), 3000);
        }
      }}
    >
      {armed ? confirmText : children}
    </button>
  );
}
