import {
  fallbackLocale,
  isLocaleCode,
  type LocaleCode,
  supportedLocales,
  LOCALE_COOKIE_NAME,
} from "./config";

function parseCookieValue(
  cookieHeader: string | null,
  name: string
): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === name) {
      return decodeURIComponent(rest.join("=").trim());
    }
  }
  return null;
}

/**
 * Pick the best supported locale from an Accept-Language header.
 * Honors q-values and base language tags (e.g. `fr-CA` → `fr`).
 */
export function matchAcceptLanguage(
  header: string | null,
  supported: readonly string[] = supportedLocales
): LocaleCode | null {
  if (!header || header === "*") return null;

  const ranked = header
    .split(",")
    .map((part) => {
      const [tagRaw, ...params] = part.trim().split(";");
      const tag = tagRaw?.trim().toLowerCase();
      if (!tag) return null;
      let q = 1;
      for (const param of params) {
        const [k, v] = param.trim().split("=");
        if (k === "q" && v) {
          const parsed = Number.parseFloat(v);
          if (!Number.isNaN(parsed)) q = parsed;
        }
      }
      return { tag, q };
    })
    .filter((item): item is { tag: string; q: number } => Boolean(item))
    .sort((a, b) => b.q - a.q);

  for (const { tag } of ranked) {
    if (supported.includes(tag) && isLocaleCode(tag)) return tag;
    const base = tag.split("-")[0];
    if (supported.includes(base) && isLocaleCode(base)) return base;
  }

  return null;
}

/**
 * Resolve locale: `?lng=` → cookie → Accept-Language → fallback.
 * Cookie + query keep SSR and client in sync (no hydration mismatch).
 */
export function detectLocale(request: Request): LocaleCode {
  const url = new URL(request.url);
  const fromQuery = url.searchParams.get("lng");
  if (isLocaleCode(fromQuery)) return fromQuery;

  const fromCookie = parseCookieValue(
    request.headers.get("Cookie"),
    LOCALE_COOKIE_NAME
  );
  if (isLocaleCode(fromCookie)) return fromCookie;

  const fromHeader = matchAcceptLanguage(
    request.headers.get("Accept-Language")
  );
  if (fromHeader) return fromHeader;

  return fallbackLocale;
}

export function serializeLocaleCookie(locale: LocaleCode): string {
  const maxAge = 60 * 60 * 24 * 365;
  return `${LOCALE_COOKIE_NAME}=${encodeURIComponent(
    locale
  )}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
}
