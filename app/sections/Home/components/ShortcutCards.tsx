import { goSiteCommands } from "~/db/commands/open-site-commands";
import { getHostLabel } from "~/shared/utils/url";

const listedShortcuts = Object.values(goSiteCommands).filter(
  (cmd) => cmd.status === "active" && cmd.url
);

interface ShortcutCardsProps {
  onRun: (command: string) => void;
}

export function ShortcutCards({ onRun }: ShortcutCardsProps) {
  return (
    <div className="cards" aria-label="Shortcut cards">
      {listedShortcuts.map((cmd) => (
        <a
          key={cmd.command}
          className="card"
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
      ))}
    </div>
  );
}
