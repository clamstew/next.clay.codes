import {
  LOCALE_COOKIE_NAME,
  LOCALE_STORAGE_KEY,
  getLocaleDir,
  isLocaleCode,
  type LocaleCode,
} from "./config";

/** Persist locale for the next SSR request and mirror it in localStorage. */
export function persistLocale(locale: LocaleCode): void {
  if (typeof document !== "undefined") {
    const maxAge = 60 * 60 * 24 * 365;
    document.cookie = `${LOCALE_COOKIE_NAME}=${encodeURIComponent(
      locale
    )}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
    document.documentElement.lang = locale;
    document.documentElement.dir = getLocaleDir(locale);
  }

  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // ignore quota / private mode
  }
}

export function readStoredLocale(): LocaleCode | null {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isLocaleCode(stored)) return stored;
  } catch {
    // ignore
  }
  return null;
}
