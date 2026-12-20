import type { RefObject } from "react";
import type { Command, CommandHistoryItem } from "~/types";
import { SpecialCommandOutputTokens } from "~/types";
import { CommandList } from "~/sections/Terminal/components/CommandList";
import { HelpList } from "~/sections/Terminal/components/HelpList";
import { CommandSuggestions } from "./CommandSuggestions";
import { allCommands } from "~/components/constants";
import { terminalCommands } from "~/db/commands/terminal-commands";

interface TerminalWindowProps {
  commandPromptRef: RefObject<HTMLInputElement>;
  command: string;
  setCommand: (value: string) => void;
  commandError: string;
  commandOutput: string;
  commandHistory: CommandHistoryItem[];
  matchingCommands: Command[];
  matchingCommandTyped: boolean;
  tryAgain: () => void;
  fillCommand: (cmd: string) => void;
  runCommand: (cmd: string) => void;
  isFullscreen: boolean;
  isTerminalMode: boolean;
  isMinimized: boolean;
  onMinimize: () => void;
  onRestore: () => void;
  onToggleFullscreen: () => void;
}

function HistoryOutput({ item }: { item: CommandHistoryItem }) {
  if (item.error) {
    return <div className="tline terr">{item.error}</div>;
  }

  if (
    item.output === SpecialCommandOutputTokens.ShowCommandList ||
    item.output === SpecialCommandOutputTokens.ShowHelpList ||
    !item.output
  ) {
    return null;
  }

  if (item.output.startsWith("Opening site: ")) {
    const url = item.output.replace("Opening site: ", "");
    return (
      <div className="tline tout">
        Opening site:{" "}
        <a
          className="tlink"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {url}
        </a>
      </div>
    );
  }

  return (
    <div
      className="tline tout"
      dangerouslySetInnerHTML={{ __html: item.output }}
    />
  );
}

export function TerminalWindow({
  commandPromptRef,
  command,
  setCommand,
  commandOutput,
  commandHistory,
  matchingCommands,
  matchingCommandTyped,
  tryAgain,
  fillCommand,
  runCommand,
  isFullscreen,
  isTerminalMode,
  isMinimized,
  onMinimize,
  onRestore,
  onToggleFullscreen,
}: TerminalWindowProps) {
  const modeLabel = isTerminalMode
    ? "terminal"
    : isFullscreen
      ? "fullscreen"
      : isMinimized
        ? "minimized"
        : "home";

  const showFullList = isFullscreen || isTerminalMode;
  const showCommandList =
    commandOutput === SpecialCommandOutputTokens.ShowCommandList;
  const showHelpList =
    commandOutput === SpecialCommandOutputTokens.ShowHelpList;

  return (
    <section
      className="terminal"
      data-terminal
      aria-label="Terminal"
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest("a,button,input")) return;
        if (window.getSelection()?.toString()) return;
        if (isMinimized) {
          onRestore();
          return;
        }
        commandPromptRef.current?.focus({ preventScroll: true });
      }}
    >
      <div className="tbar">
        <div className="dots">
          <button
            type="button"
            className="min"
            aria-label="Minimize terminal"
            title="minimize"
            aria-pressed={isMinimized}
            onClick={onMinimize}
          />
          <i aria-hidden="true" />
          <button
            type="button"
            className="fs"
            aria-label="Toggle fullscreen terminal"
            title="fullscreen"
            aria-pressed={isFullscreen || isTerminalMode}
            onClick={onToggleFullscreen}
          />
        </div>
        <div className="tt">
          terminal{" "}
          <span>
            · / · <span>{modeLabel}</span>
          </span>
        </div>
        <div className="acts">
          <button type="button" className="btn" onClick={onMinimize}>
            — <span className="full-label">minimize</span>
          </button>
          <button type="button" className="btn" onClick={onToggleFullscreen}>
            ⛶ <span className="full-label">full</span>
          </button>
        </div>
      </div>

      <div className="screen">
        <div className="term-output" aria-live="polite">
          {commandHistory.map((item) => (
            <div key={`${item.timestamp}-${item.command}`}>
              <div className="tline">
                <span className="tp" aria-hidden="true">
                  $&gt;
                </span>{" "}
                <span>{item.command}</span>
              </div>
              <HistoryOutput item={item} />
            </div>
          ))}

          {showCommandList && (
            <CommandList commands={allCommands} onCommandClick={fillCommand} />
          )}
          {showHelpList && (
            <HelpList
              commands={terminalCommands}
              onCommandClick={fillCommand}
            />
          )}
        </div>

        <label className="promptrow">
          <span className="tp" aria-hidden="true">
            $&gt;
          </span>
          <input
            id="command-prompt"
            ref={commandPromptRef}
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="run a command ..."
            aria-label="Command prompt"
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
          />
          <span className="hint">
            <kbd>Tab</kbd> <kbd>↑</kbd>
            <kbd>↓</kbd>
          </span>
        </label>

        {!command.trim() && !showFullList && !showCommandList && !showHelpList && (
          <p className="term-hint">Try: help, compgen, github, notes</p>
        )}

        <CommandSuggestions
          matchingCommands={matchingCommands}
          command={command}
          tryAgain={tryAgain}
          onFill={fillCommand}
          onRun={runCommand}
          exactMatch={matchingCommandTyped}
          showFullListWhenEmpty={
            showFullList && !showCommandList && !showHelpList
          }
        />
      </div>
    </section>
  );
}
