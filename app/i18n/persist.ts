import {
  LOCALE_COOKIE_NAME,
  LOCALE_STORAGE_KEY,
  getLocaleDir,
  type LocaleCode,
} from "./config";

/** Drop `?lng=` so a later reload uses the cookie, not a stale query override. */
export function stripLngQueryParam(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("lng")) return;
  url.searchParams.delete("lng");
  const search = url.searchParams.toString();
  const next = `${url.pathname}${search ? `?${search}` : ""}${url.hash}`;
  window.history.replaceState(window.history.state, "", next);
}

/** Persist locale for the next SSR request and mirror it in localStorage. */
export function persistLocale(locale: LocaleCode): void {
  if (typeof document !== "undefined") {
    const maxAge = 60 * 60 * 24 * 365;
    const secure =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `${LOCALE_COOKIE_NAME}=${encodeURIComponent(
      locale
    )}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
    document.documentElement.lang = locale;
    document.documentElement.dir = getLocaleDir(locale);
  }

  stripLngQueryParam();

  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // ignore quota / private mode
  }
}
