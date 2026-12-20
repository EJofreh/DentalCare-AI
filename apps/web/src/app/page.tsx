'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/Providers';
import { Spinner } from '@/components/ui';
import { markAndroidAppFromUrl } from '@/lib/android';

export default function Home() {
  // Remember when the Android app shell opened us (before any redirect).
  if (typeof window !== 'undefined') markAndroidAppFromUrl();
  const { session, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    router.replace(session ? '/dashboard' : '/login');
  }, [ready, session, router]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner label="در حال انتقال…" />
    </div>
  );
}
