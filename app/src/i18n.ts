import deCatalog from '@yaaw/locales/de.json';
import enCatalog from '@yaaw/locales/en.json';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const STORAGE_KEY = 'yaaw_lang';

type Catalog = Record<string, unknown>;

const catalogs: Record<'de' | 'en', Catalog> = {
  de: deCatalog as Catalog,
  en: enCatalog as Catalog,
};

let lang: 'de' | 'en' = 'de';
const listeners: Array<(l: 'de' | 'en') => void> = [];

function detectLang(): 'de' | 'en' {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'de' || stored === 'en') {
      return stored;
    }
  } catch {
    // ignore
  }
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of langs) {
    const lower = String(tag || '').toLowerCase();
    if (lower.startsWith('de')) {
      return 'de';
    }
    if (lower.startsWith('en')) {
      return 'en';
    }
  }
  return 'en';
}

function getPath(obj: Catalog, path: string): string | null {
  const parts = path.split('.');
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object' || !(part in (cur as Catalog))) {
      return null;
    }
    cur = (cur as Catalog)[part];
  }
  return typeof cur === 'string' ? cur : null;
}

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (_m, key: string) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : `{${key}}`,
  );
}

export async function initI18n(): Promise<void> {
  lang = detectLang();
  document.documentElement.lang = lang;
}

export function getLang(): 'de' | 'en' {
  return lang;
}

export async function setLang(next: 'de' | 'en'): Promise<void> {
  lang = next;
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
    if (Capacitor.isNativePlatform()) {
      await Preferences.set({ key: STORAGE_KEY, value: lang });
    }
  } catch {
    // ignore
  }
  listeners.forEach((cb) => cb(lang));
}

export function onLangChange(cb: (l: 'de' | 'en') => void): void {
  listeners.push(cb);
}

export function t(key: string, params?: Record<string, string | number>): string {
  const msg = getPath(catalogs[lang], key) ?? getPath(catalogs.de, key) ?? key;
  return interpolate(msg, params);
}

export function apiCode(code: string, params?: Record<string, string | number>): string {
  return t(`api.${code}`, params) || t(`api.info.${code}`, params) || code;
}

export function intlLocale(): string {
  return lang === 'en' ? 'en-GB' : 'de-DE';
}

export function apiLanguageHeader(): string {
  return lang;
}