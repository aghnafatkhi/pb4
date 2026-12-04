'use client';

import { useState, useEffect } from 'react';
import MainApp from '@/components/duo/MainApp';
import { getLocalUid } from '@/components/duo/shared';

export default function StudioApp() {
  const [user, setUser] = useState<{ uid: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setUser({ uid: getLocalUid() });
      setLoading(false);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const prevHtml = html.style.backgroundColor;
    const prevBody = document.body.style.backgroundColor;

    html.style.backgroundColor = '#ffffff';
    document.body.style.backgroundColor = '#ffffff';
    document.body.classList.add('no-grain');

    return () => {
      html.style.backgroundColor = prevHtml;
      document.body.style.backgroundColor = prevBody;
      document.body.classList.remove('no-grain');
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-[12px] text-[#6F6F6F]">
        Memuat...
      </div>
    );
  }

  if (!user) return null;

  return <MainApp user={user} />;
}
