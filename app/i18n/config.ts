export const LOCALE_COOKIE_NAME = "clay-codes-locale";
export const LOCALE_STORAGE_KEY = "clay-codes-locale";

export const supportedLocales = ["en", "fr", "it", "de", "es", "pt"] as const;

export type LocaleCode = (typeof supportedLocales)[number];

export type LocaleDirection = "ltr" | "rtl";

export type LocaleMeta = {
  code: LocaleCode;
  /** English name for the language */
  name: string;
  /** Native endonym shown in the switcher */
  nativeName: string;
  /** Document direction — EFIGS+P are ltr; keep this so `ar` can plug in later */
  dir: LocaleDirection;
};

export const locales: Record<LocaleCode, LocaleMeta> = {
  en: { code: "en", name: "English", nativeName: "English", dir: "ltr" },
  fr: { code: "fr", name: "French", nativeName: "Français", dir: "ltr" },
  it: { code: "it", name: "Italian", nativeName: "Italiano", dir: "ltr" },
  de: { code: "de", name: "German", nativeName: "Deutsch", dir: "ltr" },
  es: { code: "es", name: "Spanish", nativeName: "Español", dir: "ltr" },
  pt: { code: "pt", name: "Portuguese", nativeName: "Português", dir: "ltr" },
};

export const fallbackLocale: LocaleCode = "en";
export const defaultNS = "common" as const;

export function isLocaleCode(value: unknown): value is LocaleCode {
  return (
    typeof value === "string" &&
    (supportedLocales as readonly string[]).includes(value)
  );
}

export function getLocaleDir(locale: string): LocaleDirection {
  if (isLocaleCode(locale)) return locales[locale].dir;
  return "ltr";
}

export function getLocaleMeta(locale: string): LocaleMeta {
  if (isLocaleCode(locale)) return locales[locale];
  return locales[fallbackLocale];
}
