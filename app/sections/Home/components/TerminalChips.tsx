import { terminalCommands } from "~/db/commands/terminal-commands";
import { useCommandTranslation } from "~/shared/utils/hooks/use-command-translation";
import { useTranslation } from "react-i18next";

const listedTerminalCommands = Object.values(terminalCommands).filter(
  (cmd) =>
    cmd.status === "active" &&
    cmd.command !== "theme" &&
    cmd.command !== "blank"
);

interface TerminalChipsProps {
  onFill: (command: string) => void;
}

export function TerminalChips({ onFill }: TerminalChipsProps) {
  const { t } = useTranslation();
  const { translateCommand } = useCommandTranslation();

  return (
    <div className="cmdrow">
      <h2 className="sec-h">
        <span>{t("home.terminalHeading")}</span>
        <span>{t("home.terminalHint")}</span>
      </h2>
      <div className="chips" aria-label={t("a11y.terminalCommands")}>
        {listedTerminalCommands.map((raw) => {
          const cmd = translateCommand(raw);
          return (
            <button
              key={cmd.command}
              type="button"
              className="chip"
              title={cmd.description}
              onClick={() => onFill(cmd.command)}
            >
              <span aria-hidden="true">{cmd.emoji}</span>
              {cmd.command}
            </button>
          );
        })}
      </div>
    </div>
  );
}
