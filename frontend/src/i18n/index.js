import en from './en.json';
import hi from './hi.json';

export const LOCALES = {
  en: { code: 'en', label: 'English', dict: en },
  hi: { code: 'hi', label: 'हिन्दी (Hindi)', dict: hi },
};

export function translate(locale, key) {
  const dict = LOCALES[locale]?.dict || en;
  const parts = String(key || '').split('.');
  let cur = dict;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in cur) cur = cur[part];
    else return key;
  }
  return typeof cur === 'string' ? cur : key;
}
