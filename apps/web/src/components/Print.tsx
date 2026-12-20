'use client';

import { useAuth } from './Providers';
import { faDateTime } from '@/lib/format';

/**
 * سربرگ چاپ — فقط در حالت پرینت/ذخیره PDF دیده می‌شود.
 * نام کلینیک، نام برنامه، تلفن و آدرس از تنظیمات برندینگ خوانده می‌شود.
 */
export function PrintHeader({
  section,
  patientName,
  patientCode,
  extra,
}: {
  section: string;
  patientName?: string;
  patientCode?: string;
  extra?: string;
}) {
  const { branding } = useAuth();
  return (
    <div className="print-only mb-3 border-b-2 pb-2" style={{ borderColor: '#0f172a' }}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div style={{ fontSize: 17, fontWeight: 800 }}>{branding.clinicName}</div>
          <div style={{ fontSize: 10 }}>
            {branding.appName}
            {branding.phone ? ` · تلفن: ${branding.phone}` : ''}
            {branding.address ? ` · ${branding.address}` : ''}
          </div>
        </div>
        <div style={{ fontSize: 10, textAlign: 'left', whiteSpace: 'nowrap' }}>
          <div>تاریخ چاپ: {faDateTime(new Date())}</div>
          <div>بخش: {section}</div>
        </div>
      </div>
      {(patientName || extra) && (
        <div style={{ marginTop: 6, fontSize: 12, fontWeight: 700 }}>
          {patientName ? `پرونده بیمار: ${patientName}` : ''}
          {patientCode ? ` (${patientCode})` : ''}
          {extra ? ` — ${extra}` : ''}
        </div>
      )}
    </div>
  );
}

/** پانوشت چاپ — قابل ویرایش از تنظیمات (متن پانوشت چاپ) */
export function PrintFooter() {
  const { branding } = useAuth();
  return (
    <div className="print-only mt-4 border-t pt-2" style={{ borderColor: '#94a3b8', fontSize: 10 }}>
      <div className="text-center">{branding.printFooter || `${branding.clinicName} — ${branding.appName}`}</div>
      <div className="mt-3 flex justify-between" style={{ paddingInline: 24 }}>
        <span>امضا و مهر پزشک: ............................</span>
        <span>امضای بیمار: ............................</span>
      </div>
    </div>
  );
}

/** دکمه پرینت / ذخیره PDF برای هر بخش */
export function PrintButton({ label = 'پرینت / ذخیره PDF', className = '' }: { label?: string; className?: string }) {
  return (
    <button type="button" className={`btn btn-outline !py-1.5 !text-xs no-print ${className}`} onClick={() => window.print()} title="پنجره چاپ باز می‌شود؛ برای ذخیره فایل PDF گزینه Save as PDF را انتخاب کنید">
      🖨 {label}
    </button>
  );
}
