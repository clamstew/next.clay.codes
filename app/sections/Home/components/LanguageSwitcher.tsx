import { locales, supportedLocales } from "~/i18n/config";
import { useLocale } from "~/i18n/LocaleContext";
import { useTranslation } from "react-i18next";

export function LanguageSwitcher() {
  const { locale, setLocale } = useLocale();
  const { t } = useTranslation();

  return (
    <label className="lang-switch">
      <span className="sr-only">{t("a11y.language")}</span>
      <select
        className="btn lang-select"
        value={locale}
        aria-label={t("a11y.language")}
        title={t("a11y.language")}
        onChange={(event) => {
          const next = event.target.value;
          if (next in locales) {
            setLocale(locales[next as keyof typeof locales].code);
          }
        }}
      >
        {supportedLocales.map((code) => (
          <option key={code} value={code}>
            {code.toUpperCase()}
          </option>
        ))}
      </select>
    </label>
  );
}
