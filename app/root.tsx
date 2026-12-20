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
  Link,
} from "@remix-run/react";
import type { LinksFunction, MetaFunction } from "@netlify/remix-runtime";
import { useChangeLanguage } from "remix-i18next/react";
import { useTranslation } from "react-i18next";
import "~/styles/tactile.css";
import getI18nInstance from "./utils/i18n";
import { THEME_BOOTSTRAP_SCRIPT } from "~/shared/utils/theme";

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

export const meta: MetaFunction = () => [
  { title: "Clay Stewart · clay.codes" },
  {
    name: "description",
    content:
      "Slowly building an online web computer about myself and interests, I guess. 🤷‍♂️",
  },
  { property: "og:type", content: "website" },
  { property: "og:url", content: "https://clay.codes/" },
  { property: "og:title", content: "Clay Stewart · clay.codes" },
  {
    property: "og:description",
    content:
      "Slowly building an online web computer about myself and interests, I guess. 🤷‍♂️",
  },
  { property: "og:site_name", content: "clay.codes" },
  { name: "twitter:card", content: "summary" },
  { name: "twitter:title", content: "Clay Stewart · clay.codes" },
  {
    name: "twitter:description",
    content:
      "Slowly building an online web computer about myself and interests, I guess. 🤷‍♂️",
  },
  { name: "theme-color", content: "#fbf8f2" },
];

function normalizeLocale(headerValue: string | null): string {
  if (!headerValue || headerValue === "*") return "en";
  const primary = headerValue.split(",")[0]?.trim().split(";")[0]?.trim();
  if (!primary || primary === "*") return "en";
  // Site only ships English today.
  return primary.toLowerCase().startsWith("en") ? "en" : "en";
}

export async function loader({ request }: { request: Request }) {
  const locale = normalizeLocale(request.headers.get("Accept-Language"));
  return json({ locale });
}

getI18nInstance("en");

export default function App() {
  const { locale } = useLoaderData<typeof loader>();
  const { i18n } = useTranslation();
  useChangeLanguage(locale);

  return (
    <html lang={locale} dir={i18n.dir()} suppressHydrationWarning>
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
        <Outlet />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  const is404 = isRouteErrorResponse(error) && error.status === 404;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{is404 ? "404 · clay.codes" : "Error · clay.codes"}</title>
        <Meta />
        <Links />
        <script
          dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }}
        />
      </head>
      <body>
        <main className="error-page">
          <p className="eyebrow" style={{ justifyContent: "center" }}>
            clay.codes
          </p>
          <h1>{is404 ? "404" : "Oops"}</h1>
          <p>
            {is404
              ? "That path isn't a command yet. Try the homepage prompt instead."
              : "Something went wrong loading this page."}
          </p>
          <Link className="btn" to="/">
            ← back home
          </Link>
        </main>
        <Scripts />
      </body>
    </html>
  );
}
