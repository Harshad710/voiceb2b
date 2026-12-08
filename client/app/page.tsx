'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getRetailerToken } from '@/lib/shopApi';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const token = getRetailerToken();
    router.replace(token ? '/shop' : '/shop/login');
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <p className="text-sm text-slate-500">Loading...</p>
    </div>
  );
}
