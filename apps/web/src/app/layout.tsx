import type { Metadata } from 'next';
import '@fontsource-variable/vazirmatn';
import './globals.css';
import { Providers } from '@/components/Providers';
import { ToastHost } from '@/components/Providers';

export const metadata: Metadata = {
  title: 'DentalCare AI — سامانه مدیریت کلینیک دندان‌پزشکی',
  description: 'پرونده الکترونیک، نمودار دندان، نوبت‌دهی، مالی و دستیار هوش مصنوعی',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body>
        <Providers>
          {children}
          <ToastHost />
        </Providers>
      </body>
    </html>
  );
}
