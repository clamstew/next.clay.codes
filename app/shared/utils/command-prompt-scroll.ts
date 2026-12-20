/** Visual-viewport-aware scrolling so the mobile keyboard never covers #command-prompt. */

const KEYBOARD_HEIGHT_THRESHOLD = 100;
const SAFE_TOP_PX = 16;
const SAFE_BOTTOM_PX = 24;
/** Place the prompt near this fraction of the visual viewport height. */
const TARGET_VIEWPORT_RATIO = 0.45;

export type ScrollPromptOptions = {
  /** Scroll even if the prompt already sits inside the safe band (fillCommand / focus). */
  force?: boolean;
  /** Optional delay before measuring (legacy callers / post-layout). */
  delay?: number;
};

export function getPreferredScrollBehavior(): ScrollBehavior {
  if (typeof window === "undefined") return "auto";
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

/** Keyboard chrome height in layout-viewport CSS pixels (0 when closed / unavailable). */
export function getKeyboardHeight(): number {
  if (typeof window === "undefined") return 0;
  const vv = window.visualViewport;
  if (!vv) return 0;
  return Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
}

export function isTouchOrVirtualKeyboardActive(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(pointer: coarse)").matches) return true;
  return getKeyboardHeight() > KEYBOARD_HEIGHT_THRESHOLD;
}

export function setKeyboardInset(px: number): void {
  if (typeof document === "undefined") return;
  document.documentElement.style.setProperty(
    "--keyboard-inset",
    `${Math.max(0, Math.round(px))}px`
  );
}

export function clearKeyboardInset(): void {
  setKeyboardInset(0);
}

function findScrollableScreen(el: HTMLElement): HTMLElement | null {
  const screen = el.closest(".screen");
  return screen instanceof HTMLElement ? screen : null;
}

function isPromptOutsideSafeBand(
  rect: DOMRect,
  vv: VisualViewport
): boolean {
  const bandTop = vv.offsetTop + SAFE_TOP_PX;
  const bandBottom = vv.offsetTop + vv.height - SAFE_BOTTOM_PX;
  return rect.top < bandTop || rect.bottom > bandBottom;
}

/**
 * Scroll the window and/or the terminal `.screen` so `prompt` sits comfortably
 * inside the visual viewport (above the on-screen keyboard on mobile).
 * Desktop keeps unobtrusive `block: "nearest"` behavior.
 */
export function scrollCommandPromptIntoView(
  prompt: HTMLElement | null | undefined,
  options: ScrollPromptOptions = {}
): void {
  if (!prompt || typeof window === "undefined") return;

  const run = () => {
    const el = prompt;
    if (!el.isConnected) return;

    const behavior = getPreferredScrollBehavior();
    const vv = window.visualViewport;
    const useVisualViewport =
      !!vv && isTouchOrVirtualKeyboardActive();

    if (!useVisualViewport || !vv) {
      el.scrollIntoView({ behavior, block: "nearest" });
      return;
    }

    const rect = el.getBoundingClientRect();
    if (!options.force && !isPromptOutsideSafeBand(rect, vv)) {
      return;
    }

    const targetCenter = vv.offsetTop + vv.height * TARGET_VIEWPORT_RATIO;
    const promptCenter = (rect.top + rect.bottom) / 2;
    let remaining = promptCenter - targetCenter;

    if (Math.abs(remaining) < 1) return;

    const screen = findScrollableScreen(el);
    if (screen && screen.scrollHeight > screen.clientHeight + 1) {
      const before = screen.scrollTop;
      const maxScroll = screen.scrollHeight - screen.clientHeight;
      const next = Math.min(maxScroll, Math.max(0, before + remaining));
      const applied = next - before;
      if (Math.abs(applied) >= 1) {
        screen.scrollBy({ top: applied, behavior });
        remaining -= applied;
      }
    }

    if (Math.abs(remaining) >= 1) {
      window.scrollBy({ top: remaining, behavior });
    }
  };

  if (options.delay != null && options.delay > 0) {
    window.setTimeout(run, options.delay);
    return;
  }

  // Wait a frame so focus / keyboard-inset padding can settle before measuring.
  requestAnimationFrame(() => {
    requestAnimationFrame(run);
  });
}

const FOCUS_FALLBACK_MS = 300;

/**
 * While `#command-prompt` is focused, keep `--keyboard-inset` in sync with the
 * virtual keyboard and re-scroll on visualViewport *resize* (not scroll).
 * Returns an unsubscribe that also clears the inset.
 */
export function bindCommandPromptKeyboardGuards(
  prompt: HTMLInputElement | null | undefined
): () => void {
  if (!prompt || typeof window === "undefined") {
    return () => {};
  }

  let listening = false;
  let fallbackTimer: number | null = null;

  const syncInsetFromViewport = () => {
    if (document.activeElement !== prompt) {
      clearKeyboardInset();
      return;
    }
    setKeyboardInset(getKeyboardHeight());
  };

  const onVisualViewportResize = () => {
    syncInsetFromViewport();
    // Height changed (keyboard animating) — nudge prompt if obscured.
    scrollCommandPromptIntoView(prompt, { force: false });
  };

  const attachViewportListener = () => {
    const vv = window.visualViewport;
    if (!vv || listening) return;
    vv.addEventListener("resize", onVisualViewportResize);
    listening = true;
  };

  const detachViewportListener = () => {
    const vv = window.visualViewport;
    if (!vv || !listening) return;
    vv.removeEventListener("resize", onVisualViewportResize);
    listening = false;
  };

  const clearFallbackTimer = () => {
    if (fallbackTimer != null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
  };

  const onFocus = () => {
    attachViewportListener();
    syncInsetFromViewport();
    scrollCommandPromptIntoView(prompt, { force: true });

    // Some mobile browsers animate the keyboard before/without a resize event.
    if (
      window.matchMedia("(pointer: coarse)").matches ||
      getKeyboardHeight() > KEYBOARD_HEIGHT_THRESHOLD
    ) {
      clearFallbackTimer();
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = null;
        syncInsetFromViewport();
        scrollCommandPromptIntoView(prompt, { force: true });
      }, FOCUS_FALLBACK_MS);
    }
  };

  const onBlur = () => {
    clearFallbackTimer();
    detachViewportListener();
    clearKeyboardInset();
  };

  prompt.addEventListener("focus", onFocus);
  prompt.addEventListener("blur", onBlur);

  // If already focused when the effect mounts (e.g. desktop autofocus), sync once.
  if (document.activeElement === prompt) {
    onFocus();
  }

  return () => {
    clearFallbackTimer();
    detachViewportListener();
    prompt.removeEventListener("focus", onFocus);
    prompt.removeEventListener("blur", onBlur);
    if (document.activeElement !== prompt) {
      clearKeyboardInset();
    }
  };
}
