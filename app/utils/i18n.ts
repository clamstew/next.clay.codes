/**
 * Back-compat entry for the shared i18n instance.
 * Prefer importing from `~/i18n/instance` in new code.
 */
export { ensureI18n as default, ensureI18n, getFixedT } from "~/i18n/instance";
export {
  supportedLocales,
  fallbackLocale,
  locales,
  getLocaleDir,
  isLocaleCode,
  type LocaleCode,
} from "~/i18n/config";
