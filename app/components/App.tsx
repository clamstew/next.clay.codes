import { useEffect } from "react";
import { Trans, useTranslation } from "react-i18next";
import useCliState from "~/shared/utils/hooks/use-cli-state";
import { RmrfFullscreenOutput } from "~/shared/components/RmrfFullscreenOutput";
import { TopBar } from "~/sections/Home/components/TopBar";
import { ShortcutCards } from "~/sections/Home/components/ShortcutCards";
import { TerminalChips } from "~/sections/Home/components/TerminalChips";
import { TerminalWindow } from "~/sections/Home/components/TerminalWindow";

function App() {
  const { t } = useTranslation();
  const {
    commandPromptRef,
    command,
    commandError,
    commandOutput,
    visibleCommandHistory,
    isFullscreenTerminal,
    isFullscreen,
    isMinimized,
    isRmrfActive,
    setIsRmrfActive,
    theme,
    toggleTheme,
    runCommand,
    tryAgain,
    matchingCommandTyped,
    setCommand,
    commandsThatMatchPartialCommand,
    fillCommand,
    setMinimizedUi,
    enterFullscreenUi,
    exitFullscreenUi,
  } = useCliState();

  useEffect(() => {
    // Prefer keyboard users / fine pointers getting an immediate prompt focus.
    if (window.matchMedia("(pointer: fine)").matches) {
      commandPromptRef.current?.focus({ preventScroll: true });
    }
  }, [commandPromptRef]);

  return (
    <>
      <a className="skip-link" href="#command-prompt">
        {t("a11y.skipToPrompt")}
      </a>

      <TopBar theme={theme} onToggleTheme={toggleTheme} />

      <main className="desk">
        <section className="hello">
          <div className="hello-top">
            <p className="eyebrow">{t("home.eyebrow")}</p>
            <h1>
              <Trans
                i18nKey="home.heading"
                components={{ em: <em /> }}
              />
            </h1>
            <p className="bio">{t("home.bio")}</p>
          </div>

          <h2 className="sec-h">
            <span>{t("home.shortcutsHeading")}</span>
            <span>{t("home.shortcutsHint")}</span>
          </h2>
          <ShortcutCards onRun={runCommand} />
          <TerminalChips onFill={fillCommand} />
        </section>

        <TerminalWindow
          commandPromptRef={commandPromptRef}
          command={command}
          setCommand={setCommand}
          commandError={commandError}
          commandOutput={commandOutput}
          commandHistory={visibleCommandHistory}
          matchingCommands={commandsThatMatchPartialCommand}
          matchingCommandTyped={matchingCommandTyped}
          tryAgain={tryAgain}
          fillCommand={fillCommand}
          runCommand={runCommand}
          isFullscreen={isFullscreen}
          isTerminalMode={isFullscreenTerminal}
          isMinimized={isMinimized}
          onMinimize={() => setMinimizedUi(true)}
          onRestore={() => {
            setMinimizedUi(false);
            commandPromptRef.current?.focus({ preventScroll: true });
          }}
          onToggleFullscreen={() => {
            if (isFullscreen || isFullscreenTerminal) {
              exitFullscreenUi();
            } else {
              enterFullscreenUi(false);
            }
          }}
        />
      </main>

      <footer className="foot">
        <span>
          <Trans
            i18nKey="footer.focusHint"
            components={{ kbd: <kbd /> }}
          />
        </span>
        <span>
          <a
            href="https://github.com/clamstew/next.clay.codes"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("footer.siteCode")}
          </a>
        </span>
      </footer>

      <button
        type="button"
        className="pill"
        aria-label={t("a11y.restoreTerminal")}
        onClick={() => {
          setMinimizedUi(false);
          commandPromptRef.current?.focus({ preventScroll: true });
        }}
      >
        <span className="tp">$&gt;</span> {t("pill.restore")}
      </button>

      {isRmrfActive && (
        <RmrfFullscreenOutput
          onRecover={() => {
            setIsRmrfActive(false);
          }}
        />
      )}
    </>
  );
}

export default App;
