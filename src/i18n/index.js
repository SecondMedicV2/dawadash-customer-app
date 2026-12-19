import React, { createContext, useCallback, useContext, useState } from 'react';
import { en, hi } from './translations';

const dictionaries = { en, hi };
const LANG_STORAGE_KEY = 'dawadash_customer_lang_v1';

function readInitialLang() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      const saved = globalThis.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'hi' || saved === 'en') return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function formatString(template, params) {
  if (!params) return template;
  return Object.entries(params).reduce(
    (str, [key, val]) => str.replace(new RegExp(`\\{${key}\\}`, 'g'), String(val)),
    template,
  );
}

export function translate(key, params, lang = 'en') {
  const dict = dictionaries[lang] || dictionaries.en;
  const raw = dict[key] || dictionaries.en[key] || key;
  return formatString(raw, params);
}

const I18nContext = createContext({
  language: 'en',
  setLanguage: () => {},
  t: (key, params) => translate(key, params, 'en'),
});

export function I18nProvider({ children, initialLanguage }) {
  const [language, setLanguageState] = useState(initialLanguage || readInitialLang());

  const setLanguage = useCallback((next) => {
    const lang = next === 'hi' ? 'hi' : 'en';
    setLanguageState(lang);
    try {
      if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
        globalThis.localStorage.setItem(LANG_STORAGE_KEY, lang);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const t = useCallback((key, params) => translate(key, params, language), [language]);

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useTranslation() {
  return useContext(I18nContext);
}
