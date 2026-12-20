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
  // Resources are bundled — init synchronously for SSR / hydration.
  initImmediate: false as const,
};

/**
 * Create a fresh i18n instance for a React render tree (client or SSR).
 * Always create per tree — never share a mutable singleton across requests.
 */
export function createI18nInstance(locale: string): I18nInstance {
  const instance = createInstance();
  void instance.use(initReactI18next).init({
    ...sharedInit,
    react: { useSuspense: false },
    lng: locale,
  });
  return instance;
}

/**
 * Translate outside React (loaders / meta).
 * Uses a one-shot instance without binding the React plugin, so concurrent
 * SSR requests cannot race on a process-wide singleton.
 */
export function getFixedT(locale: string) {
  const instance = createInstance();
  void instance.init({
    ...sharedInit,
    lng: locale,
  });
  return instance.getFixedT(locale, defaultNS);
}
