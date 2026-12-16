import React, { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { translate, type Language, type TranslationKey } from '../lib/i18n';

type LanguageContextType = {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey) => string;
};

const STORAGE_KEY = 'nri-language';

/** Default (English, no-op setter) so components render safely outside a provider in tests. */
const LanguageContext = createContext<LanguageContextType>({
  language: 'en',
  setLanguage: () => undefined,
  t: (key) => translate('en', key),
});

function initialLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'hi' || stored === 'en') return stored;
    const browser = typeof navigator !== 'undefined' ? navigator.language : '';
    return browser.toLowerCase().startsWith('hi') ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // storage may be unavailable; language still applies for the session
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === 'hi' ? 'hi' : 'en';
  }, [language]);

  const t = useCallback((key: TranslationKey) => translate(language, key), [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextType {
  return useContext(LanguageContext);
}
