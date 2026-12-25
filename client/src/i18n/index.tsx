import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Language, LocalizedText } from '@al7bayb/shared';
import { ar, type TranslationDict } from './ar';
import { en } from './en';
import { loadStoredLanguage, saveStoredLanguage } from '../lib/storage';

interface I18nContextValue {
  lang: Language;
  dir: 'rtl' | 'ltr';
  t: TranslationDict;
  loc: (text: LocalizedText) => string;
  toggleLang: () => void;
  setLang: (lang: Language) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => loadStoredLanguage());

  const dir: 'rtl' | 'ltr' = lang === 'ar' ? 'rtl' : 'ltr';
  const t = lang === 'ar' ? ar : en;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    document.title =
      lang === 'ar'
        ? 'الحبايب — Al7bayb | جلسة ألعاب الأصحاب'
        : 'Al7bayb — Friends Tabletop Hub';
    saveStoredLanguage(lang);
  }, [lang, dir]);

  const setLang = (next: Language) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));
  const loc = (text: LocalizedText) => (lang === 'ar' ? text.ar : text.en);

  return (
    <I18nContext.Provider value={{ lang, dir, t, loc, toggleLang, setLang }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
