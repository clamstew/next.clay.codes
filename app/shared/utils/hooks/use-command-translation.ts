import { useTranslation } from "react-i18next";
import type { Command } from "~/types";

export function useCommandTranslation() {
  const { t } = useTranslation("common");

  const translateCommand = (command: Command): Command => {
    const key = `commands.${command.command}`;
    return {
      ...command,
      title: t(`${key}.title`, { defaultValue: command.title }),
      description: t(`${key}.description`, {
        defaultValue: command.description,
      }),
    };
  };

  const translateCommands = (commands: Command[]): Command[] =>
    commands.map(translateCommand);

  return { translateCommand, translateCommands };
}
