import { useTranslation } from "react-i18next";
import type { Command } from "~/types";

interface CommandListProps {
  commands: Command[];
  onCommandClick: (command: string) => void;
}

export const CommandList = ({ commands, onCommandClick }: CommandListProps) => {
  const { t } = useTranslation();

  return (
    <div className="tout tlist">
      <div className="tlist-h">{t("lists.available")}</div>
      <div className="tlist-g">
        {commands
          .filter((cmd) => cmd.status !== "unlisted")
          .map((cmd) => (
            <div key={cmd.command} className="tlist-i">
              <button
                type="button"
                className="tcmd"
                onClick={() => onCommandClick(cmd.command)}
              >
                <span className="temoji" aria-hidden="true">
                  {cmd.emoji || "▻"}
                </span>
                <span>{cmd.command}</span>
              </button>
              <div className="tlist-d">
                <b>{cmd.title}</b> — {cmd.description}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
};
