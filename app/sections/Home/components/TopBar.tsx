import { Link } from "@remix-run/react";
import type { Theme } from "~/shared/utils/theme";

interface TopBarProps {
  theme: Theme;
  onToggleTheme: () => void;
}

export function TopBar({ theme, onToggleTheme }: TopBarProps) {
  return (
    <header className="top">
      <a className="mark" href="/">
        <span className="sq" aria-hidden="true">
          &gt;_
        </span>
        <span>&lt;clay.codes /&gt;</span>
      </a>
      <nav aria-label="Site controls">
        <button
          type="button"
          className="btn"
          onClick={onToggleTheme}
          aria-pressed={theme === "dark"}
          title="Toggle theme"
        >
          <span aria-hidden="true">{theme === "dark" ? "○" : "◐"}</span>
          <span className="lbl">{theme === "dark" ? "light" : "dark"}</span>
        </button>
        <Link className="btn" to="/blank" title="/blank — If about:blank had a darkmode.">
          /blank
        </Link>
      </nav>
    </header>
  );
}
