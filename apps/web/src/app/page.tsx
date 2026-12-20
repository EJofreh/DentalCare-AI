'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/Providers';
import { Spinner } from '@/components/ui';

export default function Home() {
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
