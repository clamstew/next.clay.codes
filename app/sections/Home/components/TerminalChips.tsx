import { terminalCommands } from "~/db/commands/terminal-commands";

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
  return (
    <div className="cmdrow">
      <h2 className="sec-h">
        <span>Terminal commands</span>
        <span>fills the prompt</span>
      </h2>
      <div className="chips" aria-label="Terminal command shortcuts">
        {listedTerminalCommands.map((cmd) => (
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
        ))}
      </div>
    </div>
  );
}
