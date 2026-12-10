/**
 * Languages of the trial manager: Hebrew (the source text), English and German.
 * The language is the one chosen anywhere in the app (localStorage "trk-lang"); Hebrew when unset,
 * and always Hebrew in tests, which run without a browser.
 *
 * t() takes the Hebrew text itself as the key, with {0}, {1}… for values:
 *   t('{0} מסלולים בלי מיקום בשטח', n)
 * Each Hebrew text has its English and German in i18n-dict.ts; i18n.test.ts checks none is missing.
 */
import { DICT } from './i18n-dict';

export type Lang = 'he' | 'en' | 'de';

export const lang: Lang = (() => {
  try {
    const l = globalThis.localStorage?.getItem('trk-lang');
    if (l === 'en' || l === 'de') return l;
  } catch {
    /* no storage: Hebrew */
  }
  return 'he';
})();

export const dir = lang === 'he' ? 'rtl' : 'ltr';
/** For toLocaleString and friends. */
export const locale = lang === 'he' ? 'he-IL' : lang === 'de' ? 'de-DE' : 'en-GB';

export function t(he: string, ...args: (string | number)[]): string {
  const s = lang === 'he' ? he : (DICT[he]?.[lang === 'en' ? 0 : 1] ?? he);
  return args.length ? s.replace(/\{(\d+)\}/g, (_, i) => String(args[+i])) : s;
}

/** An area: dunams in Hebrew (as used in Israel), hectares in English and German. */
export const area = (m2: number) => (lang === 'he' ? Math.round(m2 / 1000) + ' דונם' : (m2 / 10000).toFixed(1) + ' ha');
/** The unit word alone, for table headers. */
export const areaUnit = () => (lang === 'he' ? 'דונם' : 'ha');
/** An area number alone, in the unit of areaUnit(). */
export const areaNum = (m2: number) => (lang === 'he' ? String(Math.round(m2 / 1000)) : (m2 / 10000).toFixed(1));

/** Change the language for the whole app and start the page again in it. */
export function setLang(l: Lang) {
  try {
    localStorage.setItem('trk-lang', l);
  } catch {
    /* ignore */
  }
  location.reload();
}
