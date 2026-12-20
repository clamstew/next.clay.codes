import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import {
  getLocaleDir,
  getLocaleMeta,
  isLocaleCode,
  type LocaleCode,
  locales,
  supportedLocales,
} from "./config";
import { persistLocale } from "./persist";

type LocaleContextValue = {
  locale: LocaleCode;
  dir: "ltr" | "rtl";
  setLocale: (locale: LocaleCode) => void;
  supportedLocales: readonly LocaleCode[];
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({
  locale,
  onLocaleChange,
  children,
}: {
  locale: LocaleCode;
  onLocaleChange: (locale: LocaleCode) => void;
  children: ReactNode;
}) {
  const setLocale = useCallback(
    (next: LocaleCode) => {
      if (!isLocaleCode(next)) return;
      persistLocale(next);
      if (next !== locale) {
        onLocaleChange(next);
      }
    },
    [locale, onLocaleChange]
  );

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      dir: getLocaleDir(locale),
      setLocale,
      supportedLocales,
    }),
    [locale, setLocale]
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used within LocaleProvider");
  }
  return ctx;
}

export function useOptionalLocale(): LocaleContextValue | null {
  return useContext(LocaleContext);
}

export function listLocaleLines() {
  return supportedLocales.map((code) => {
    const meta = locales[code];
    return { code, nativeName: meta.nativeName, name: meta.name };
  });
}

export { getLocaleMeta, isLocaleCode };
