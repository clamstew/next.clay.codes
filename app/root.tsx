import { json } from "@netlify/remix-runtime";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
  useLoaderData,
  useRouteError,
  useRouteLoaderData,
  Link,
} from "@remix-run/react";
import type {
  HeadersFunction,
  LinksFunction,
  MetaFunction,
} from "@netlify/remix-runtime";
import { useCallback, useEffect, useState } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import "~/styles/tactile.css";
import { createI18nInstance, getFixedT } from "~/i18n/instance";
import {
  fallbackLocale,
  getLocaleDir,
  isLocaleCode,
  LOCALE_COOKIE_NAME,
  type LocaleCode,
} from "~/i18n/config";
import {
  detectLocale,
  localeResponseHeaders,
  normalizeLocaleTag,
} from "~/i18n/detect";
import { LocaleProvider } from "~/i18n/LocaleContext";
import { THEME_BOOTSTRAP_SCRIPT } from "~/shared/utils/theme";

type RootLoaderData = {
  locale: string;
  title: string;
  description: string;
};

export const links: LinksFunction = () => [
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  { rel: "alternate icon", href: "/favicon.ico" },
  { rel: "canonical", href: "https://clay.codes/" },
  {
    rel: "preconnect",
    href: "https://fonts.googleapis.com",
  },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=JetBrains+Mono:wght@400;500;700&display=swap",
  },
];

export const meta: MetaFunction<typeof loader> = ({ data }) => {
  const title = data?.title ?? "Clay Stewart · clay.codes";
  const description =
    data?.description ??
    "Slowly building an online web computer about myself and interests, I guess. 🤷‍♂️";

  return [
    { title },
    { name: "description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:url", content: "https://clay.codes/" },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:site_name", content: "clay.codes" },
    { name: "twitter:card", content: "summary" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "theme-color", content: "#fbf8f2" },
  ];
};

export async function loader({ request }: { request: Request }) {
  const locale = detectLocale(request);
  const t = getFixedT(locale);

  return json(
    {
      locale,
      title: t("meta.title"),
      description: t("meta.description"),
    },
    {
      headers: localeResponseHeaders(locale, request),
    }
  );
}

/** Keep locale Vary/Cookie headers on the document response. */
export const headers: HeadersFunction = ({ loaderHeaders }) => {
  const next = new Headers(loaderHeaders);
  const vary = new Set(
    (next.get("Vary") ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
  );
  vary.add("Accept-Language");
  vary.add("Cookie");
  next.set("Vary", [...vary].join(", "));
  return next;
};

function readBrowserLocaleFallback(): LocaleCode {
  if (typeof document === "undefined") return fallbackLocale;

  const htmlLang = normalizeLocaleTag(document.documentElement.lang);
  if (htmlLang) return htmlLang;

  const match = document.cookie.match(
    new RegExp(`(?:^|; )${LOCALE_COOKIE_NAME}=([^;]*)`)
  );
  if (match?.[1]) {
    const fromCookie = normalizeLocaleTag(decodeURIComponent(match[1]));
    if (fromCookie) return fromCookie;
  }

  return fallbackLocale;
}

export default function App() {
  const { locale: loaderLocale } = useLoaderData<typeof loader>();
  const initialLocale: LocaleCode = isLocaleCode(loaderLocale)
    ? loaderLocale
    : fallbackLocale;

  // One instance per app tree — created with the SSR/loader locale so hydration matches.
  const [i18n] = useState(() => createI18nInstance(initialLocale));
  const [locale, setLocaleState] = useState<LocaleCode>(initialLocale);

  useEffect(() => {
    setLocaleState(initialLocale);
    if (i18n.language !== initialLocale) {
      void i18n.changeLanguage(initialLocale);
    }
  }, [initialLocale, i18n]);

  const onLocaleChange = useCallback(
    (next: LocaleCode) => {
      void i18n.changeLanguage(next);
      setLocaleState(next);
    },
    [i18n]
  );

  const dir = getLocaleDir(locale);

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
        <script
          dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }}
        />
      </head>
      <body>
        <I18nextProvider i18n={i18n}>
          <LocaleProvider locale={locale} onLocaleChange={onLocaleChange}>
            <Outlet />
          </LocaleProvider>
        </I18nextProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  const is404 = isRouteErrorResponse(error) && error.status === 404;
  const rootData = useRouteLoaderData("root") as RootLoaderData | undefined;

  const locale: LocaleCode = isLocaleCode(rootData?.locale)
    ? rootData.locale
    : readBrowserLocaleFallback();

  const [i18n] = useState(() => createI18nInstance(locale));
  const dir = getLocaleDir(locale);
  const t = i18n.getFixedT(locale);

  useEffect(() => {
    if (i18n.language !== locale) {
      void i18n.changeLanguage(locale);
    }
  }, [i18n, locale]);

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Single title — skip <Meta /> so root home title does not duplicate. */}
        <title>
          {is404 ? t("meta.notFoundTitle") : t("meta.errorTitle")}
        </title>
        <meta
          name="description"
          content={
            is404 ? t("error.notFoundBody") : t("error.genericBody")
          }
        />
        <Links />
        <script
          dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }}
        />
      </head>
      <body>
        <I18nextProvider i18n={i18n}>
          <ErrorBoundaryBody is404={is404} />
        </I18nextProvider>
        <Scripts />
      </body>
    </html>
  );
}

function ErrorBoundaryBody({ is404 }: { is404: boolean }) {
  const { t } = useTranslation();

  return (
    <main className="error-page">
      <p className="eyebrow" style={{ justifyContent: "center" }}>
        {t("error.brand")}
      </p>
      <h1>{is404 ? t("error.notFoundHeading") : t("error.oopsHeading")}</h1>
      <p>{is404 ? t("error.notFoundBody") : t("error.genericBody")}</p>
      <Link className="btn" to="/">
        {t("error.backHome")}
      </Link>
    </main>
  );
}
