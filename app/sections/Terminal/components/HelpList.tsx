import { useTranslation } from "react-i18next";
import type { Command } from "~/types";

interface HelpListProps {
  commands: Record<string, Command>;
  onCommandClick: (command: string) => void;
}

export const HelpList = ({ commands, onCommandClick }: HelpListProps) => {
  const { t } = useTranslation();

  return (
    <div className="tout tlist">
      <div className="tlist-h">{t("lists.availableWithDescriptions")}</div>
      <div className="tlist-g">
        {Object.values(commands)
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
