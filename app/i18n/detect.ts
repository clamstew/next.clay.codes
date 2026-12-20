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
 * Normalize a language tag the same way Accept-Language is handled
 * (`FR` → `fr`, `fr-CA` → `fr`).
 */
export function normalizeLocaleTag(
  value: string | null | undefined
): LocaleCode | null {
  if (!value || value === "*") return null;
  const tag = value.trim().toLowerCase();
  if (!tag) return null;
  if (isLocaleCode(tag)) return tag;
  const base = tag.split("-")[0];
  if (isLocaleCode(base)) return base;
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
      const segments = part.trim().split(";");
      const tag = segments[0]?.trim().toLowerCase();
      if (!tag) return null;
      let q = 1;
      for (const param of segments.slice(1)) {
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
    const matched = normalizeLocaleTag(tag);
    if (matched && supported.includes(matched)) return matched;
  }

  return null;
}

/**
 * Resolve locale: `?lng=` → cookie → Accept-Language → fallback.
 * Cookie + query keep SSR and client in sync (no hydration mismatch).
 */
export function detectLocale(request: Request): LocaleCode {
  const url = new URL(request.url);
  const fromQuery = normalizeLocaleTag(url.searchParams.get("lng"));
  if (fromQuery) return fromQuery;

  const fromCookie = normalizeLocaleTag(
    parseCookieValue(request.headers.get("Cookie"), LOCALE_COOKIE_NAME)
  );
  if (fromCookie) return fromCookie;

  const fromHeader = matchAcceptLanguage(
    request.headers.get("Accept-Language")
  );
  if (fromHeader) return fromHeader;

  return fallbackLocale;
}

function requestIsHttps(request?: Request): boolean {
  if (!request) return false;
  if (request.url.startsWith("https:")) return true;
  const forwarded = request.headers.get("x-forwarded-proto");
  return forwarded?.split(",")[0]?.trim() === "https";
}

export function serializeLocaleCookie(
  locale: LocaleCode,
  request?: Request
): string {
  const maxAge = 60 * 60 * 24 * 365;
  const secure = requestIsHttps(request) ? "; Secure" : "";
  return `${LOCALE_COOKIE_NAME}=${encodeURIComponent(
    locale
  )}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

/** Shared HTML response headers for locale-aware pages. */
export function localeResponseHeaders(
  locale: LocaleCode,
  request: Request
): HeadersInit {
  // Include Origin so Vite/CORS dev middleware does not clobber locale Vary.
  return {
    "Set-Cookie": serializeLocaleCookie(locale, request),
    Vary: "Accept-Language, Cookie, Origin",
  };
}
