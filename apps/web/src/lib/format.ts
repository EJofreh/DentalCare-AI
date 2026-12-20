'use client';

export function faNum(n: number | string | null | undefined, digits = 0): string {
  const v = Number(n ?? 0);
  if (Number.isNaN(v)) return '—';
  return v.toLocaleString('fa-IR', { maximumFractionDigits: digits });
}

export function faMoney(n: number | null | undefined): string {
  const v = Number(n ?? 0);
  if (Number.isNaN(v)) return '—';
  return v.toLocaleString('fa-IR') + ' ریال';
}

export function faMoneyShort(n: number | null | undefined): string {
  const v = Number(n ?? 0);
  if (v >= 1_000_000_000) return (v / 1_000_000_000).toLocaleString('fa-IR', { maximumFractionDigits: 1 }) + ' میلیارد ریال';
  if (v >= 1_000_000) return (v / 1_000_000).toLocaleString('fa-IR', { maximumFractionDigits: 1 }) + ' میلیون ریال';
  return faMoney(v);
}

export function faDate(d: string | Date | null | undefined): string {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('fa-IR', { year: 'numeric', month: '2-digit', day: '2-digit' });
  } catch {
    return '—';
  }
}

export function faDateTime(d: string | Date | null | undefined): string {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleString('fa-IR', {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function faTime(d: string | Date | null | undefined): string {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}

export function dayName(d: string | Date): string {
  return new Date(d).toLocaleDateString('fa-IR', { weekday: 'long' });
}

export const TOOTH_CONDITIONS: Record<string, { label: string; color: string; bg: string }> = {
  HEALTHY: { label: 'سالم', color: '#16a34a', bg: '#dcfce7' },
  CARIES: { label: 'پوسیدگی', color: '#dc2626', bg: '#fee2e2' },
  FILLED: { label: 'پرکردگی', color: '#0284c7', bg: '#e0f2fe' },
  CROWN: { label: 'تاج دندان', color: '#7c3aed', bg: '#ede9fe' },
  ROOT_CANAL: { label: 'علاج ریشه', color: '#c026d3', bg: '#fae8ff' },
  MISSING: { label: 'غایب', color: '#64748b', bg: '#e2e8f0' },
  IMPLANT: { label: 'ایمپلنت', color: '#0f766e', bg: '#ccfbf1' },
  EXTRACTED: { label: 'کشیده‌شده', color: '#334155', bg: '#cbd5e1' },
  FRACTURED: { label: 'شکستگی', color: '#ea580c', bg: '#ffedd5' },
  SEALANT: { label: 'سیلانت', color: '#0d9488', bg: '#ccfbf1' },
  ORTHO: { label: 'ارتدنسی', color: '#d97706', bg: '#fef3c7' },
};

export const APPOINTMENT_STATUSES: Record<string, { label: string; color: string; bg: string }> = {
  PENDING: { label: 'در انتظار', color: '#d97706', bg: '#fef3c7' },
  CONFIRMED: { label: 'تأییدشده', color: '#0284c7', bg: '#e0f2fe' },
  ARRIVED: { label: 'مراجعه‌کرده', color: '#7c3aed', bg: '#ede9fe' },
  IN_PROGRESS: { label: 'در حال درمان', color: '#0d9488', bg: '#ccfbf1' },
  COMPLETED: { label: 'انجام‌شده', color: '#16a34a', bg: '#dcfce7' },
  CANCELLED: { label: 'لغوشده', color: '#64748b', bg: '#e2e8f0' },
  NO_SHOW: { label: 'عدم حضور', color: '#dc2626', bg: '#fee2e2' },
  RESCHEDULED: { label: 'جابه‌جاشده', color: '#9333ea', bg: '#f3e8ff' },
};

export const INVOICE_STATUSES: Record<string, { label: string; color: string; bg: string }> = {
  DRAFT: { label: 'پیش‌نویس', color: '#64748b', bg: '#e2e8f0' },
  ISSUED: { label: 'صادرشده', color: '#0284c7', bg: '#e0f2fe' },
  PARTIAL: { label: 'پرداخت جزئی', color: '#d97706', bg: '#fef3c7' },
  PAID: { label: 'پرداخت‌شده', color: '#16a34a', bg: '#dcfce7' },
  CANCELLED: { label: 'لغوشده', color: '#dc2626', bg: '#fee2e2' },
};

export const TREATMENT_STATUSES: Record<string, { label: string; color: string; bg: string }> = {
  PLANNED: { label: 'برنامه‌ریزی‌شده', color: '#64748b', bg: '#e2e8f0' },
  APPROVED: { label: 'تأییدشده', color: '#0284c7', bg: '#e0f2fe' },
  IN_PROGRESS: { label: 'در حال انجام', color: '#d97706', bg: '#fef3c7' },
  COMPLETED: { label: 'تکمیل‌شده', color: '#16a34a', bg: '#dcfce7' },
  CANCELLED: { label: 'لغوشده', color: '#dc2626', bg: '#fee2e2' },
};

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'مدیر سازمان',
  MANAGER: 'مدیر کلینیک',
  DENTIST: 'دندان‌پزشک',
  RECEPTION: 'منشی/پذیرش',
  ACCOUNTANT: 'حسابدار',
  PATIENT: 'بیمار',
};

export function initials(first?: string, last?: string) {
  return `${(first || ' ').charAt(0)}${(last || ' ').charAt(0)}`.trim();
}
