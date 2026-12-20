/** Visual-viewport-aware scrolling so the mobile keyboard never covers #command-prompt. */

const KEYBOARD_HEIGHT_THRESHOLD = 100;
const SAFE_TOP_PX = 16;
const SAFE_BOTTOM_PX = 24;
/** Place the prompt near this fraction of the visual viewport height. */
const TARGET_VIEWPORT_RATIO = 0.45;
/** Bounded window after focus/activation where resize may auto-scroll. */
const KEYBOARD_SETTLE_MS = 600;
const FOCUS_FALLBACK_MS = 300;

export type ScrollPromptOptions = {
  /** Scroll even if the prompt already sits inside the safe band (fillCommand / focus). */
  force?: boolean;
  /** Optional delay before measuring (legacy callers / post-layout). */
  delay?: number;
};

/** Invalidates pending rAF / delayed scrolls from scrollCommandPromptIntoView. */
let scrollEpoch = 0;

/**
 * Active settle controller registered by bindCommandPromptKeyboardGuards.
 * fillCommand / runCommand / tryAgain re-arm through armCommandPromptKeyboardSettle.
 */
let activeSettleArm: (() => void) | null = null;

export function getPreferredScrollBehavior(): ScrollBehavior {
  if (typeof window === "undefined") return "auto";
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

/**
 * Keyboard chrome height in layout-viewport CSS pixels (0 when closed / unavailable).
 * Ignores pinch-zoom and sub-threshold toolbar-only deltas. Does not subtract
 * visualViewport.offsetTop (that shrinks mid-scroll on iOS Safari).
 */
export function getKeyboardHeight(): number {
  if (typeof window === "undefined") return 0;
  const vv = window.visualViewport;
  if (!vv) return 0;
  if (vv.scale !== 1) return 0;
  const height = Math.max(0, window.innerHeight - vv.height);
  if (height < KEYBOARD_HEIGHT_THRESHOLD) return 0;
  return height;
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

/** Cancel any pending programmatic prompt scroll (rAF or delayed). */
export function cancelPendingCommandPromptScroll(): void {
  scrollEpoch += 1;
}

/**
 * Re-arm the keyboard-open settle window while `#command-prompt` is focused.
 * Call from fillCommand / runCommand / tryAgain so delayed keyboard animation
 * can still lift the prompt even when focus did not re-fire.
 */
export function armCommandPromptKeyboardSettle(): void {
  activeSettleArm?.();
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

  const epoch = ++scrollEpoch;

  const run = () => {
    if (epoch !== scrollEpoch) return;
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

  const schedule = () => {
    if (epoch !== scrollEpoch) return;
    // Wait a frame so focus / keyboard-inset padding can settle before measuring.
    requestAnimationFrame(() => {
      if (epoch !== scrollEpoch) return;
      requestAnimationFrame(run);
    });
  };

  if (options.delay != null && options.delay > 0) {
    window.setTimeout(schedule, options.delay);
    return;
  }

  schedule();
}

/**
 * While `#command-prompt` is focused, keep `--keyboard-inset` in sync with the
 * virtual keyboard. Auto-scroll on visualViewport resize only during a bounded
 * settle window after focus/activation, and only when keyboard height grows.
 * User scroll (touchmove / wheel) cancels pending settle work immediately.
 * Returns an unsubscribe that always clears the inset.
 */
export function bindCommandPromptKeyboardGuards(
  prompt: HTMLInputElement | null | undefined
): () => void {
  if (!prompt || typeof window === "undefined") {
    return () => {};
  }

  let listening = false;
  let userScrollListening = false;
  let fallbackTimer: number | null = null;
  let settleTimer: number | null = null;
  let settleUntil = 0;
  let peakKeyboardHeight = 0;

  const syncInsetFromViewport = () => {
    if (document.activeElement !== prompt) {
      clearKeyboardInset();
      return;
    }
    setKeyboardInset(getKeyboardHeight());
  };

  const clearFallbackTimer = () => {
    if (fallbackTimer != null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
  };

  const clearSettleTimer = () => {
    if (settleTimer != null) {
      window.clearTimeout(settleTimer);
      settleTimer = null;
    }
  };

  const isSettling = () => Date.now() < settleUntil;

  const cancelSettle = () => {
    settleUntil = 0;
    clearFallbackTimer();
    clearSettleTimer();
    cancelPendingCommandPromptScroll();
  };

  const beginSettleWindow = () => {
    settleUntil = Date.now() + KEYBOARD_SETTLE_MS;
    peakKeyboardHeight = getKeyboardHeight();
    clearFallbackTimer();
    clearSettleTimer();

    settleTimer = window.setTimeout(() => {
      settleTimer = null;
      settleUntil = 0;
    }, KEYBOARD_SETTLE_MS);

    // Some mobile browsers animate the keyboard before/without a resize event.
    if (
      window.matchMedia("(pointer: coarse)").matches ||
      getKeyboardHeight() > KEYBOARD_HEIGHT_THRESHOLD
    ) {
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = null;
        if (!isSettling()) return;
        syncInsetFromViewport();
        scrollCommandPromptIntoView(prompt, { force: true });
      }, FOCUS_FALLBACK_MS);
    }
  };

  const onVisualViewportResize = () => {
    syncInsetFromViewport();
    // Only auto-scroll during the settle window, and only when the keyboard
    // height actually increases (ignore toolbar collapse/expand churn).
    if (!isSettling()) return;

    const kb = getKeyboardHeight();
    if (kb <= peakKeyboardHeight) return;
    peakKeyboardHeight = kb;
    if (kb < KEYBOARD_HEIGHT_THRESHOLD) return;

    scrollCommandPromptIntoView(prompt, { force: false });
  };

  const onUserScrollIntent = () => {
    if (!isSettling() && fallbackTimer == null) return;
    cancelSettle();
  };

  const attachUserScrollListeners = () => {
    if (userScrollListening) return;
    window.addEventListener("touchmove", onUserScrollIntent, {
      passive: true,
      capture: true,
    });
    window.addEventListener("wheel", onUserScrollIntent, {
      passive: true,
      capture: true,
    });
    userScrollListening = true;
  };

  const detachUserScrollListeners = () => {
    if (!userScrollListening) return;
    window.removeEventListener("touchmove", onUserScrollIntent, true);
    window.removeEventListener("wheel", onUserScrollIntent, true);
    userScrollListening = false;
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

  const armSettle = () => {
    if (document.activeElement !== prompt) return;
    attachViewportListener();
    attachUserScrollListeners();
    syncInsetFromViewport();
    beginSettleWindow();
  };

  const onFocus = () => {
    armSettle();
    scrollCommandPromptIntoView(prompt, { force: true });
  };

  const onBlur = () => {
    cancelSettle();
    detachUserScrollListeners();
    detachViewportListener();
    clearKeyboardInset();
  };

  const onInput = () => {
    if (document.activeElement !== prompt) return;
    const vv = window.visualViewport;
    if (!vv) return;
    const rect = prompt.getBoundingClientRect();
    // Only re-arm / scroll when the user types while the prompt is off-band.
    if (!isPromptOutsideSafeBand(rect, vv)) return;
    armSettle();
    scrollCommandPromptIntoView(prompt, { force: false });
  };

  prompt.addEventListener("focus", onFocus);
  prompt.addEventListener("blur", onBlur);
  prompt.addEventListener("input", onInput);
  activeSettleArm = armSettle;

  // If already focused when the effect mounts (e.g. desktop autofocus), sync once.
  if (document.activeElement === prompt) {
    onFocus();
  }

  const cleanup = () => {
    if (activeSettleArm === armSettle) {
      activeSettleArm = null;
    }
    cancelSettle();
    detachUserScrollListeners();
    detachViewportListener();
    prompt.removeEventListener("focus", onFocus);
    prompt.removeEventListener("blur", onBlur);
    prompt.removeEventListener("input", onInput);
    delete (prompt as HTMLInputElement & { __keyboardGuardsCleanup?: () => void })
      .__keyboardGuardsCleanup;
    // Always clear: unmount may happen while still focused.
    clearKeyboardInset();
  };

  // Headless verify script invokes this to simulate effect unmount while focused.
  Object.defineProperty(prompt, "__keyboardGuardsCleanup", {
    configurable: true,
    writable: true,
    value: cleanup,
  });

  return cleanup;
}
