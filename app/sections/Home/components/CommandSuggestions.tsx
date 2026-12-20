import { useTranslation } from "react-i18next";
import type { Command } from "~/types";

interface CommandSuggestionsProps {
  matchingCommands: Command[];
  command: string;
  tryAgain: () => void;
  onFill: (cmd: string) => void;
  onRun: (cmd: string) => void;
  exactMatch: boolean;
  /** When true (fullscreen/terminal), show the full list even with empty input. */
  showFullListWhenEmpty?: boolean;
}

export const CommandSuggestions = ({
  matchingCommands,
  command,
  tryAgain,
  onFill,
  onRun,
  exactMatch,
  showFullListWhenEmpty = false,
}: CommandSuggestionsProps) => {
  const { t } = useTranslation();
  const trimmed = command.trim();

  // Critic polish: no 16-row dump on home initial load — only typeahead while typing,
  // or the full list when cards are hidden (fullscreen / terminal mode).
  if (!trimmed && !showFullListWhenEmpty) {
    return null;
  }

  const hasMatches = matchingCommands.length > 0;
  const showNone = trimmed.length > 0 && !hasMatches;

  return (
    <div className="sugg" data-suggestions>
      {!showNone && (
        <h2>
          {trimmed
            ? t("suggestions.matching")
            : showFullListWhenEmpty
              ? t("suggestions.toTry")
              : t("suggestions.matching")}
        </h2>
      )}
      {showNone && (
        <div className="none">
          {t("suggestions.none")}{" "}
          <button type="button" onClick={tryAgain}>
            {t("suggestions.tryAgain")}
          </button>
        </div>
      )}
      {hasMatches && (
        <ul>
          {matchingCommands.map((cmd) => (
            <li key={cmd.command}>
              <button
                type="button"
                className="tcmd"
                onClick={() => onFill(cmd.command)}
                title={cmd.description}
              >
                <span className="temoji" aria-hidden="true">
                  {cmd.emoji || "▻"}
                </span>
                <span>{cmd.command}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {exactMatch && (
        <div className="enter">
          {t("suggestions.pressEnter")}{" "}
          <button
            type="button"
            className="enter-key"
            onClick={() => onRun(command)}
          >
            {t("suggestions.enter")}
          </button>{" "}
          {t("suggestions.or")}{" "}
          <button type="button" onClick={tryAgain}>
            {t("suggestions.tryAgain")}
          </button>
        </div>
      )}
    </div>
  );
};
