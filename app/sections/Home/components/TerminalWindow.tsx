import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { Command, CommandHistoryItem } from "~/types";
import { SpecialCommandOutputTokens } from "~/types";
import { CommandList } from "~/sections/Terminal/components/CommandList";
import { HelpList } from "~/sections/Terminal/components/HelpList";
import { CommandSuggestions } from "./CommandSuggestions";
import { allCommands } from "~/components/constants";
import { terminalCommands } from "~/db/commands/terminal-commands";
import { useCommandTranslation } from "~/shared/utils/hooks/use-command-translation";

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
  const { t } = useTranslation();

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

  const openingPrefix = "Opening site: ";
  if (item.output.startsWith(openingPrefix)) {
    const url = item.output.slice(openingPrefix.length);
    return (
      <div className="tline tout">
        {t("terminal.openingSite")}{" "}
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
  const { t } = useTranslation();
  const { translateCommands } = useCommandTranslation();

  const modeLabel = isTerminalMode
    ? t("terminal.mode.terminal")
    : isFullscreen
      ? t("terminal.mode.fullscreen")
      : isMinimized
        ? t("terminal.mode.minimized")
        : t("terminal.mode.home");

  const showFullList = isFullscreen || isTerminalMode;
  const showCommandList =
    commandOutput === SpecialCommandOutputTokens.ShowCommandList;
  const showHelpList =
    commandOutput === SpecialCommandOutputTokens.ShowHelpList;

  const translatedMatches = translateCommands(matchingCommands);
  const translatedAll = translateCommands(
    allCommands.filter((cmd) => cmd.status !== "unlisted")
  );
  const translatedHelp = Object.fromEntries(
    Object.entries(terminalCommands).map(([key, cmd]) => [
      key,
      translateCommands([cmd])[0],
    ])
  );

  return (
    <section
      className="terminal"
      data-terminal
      aria-label={t("a11y.terminal")}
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
            aria-label={t("a11y.minimizeTerminal")}
            title={t("terminal.minimizeBtn")}
            aria-pressed={isMinimized}
            onClick={onMinimize}
          />
          <i aria-hidden="true" />
          <button
            type="button"
            className="fs"
            aria-label={t("a11y.toggleFullscreen")}
            title={t("terminal.fullscreenBtn")}
            aria-pressed={isFullscreen || isTerminalMode}
            onClick={onToggleFullscreen}
          />
        </div>
        <div className="tt">
          {t("terminal.title")}{" "}
          <span>
            · / · <span>{modeLabel}</span>
          </span>
        </div>
        <div className="acts">
          <button type="button" className="btn" onClick={onMinimize}>
            — <span className="full-label">{t("terminal.minimizeBtn")}</span>
          </button>
          <button type="button" className="btn" onClick={onToggleFullscreen}>
            ⛶ <span className="full-label">{t("terminal.fullscreenBtn")}</span>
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
            <CommandList commands={translatedAll} onCommandClick={fillCommand} />
          )}
          {showHelpList && (
            <HelpList
              commands={translatedHelp}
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
            placeholder={t("terminal.placeholder")}
            aria-label={t("a11y.commandPrompt")}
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
          <p className="term-hint">{t("terminal.hint")}</p>
        )}

        <CommandSuggestions
          matchingCommands={translatedMatches}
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
