import { Link } from "@remix-run/react";
import { useTranslation } from "react-i18next";
import type { Theme } from "~/shared/utils/theme";
import { LanguageSwitcher } from "./LanguageSwitcher";

interface TopBarProps {
  theme: Theme;
  onToggleTheme: () => void;
}

export function TopBar({ theme, onToggleTheme }: TopBarProps) {
  const { t } = useTranslation();

  return (
    <header className="top">
      <a className="mark" href="/">
        <span className="sq" aria-hidden="true">
          &gt;_
        </span>
        <span>&lt;clay.codes /&gt;</span>
      </a>
      <nav aria-label={t("a11y.siteControls")}>
        <LanguageSwitcher />
        <button
          type="button"
          className="btn"
          onClick={onToggleTheme}
          aria-pressed={theme === "dark"}
          title={t("a11y.toggleTheme")}
        >
          <span aria-hidden="true">{theme === "dark" ? "○" : "◐"}</span>
          <span className="lbl">
            {theme === "dark" ? t("topBar.themeLight") : t("topBar.themeDark")}
          </span>
        </button>
        <Link
          className="btn"
          to="/blank"
          title={t("topBar.blankTitle")}
        >
          {t("topBar.blank")}
        </Link>
      </nav>
    </header>
  );
}
