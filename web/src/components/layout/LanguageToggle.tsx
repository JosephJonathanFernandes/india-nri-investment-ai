import React from 'react';
import { Languages } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { LANGUAGES } from '@/lib/i18n';

/** EN / हिं toggle persisted to localStorage by LanguageProvider. */
export function LanguageToggle() {
  const { language, setLanguage } = useLanguage();
  const next = LANGUAGES.find((l) => l.code !== language) ?? LANGUAGES[0];

  return (
    <button
      onClick={() => setLanguage(next.code)}
      aria-label={`Switch language to ${next.code === 'hi' ? 'Hindi' : 'English'}`}
      title={next.code === 'hi' ? 'हिंदी में देखें' : 'View in English'}
      className="rounded-xl p-2.5 text-navy-900 dark:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors flex items-center gap-1 text-xs font-semibold"
    >
      <Languages className="w-4 h-4" />
      {next.label}
    </button>
  );
}
