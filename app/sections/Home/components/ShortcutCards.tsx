import { goSiteCommands } from "~/db/commands/open-site-commands";
import { getHostLabel } from "~/shared/utils/url";
import { useCommandTranslation } from "~/shared/utils/hooks/use-command-translation";
import { useTranslation } from "react-i18next";

const listedShortcuts = Object.values(goSiteCommands).filter(
  (cmd) => cmd.status === "active" && cmd.url
);

interface ShortcutCardsProps {
  onRun: (command: string) => void;
}

export function ShortcutCards({ onRun }: ShortcutCardsProps) {
  const { t } = useTranslation();
  const { translateCommand } = useCommandTranslation();

  return (
    <div className="cards" aria-label={t("a11y.shortcutCards")}>
      {listedShortcuts.map((raw) => {
        const cmd = translateCommand(raw);
        const isFeatured = cmd.command === "jods";
        return (
          <a
            key={cmd.command}
            className={isFeatured ? "card card--featured" : "card"}
            href={cmd.url}
            target="_blank"
            rel="noopener noreferrer"
            title={cmd.description}
            onClick={(event) => {
              // Keep Cmd/Ctrl/middle-click as native navigation; plain click runs via terminal.
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey ||
                event.button !== 0
              ) {
                return;
              }
              event.preventDefault();
              onRun(cmd.command);
            }}
          >
            <span className="e" aria-hidden="true">
              {cmd.emoji}
            </span>
            <span className="c">{cmd.command}</span>
            <span className="t">{cmd.title}</span>
            <span className="h">{getHostLabel(cmd.url!)}</span>
            <span className="go" aria-hidden="true">
              ↗
            </span>
          </a>
        );
      })}
    </div>
  );
}
