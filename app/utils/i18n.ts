/**
 * Back-compat entry for i18n helpers.
 * Prefer importing from `~/i18n/*` in new code.
 */
export { createI18nInstance, getFixedT } from "~/i18n/instance";
export {
  supportedLocales,
  fallbackLocale,
  locales,
  getLocaleDir,
  isLocaleCode,
  type LocaleCode,
} from "~/i18n/config";
