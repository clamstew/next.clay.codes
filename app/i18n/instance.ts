import { createInstance, type i18n as I18nInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import {
  defaultNS,
  fallbackLocale,
  supportedLocales,
} from "./config";
import { resources } from "./resources";

const sharedInit = {
  resources,
  fallbackLng: fallbackLocale,
  supportedLngs: [...supportedLocales],
  defaultNS,
  ns: [defaultNS],
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
  // Resources are bundled — init synchronously for SSR / hydration.
  initImmediate: false as const,
};

/**
 * Create a fresh i18n instance for a render tree.
 * Prefer this over a process-wide singleton so concurrent SSR requests
 * (and client hydration) cannot race on language state.
 */
export function createI18nInstance(locale: string): I18nInstance {
  const instance = createInstance();
  void instance.use(initReactI18next).init({
    ...sharedInit,
    lng: locale,
  });
  return instance;
}

/** Translate outside React (loaders / meta). Safe: one-shot instance. */
export function getFixedT(locale: string) {
  const instance = createI18nInstance(locale);
  return instance.getFixedT(locale, defaultNS);
}

/**
 * Keep a lightweight default instance for ErrorBoundary / module evaluation
 * when no provider is mounted yet. Prefer createI18nInstance in the app tree.
 */
let defaultInstance: I18nInstance | null = null;

export function ensureI18n(locale: string = fallbackLocale): I18nInstance {
  if (!defaultInstance) {
    defaultInstance = createI18nInstance(locale);
  } else if (defaultInstance.language !== locale) {
    void defaultInstance.changeLanguage(locale);
  }
  return defaultInstance;
}

export default ensureI18n;
