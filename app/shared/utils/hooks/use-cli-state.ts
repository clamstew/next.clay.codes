import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@remix-run/react";
import { allCommands, goSiteToCommands } from "~/components/constants";
import { terminalCommands } from "~/db/commands/terminal-commands";
import type { CommandHistoryItem } from "~/types";
import { EventKeyName, SpecialCommandOutputTokens } from "~/types";
import { updateCommandPromptValue } from "~/shared/utils/prompt";
import {
  getMatchingCommands,
  normalizeCommandInput,
} from "~/shared/utils/commands-utils";
import { tryEasterEgg } from "~/shared/utils/easter-eggs";
import { delayOpenSite, safeExitFullscreen } from "~/shared/utils/browser";
import {
  applyTheme,
  getPreferredTheme,
  persistTheme,
  type Theme,
} from "~/shared/utils/theme";
import {
  armCommandPromptKeyboardSettle,
  bindCommandPromptKeyboardGuards,
  scrollCommandPromptIntoView,
} from "~/shared/utils/command-prompt-scroll";
import { useTranslation } from "react-i18next";
import {
  getLocaleMeta,
  isLocaleCode,
  supportedLocales,
} from "~/i18n/config";
import { useLocale } from "~/i18n/LocaleContext";

const detectMatchingCommandFound = (
  matchingCommands: string[],
  command: string
): boolean => {
  const normalized = normalizeCommandInput(command);
  return matchingCommands.length === 1 && matchingCommands[0] === normalized;
};

const getNextHistoryIndex = (
  historyIndex: number,
  commandHistory: CommandHistoryItem[]
): number => {
  return historyIndex < commandHistory.length - 1
    ? historyIndex + 1
    : historyIndex;
};

function useCliState() {
  const { t } = useTranslation("common");
  const { locale, setLocale } = useLocale();
  const navigate = useNavigate();

  const commandPromptRef = useRef<HTMLInputElement>(null);
  const [command, setCommand] = useState("");
  const [commandError, setCommandError] = useState("");
  const [commandOutput, setCommandOutput] = useState("");
  const [commandHistory, setCommandHistory] = useState<CommandHistoryItem[]>(
    []
  );
  // Visible scrollback cutoff — full commandHistory stays intact for ↑/↓ and `history`.
  const [clearedHistoryCount, setClearedHistoryCount] = useState(0);
  const [isFullscreenTerminal, setIsFullscreenTerminal] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isRmrfActive, setIsRmrfActive] = useState(false);
  const [theme, setThemeState] = useState<Theme>("light");
  const [historyIndex, setHistoryIndex] = useState(-1);
  const draftRef = useRef("");

  useEffect(() => {
    const preferred = getPreferredTheme();
    setThemeState(preferred);
    applyTheme(preferred);
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    applyTheme(next);
    persistTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      applyTheme(next);
      persistTheme(next);
      return next;
    });
  }, []);

  const resetUi = useCallback(() => {
    setCommand("");
    setCommandError("");
    setCommandOutput("");
    setIsFullscreenTerminal(false);
    setIsFullscreen(false);
    setIsMinimized(false);
    setIsRmrfActive(false);
    safeExitFullscreen();
    updateCommandPromptValue(commandPromptRef, "");
    document.body.classList.remove(
      "is-fullscreen",
      "is-terminal",
      "is-minimized"
    );
  }, []);

  const enterFullscreenUi = useCallback((terminalMode: boolean) => {
    setIsMinimized(false);
    setIsFullscreen(true);
    setIsFullscreenTerminal(terminalMode);
    document.body.classList.add("is-fullscreen");
    document.body.classList.toggle("is-terminal", terminalMode);
    document.body.classList.remove("is-minimized");
    document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);

  const exitFullscreenUi = useCallback(() => {
    setIsFullscreen(false);
    setIsFullscreenTerminal(false);
    document.body.classList.remove("is-fullscreen", "is-terminal");
    safeExitFullscreen();
  }, []);

  const setMinimizedUi = useCallback((on: boolean) => {
    setIsMinimized(on);
    document.body.classList.toggle("is-minimized", on);
    if (on) {
      setIsFullscreen(false);
      setIsFullscreenTerminal(false);
      document.body.classList.remove("is-fullscreen", "is-terminal");
      safeExitFullscreen();
    }
  }, []);

  const runCommand = useCallback(
    (rawCommand: string, opts?: { openSite?: boolean }) => {
      const cmd = normalizeCommandInput(rawCommand);
      let output = "";
      let error = "";
      const openSite = opts?.openSite !== false;
      const tc = terminalCommands;

      if (isMinimized) {
        setMinimizedUi(false);
      }

      if (!cmd) {
        return;
      }

      // Open-site shortcuts (including unlisted asdf)
      if (cmd in goSiteToCommands) {
        const site = goSiteToCommands[cmd];
        // Stable English prefix — HistoryOutput localizes the visible label.
        output = `Opening site: ${site}`;
        setCommandOutput(output);
        setCommandError("");
        if (openSite) delayOpenSite(site);
      } else if (cmd === tc.lang.command || cmd.startsWith(`${tc.lang.command} `)) {
        const arg = cmd === tc.lang.command ? "" : cmd.slice(tc.lang.command.length).trim();
        if (!arg) {
          const lines = [
            t("lang.listHeader"),
            ...supportedLocales.map((code) => {
              const meta = getLocaleMeta(code);
              return t("lang.line", {
                code,
                nativeName: meta.nativeName,
              });
            }),
            "",
            t("lang.current", {
              code: locale,
              nativeName: getLocaleMeta(locale).nativeName,
            }),
            t("lang.usage"),
          ];
          output = lines.join("<br />");
        } else if (isLocaleCode(arg)) {
          setLocale(arg);
          const meta = getLocaleMeta(arg);
          output = t("lang.switched", {
            code: arg,
            nativeName: meta.nativeName,
          });
        } else {
          error = t("lang.unknown", { code: arg });
          output = "";
        }
        setCommandOutput(output);
        setCommandError(error);
      } else {
        const easterEgg = tryEasterEgg(cmd, t);
        if (easterEgg) {
          if (easterEgg.kind === "rmrf") {
            output = "💥";
            setCommandOutput(output);
            setCommandError("");
            setIsRmrfActive(true);
          } else {
            output = easterEgg.output;
            error = easterEgg.error ?? "";
            setCommandOutput(output);
            setCommandError(error);
          }
        } else {
          switch (cmd) {
            case tc.history.command: {
              const lines = [
                ...commandHistory.map((item) => `* ${item.command}`),
                `* ${cmd}`,
              ];
              output = lines.join("<br />");
              setCommandOutput(output);
              setCommandError("");
              break;
            }

            case tc.fullscreen.command: {
              enterFullscreenUi(false);
              output = t("terminal.fullscreen");
              setCommandOutput(output);
              setCommandError("");
              break;
            }

            case tc.minimize.command: {
              setMinimizedUi(true);
              output = t("terminal.minimize");
              setCommandOutput(output);
              setCommandError("");
              break;
            }

            case tc.clear.command: {
              output = "";
              setCommandOutput("");
              setCommandError("");
              setCommand("");
              // Hide prior scrollback and the `clear` entry that is appended below.
              setClearedHistoryCount(commandHistory.length + 1);
              exitFullscreenUi();
              updateCommandPromptValue(commandPromptRef, "");
              break;
            }

            case tc.terminal.command: {
              enterFullscreenUi(true);
              output = t("terminal.postFullscreenActivated");
              setCommandOutput(output);
              setCommandError("");
              break;
            }

            case tc.exit.command: {
              if (isFullscreenTerminal) {
                setIsFullscreenTerminal(false);
                document.body.classList.remove("is-terminal");
                output = t("terminal.exitedTerminal");
              } else if (isFullscreen) {
                exitFullscreenUi();
                output = t("terminal.exitedFullscreen");
              } else {
                output = t("terminal.nothingToExit");
              }
              setCommandOutput(output);
              setCommandError("");
              break;
            }

            case tc.compgen.command: {
              output = SpecialCommandOutputTokens.ShowCommandList;
              setCommandOutput(output);
              setCommandError("");
              break;
            }

            case tc.help.command: {
              output = SpecialCommandOutputTokens.ShowHelpList;
              setCommandOutput(output);
              setCommandError("");
              break;
            }

            case tc.theme.command: {
              const next = theme === "dark" ? "light" : "dark";
              setTheme(next);
              output = t("terminal.themeSwitched", {
                theme:
                  next === "dark"
                    ? t("topBar.themeDark")
                    : t("topBar.themeLight"),
              });
              setCommandOutput(output);
              setCommandError("");
              break;
            }

            case tc.blank.command:
            case "/blank": {
              output = t("terminal.blankMessage");
              setCommandOutput(output);
              setCommandError("");
              navigate("/blank");
              break;
            }

            case tc["rm -rf"].command: {
              output = "💥";
              setCommandOutput(output);
              setCommandError("");
              setIsRmrfActive(true);
              break;
            }

            default: {
              error = t("terminal.commandNotFound", { command: cmd });
              output = "";
              setCommandError(error);
              setCommandOutput("");
            }
          }
        }
      }

      setCommandHistory((prev) => [
        ...prev,
        {
          command: cmd,
          output,
          error,
          timestamp: Date.now(),
          isFullscreenTerminal,
          historyIndex,
          rawCommand: allCommands.find((item) => item.command === cmd),
        },
      ]);

      setCommand("");
      setHistoryIndex(-1);
      updateCommandPromptValue(commandPromptRef, "");
      armCommandPromptKeyboardSettle();
      scrollCommandPromptIntoView(commandPromptRef.current, {
        force: true,
        delay: 100,
      });
    },
    [
      commandHistory,
      enterFullscreenUi,
      exitFullscreenUi,
      historyIndex,
      isFullscreen,
      isFullscreenTerminal,
      isMinimized,
      locale,
      navigate,
      setLocale,
      setMinimizedUi,
      setTheme,
      t,
      theme,
    ]
  );

  useEffect(() => {
    // Effect runs after paint - the prompt input ref is populated by then.
    return bindCommandPromptKeyboardGuards(commandPromptRef.current);
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && isFullscreen && !isFullscreenTerminal) {
        setIsFullscreen(false);
        document.body.classList.remove("is-fullscreen");
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [isFullscreen, isFullscreenTerminal]);

  useEffect(() => {
    const focusPrompt = () => {
      if (isMinimized) setMinimizedUi(false);
      commandPromptRef.current?.focus({ preventScroll: true });
      scrollCommandPromptIntoView(commandPromptRef.current, { force: true });
    };

    const globalKeyDown = (event: KeyboardEvent) => {
      if (isRmrfActive && event.key === "Escape") {
        event.preventDefault();
        setIsRmrfActive(false);
        setCommandOutput("");
        return;
      }

      if (
        (event.key === "/" ||
          ((event.key === "k" || event.key === "K") &&
            (event.metaKey || event.ctrlKey))) &&
        document.activeElement !== commandPromptRef.current
      ) {
        const tag = (document.activeElement as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        event.preventDefault();
        focusPrompt();
      }
    };

    document.addEventListener("keydown", globalKeyDown);
    return () => document.removeEventListener("keydown", globalKeyDown);
  }, [isMinimized, isRmrfActive, setMinimizedUi]);

  const commandsThatMatchPartialCommand = getMatchingCommands(
    command,
    allCommands.filter((cmd) => cmd.status !== "unlisted")
  );

  useEffect(() => {
    const currentCommandPromptRef = commandPromptRef.current;
    if (!currentCommandPromptRef) return;

    const keyDownEventListener = (event: KeyboardEvent) => {
      switch (event.key as EventKeyName) {
        case EventKeyName.ArrowUp: {
          event.preventDefault();
          if (commandHistory.length > 0) {
            if (historyIndex === -1) {
              draftRef.current = command;
            }
            const newIndex = getNextHistoryIndex(historyIndex, commandHistory);
            setHistoryIndex(newIndex);
            const historicCommand =
              commandHistory[commandHistory.length - 1 - newIndex]?.command ||
              "";
            setCommand(historicCommand);
            updateCommandPromptValue(commandPromptRef, historicCommand);
          }
          break;
        }

        case EventKeyName.ArrowDown: {
          event.preventDefault();
          if (historyIndex > -1) {
            const newIndex = historyIndex - 1;
            setHistoryIndex(newIndex);
            const historicCommand =
              newIndex === -1
                ? draftRef.current
                : commandHistory[commandHistory.length - 1 - newIndex]
                    ?.command || "";
            setCommand(historicCommand);
            updateCommandPromptValue(commandPromptRef, historicCommand);
          }
          break;
        }

        case EventKeyName.Escape: {
          if (!event.shiftKey) {
            event.preventDefault();
            resetUi();
          }
          break;
        }

        case EventKeyName.Enter: {
          if (!event.shiftKey) {
            event.preventDefault();
            runCommand(command);
          }
          break;
        }

        case EventKeyName.Tab: {
          event.preventDefault();
          if (commandsThatMatchPartialCommand.length === 1) {
            const matchedCommand = commandsThatMatchPartialCommand[0];
            setCommand(matchedCommand.command);
            updateCommandPromptValue(commandPromptRef, matchedCommand.command);
          } else if (commandsThatMatchPartialCommand.length > 1) {
            const names = commandsThatMatchPartialCommand.map((c) => c.command);
            let prefix = names[0];
            for (const name of names.slice(1)) {
              while (!name.startsWith(prefix) && prefix.length > 0) {
                prefix = prefix.slice(0, -1);
              }
            }
            if (prefix.length > normalizeCommandInput(command).length) {
              setCommand(prefix);
              updateCommandPromptValue(commandPromptRef, prefix);
            }
          }
          break;
        }

        default: {
          setCommandError("");
          if (
            commandOutput !== SpecialCommandOutputTokens.ShowCommandList &&
            commandOutput !== SpecialCommandOutputTokens.ShowHelpList
          ) {
            setCommandOutput("");
          }
        }
      }
    };

    currentCommandPromptRef.addEventListener("keydown", keyDownEventListener);

    return () => {
      currentCommandPromptRef.removeEventListener(
        "keydown",
        keyDownEventListener
      );
    };
  }, [
    command,
    commandHistory,
    historyIndex,
    runCommand,
    resetUi,
    commandOutput,
    commandsThatMatchPartialCommand,
  ]);

  const tryAgain = () => {
    setCommand("");
    setCommandError("");
    setCommandOutput("");
    updateCommandPromptValue(commandPromptRef, "");
    commandPromptRef.current?.focus({ preventScroll: true });
    armCommandPromptKeyboardSettle();
    scrollCommandPromptIntoView(commandPromptRef.current, { force: true });
  };

  const matchingCommandTyped = detectMatchingCommandFound(
    commandsThatMatchPartialCommand.map((cmd) => cmd.command),
    command
  );

  const fillCommand = (value: string) => {
    setCommand(value);
    updateCommandPromptValue(commandPromptRef, value);
    commandPromptRef.current?.focus({ preventScroll: true });
    armCommandPromptKeyboardSettle();
    scrollCommandPromptIntoView(commandPromptRef.current, { force: true });
  };

  const visibleCommandHistory = commandHistory.slice(clearedHistoryCount);

  return {
    commandPromptRef,
    command,
    setCommand,
    commandError,
    commandOutput,
    setCommandOutput,
    commandHistory,
    visibleCommandHistory,
    isFullscreenTerminal,
    setIsFullscreenTerminal,
    isFullscreen,
    isMinimized,
    setMinimizedUi,
    isRmrfActive,
    setIsRmrfActive,
    theme,
    setTheme,
    toggleTheme,
    historyIndex,
    runCommand,
    tryAgain,
    matchingCommandTyped,
    commandsThatMatchPartialCommand,
    fillCommand,
    resetUi,
    enterFullscreenUi,
    exitFullscreenUi,
  };
}

export default useCliState;
