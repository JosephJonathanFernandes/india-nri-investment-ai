import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { translate, TRANSLATIONS } from './i18n';
import { LanguageProvider, useLanguage } from '@/context/LanguageContext';
import { LanguageToggle } from '@/components/layout/LanguageToggle';

function Probe() {
  const { language, t } = useLanguage();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="welcome">{t('login.welcome')}</span>
      <LanguageToggle />
    </div>
  );
}

describe('i18n', () => {
  it('has matching keys in English and Hindi', () => {
    expect(Object.keys(TRANSLATIONS.hi).sort()).toEqual(Object.keys(TRANSLATIONS.en).sort());
  });

  it('translates known keys and falls back gracefully', () => {
    expect(translate('en', 'nav.signIn')).toBe('Sign in');
    expect(translate('hi', 'nav.signIn')).toBe('साइन इन करें');
    expect(translate('hi', 'login.welcome')).toBe('वापसी पर स्वागत है');
  });

  it('toggle switches language and persists the choice', () => {
    localStorage.clear();
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>
    );
    expect(screen.getByTestId('lang')).toHaveTextContent('en');
    expect(screen.getByTestId('welcome')).toHaveTextContent('Welcome back');

    fireEvent.click(screen.getByRole('button', { name: /Switch language/i }));
    expect(screen.getByTestId('lang')).toHaveTextContent('hi');
    expect(screen.getByTestId('welcome')).toHaveTextContent('वापसी पर स्वागत है');
    expect(localStorage.getItem('nri-language')).toBe('hi');
  });
});
