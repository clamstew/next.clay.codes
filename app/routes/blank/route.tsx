import { useEffect } from "react";
import { useNavigate } from "@remix-run/react";
import type { MetaFunction } from "@netlify/remix-runtime";
import { json } from "@netlify/remix-runtime";
import { useTranslation } from "react-i18next";
import { detectLocale, serializeLocaleCookie } from "~/i18n/detect";
import { getFixedT } from "~/i18n/instance";

export async function loader({ request }: { request: Request }) {
  const locale = detectLocale(request);
  const t = getFixedT(locale);

  return json(
    {
      locale,
      title: t("meta.blankTitle"),
      description: t("meta.blankDescription"),
    },
    {
      headers: {
        "Set-Cookie": serializeLocaleCookie(locale),
      },
    }
  );
}

export const meta: MetaFunction<typeof loader> = ({ data }) => {
  return [
    { title: data?.title ?? "clay.codes / about:blank" },
    {
      name: "description",
      content: data?.description ?? "If about:blank had a darkmode.",
    },
    { name: "robots", content: "noindex" },
  ];
};

export default function BlankPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        navigate("/");
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  const exit = () => navigate("/");

  return (
    <div
      className="bg-black w-full h-full absolute top-0 left-0 bottom-0 right-0 cursor-pointer"
      onClick={exit}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") exit();
      }}
      role="button"
      tabIndex={0}
      aria-label={t("a11y.exitBlank")}
    >
      <span className="absolute right-4 bottom-3 text-[#3a3a3a] font-mono text-xs hover:text-[#5a5a5a]">
        {t("blank.hint")}
      </span>
    </div>
  );
}
