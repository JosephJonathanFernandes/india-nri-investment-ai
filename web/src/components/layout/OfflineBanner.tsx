import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

/** Slim banner shown while the browser is offline (PWA reads still work from cache). */
export function OfflineBanner() {
  const { t } = useLanguage();
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 text-xs sm:text-sm px-4 py-2 flex items-center justify-center gap-2"
    >
      <WifiOff className="w-4 h-4 flex-shrink-0" />
      <span>{t('offline.message')}</span>
    </div>
  );
}
