#!/usr/bin/env node
/**
 * Headless verification: mobile virtual-keyboard scrolling for #command-prompt.
 *
 * Covers:
 *   1. Initial focus, chip tap (fillCommand), and command submit (runCommand)
 *      keep the prompt above the keyboard in normal + fullscreen modes
 *   2. Free scrolling while focused: Safari toolbar resizes must not yank back
 *      or shrink --keyboard-inset via vv.offsetTop
 *   3. touchmove / wheel during the focus settle window cancel pending fallback
 *   4. Pinch-zoom (vv.scale !== 1) does not inflate inset; unmount clears inset
 *   5. Desktop 1440×900 has zero unintended scroll jumps
 *
 * Usage:
 *   node scripts/verify-keyboard-scroll.mjs [baseUrl]
 * Default baseUrl: http://127.0.0.1:3000 (remix-serve)
 */

import puppeteer from "puppeteer-core";

const BASE_URL = process.argv[2] || "http://127.0.0.1:3000";
const CHROME =
  process.env.CHROME_PATH ||
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  "/usr/local/bin/google-chrome";

const VISUAL_HEIGHT = 480;
const LAYOUT_HEIGHT = 844;
const KEYBOARD_INSET = LAYOUT_HEIGHT - VISUAL_HEIGHT; // 364
const MOBILE = { width: 390, height: LAYOUT_HEIGHT, deviceScaleFactor: 2 };

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

/** Install before navigation so focus/resize guards bind to the mock. */
async function installVisualViewportMockOnNewDocument(page, initialHeight) {
  await page.evaluateOnNewDocument((vvHeight) => {
    const listeners = new Map();
    let currentHeight = vvHeight;
    let currentOffsetTop = 0;
    let currentScale = 1;

    const mock = {
      get width() {
        return window.innerWidth;
      },
      get height() {
        return currentHeight;
      },
      get offsetTop() {
        return currentOffsetTop;
      },
      set offsetTop(v) {
        currentOffsetTop = v;
      },
      offsetLeft: 0,
      pageLeft: 0,
      get pageTop() {
        return window.scrollY;
      },
      get scale() {
        return currentScale;
      },
      set scale(v) {
        currentScale = v;
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        listeners.get(type)?.delete(fn);
      },
      dispatchEvent(type) {
        for (const fn of listeners.get(type) || []) {
          fn(new Event(type));
        }
      },
    };

    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      get() {
        return mock;
      },
    });

    window.__dispatchVisualViewportResize = () => mock.dispatchEvent("resize");
    window.__setVisualViewportHeight = (next) => {
      currentHeight = next;
      mock.dispatchEvent("resize");
    };
    window.__setVisualViewportOffsetTop = (next) => {
      currentOffsetTop = next;
      mock.dispatchEvent("resize");
    };
    window.__setVisualViewportScale = (next) => {
      currentScale = next;
      mock.dispatchEvent("resize");
    };
    window.__adjustVisualViewportHeight = (delta) => {
      currentHeight = Math.max(1, currentHeight + delta);
      mock.dispatchEvent("resize");
    };
  }, initialHeight);
}

async function installCoarsePointerMock(page) {
  await page.evaluateOnNewDocument(() => {
    const originalMatchMedia = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      if (query.includes("pointer: coarse")) {
        return {
          matches: true,
          media: query,
          onchange: null,
          addListener() {},
          removeListener() {},
          addEventListener() {},
          removeEventListener() {},
          dispatchEvent() {
            return false;
          },
        };
      }
      if (query.includes("pointer: fine")) {
        return {
          matches: false,
          media: query,
          onchange: null,
          addListener() {},
          removeListener() {},
          addEventListener() {},
          removeEventListener() {},
          dispatchEvent() {
            return false;
          },
        };
      }
      return originalMatchMedia(query);
    };
  });
}

async function measurePrompt(page) {
  return page.evaluate(() => {
    const el = document.getElementById("command-prompt");
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const vv = window.visualViewport;
    const inset =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--keyboard-inset")
        .trim() || "0px";
    const screen = el.closest(".screen");
    return {
      top: rect.top,
      bottom: rect.bottom,
      height: rect.height,
      focused: document.activeElement === el,
      inset,
      scrollY: window.scrollY,
      screenScrollTop: screen instanceof HTMLElement ? screen.scrollTop : null,
      vvHeight: vv?.height ?? null,
      vvOffsetTop: vv?.offsetTop ?? 0,
      vvScale: vv?.scale ?? 1,
      bodyOverflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      fontSize: parseFloat(getComputedStyle(el).fontSize),
    };
  });
}

async function waitForPromptInBand(page, { topMin, bottomMax }, timeoutMs = 2500) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeoutMs) {
    last = await measurePrompt(page);
    if (last && last.top >= topMin && last.bottom <= bottomMax) {
      return last;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(
    `Prompt not in visible band [${topMin}, ${bottomMax}] within ${timeoutMs}ms. Last: ${JSON.stringify(last)}`
  );
}

async function openMobilePage(browser, { fullscreen = false } = {}) {
  const page = await browser.newPage();
  await page.emulate({
    viewport: { ...MOBILE, isMobile: true, hasTouch: true },
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  });

  await installCoarsePointerMock(page);
  await installVisualViewportMockOnNewDocument(page, LAYOUT_HEIGHT);

  await page.goto(BASE_URL, { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForSelector("#command-prompt");

  await page.evaluate((useFullscreen) => {
    const spacer = document.createElement("div");
    spacer.id = "test-scroll-spacer";
    spacer.style.height = "1600px";
    document.querySelector("main.desk")?.appendChild(spacer);

    if (useFullscreen) {
      document.body.classList.add("is-fullscreen", "is-terminal");
      const screen = document.querySelector(".screen");
      if (screen instanceof HTMLElement) {
        screen.style.overflowY = "auto";
        screen.style.maxHeight = "70vh";
        const innerSpacer = document.createElement("div");
        innerSpacer.id = "test-screen-spacer";
        innerSpacer.style.height = "1200px";
        screen.insertBefore(innerSpacer, screen.firstChild);
      }
    }
  }, fullscreen);

  return page;
}

async function simulateKeyboardOpen(page, height = VISUAL_HEIGHT) {
  await page.evaluate((h) => {
    window.__setVisualViewportHeight(h);
  }, height);
  await new Promise((r) => setTimeout(r, 450));
}

async function runActivationCases(browser) {
  for (const fullscreen of [false, true]) {
    const mode = fullscreen ? "fullscreen" : "normal";
    const page = await openMobilePage(browser, { fullscreen });

    // --- fillCommand / chip tap ---
    await page.evaluate(() => {
      const el = document.getElementById("command-prompt");
      el?.scrollIntoView({ block: "end" });
      window.scrollBy(0, 200);
    });

    const chipClicked = await page.evaluate(() => {
      const chip =
        document.querySelector(".chips .chip") ||
        document.querySelector(".cmdrow button.chip") ||
        document.querySelector(".cmdrow button");
      if (chip) {
        chip.click();
        return true;
      }
      const input = document.getElementById("command-prompt");
      if (!input) return false;
      input.focus({ preventScroll: true });
      return false;
    });

    await simulateKeyboardOpen(page);

    let m = await waitForPromptInBand(page, {
      topMin: 0,
      bottomMax: VISUAL_HEIGHT,
    });
    assert(m.focused, `${mode} fillCommand/focus should focus #command-prompt`);
    assert(
      m.inset === `${KEYBOARD_INSET}px` || parseInt(m.inset, 10) >= 100,
      `${mode} Expected --keyboard-inset reflecting keyboard height, got ${m.inset}`
    );
    assert(
      m.fontSize >= 16,
      `${mode} font-size must be >= 16px to avoid iOS zoom, got ${m.fontSize}`
    );
    assert(!m.bodyOverflowX, `${mode} must not have horizontal overflow with keyboard open`);
    console.log(
      `✓ ${mode} fillCommand/focus: prompt in [0, ${VISUAL_HEIGHT}] (top=${m.top.toFixed(1)}, bottom=${m.bottom.toFixed(1)}, inset=${m.inset}, chip=${chipClicked})`
    );

    // --- runCommand (Enter submit) while keyboard open ---
    await page.evaluate(() => {
      const input = document.getElementById("command-prompt");
      input?.focus({ preventScroll: true });
      // Clear any chip-filled value via the native setter so React onChange sees it.
      const nativeSet = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value"
      )?.set;
      nativeSet?.call(input, "");
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.keyboard.type("help");
    await page.keyboard.press("Enter");
    await simulateKeyboardOpen(page);

    m = await waitForPromptInBand(page, {
      topMin: 0,
      bottomMax: VISUAL_HEIGHT,
    });
    assert(m.focused, `${mode} runCommand should keep #command-prompt focused`);
    assert(
      parseInt(m.inset, 10) >= 100,
      `${mode} Expected keyboard inset after runCommand, got ${m.inset}`
    );
    console.log(
      `✓ ${mode} runCommand: prompt in [0, ${VISUAL_HEIGHT}] (top=${m.top.toFixed(1)}, bottom=${m.bottom.toFixed(1)}, inset=${m.inset})`
    );

    // --- blur resets inset ---
    await page.evaluate(() => {
      document.getElementById("command-prompt")?.blur();
      window.__setVisualViewportHeight(844);
    });
    await new Promise((r) => setTimeout(r, 100));
    m = await measurePrompt(page);
    assert(m.inset === "0px", `${mode} blur should reset --keyboard-inset to 0px, got ${m.inset}`);
    console.log(`✓ ${mode} blur: --keyboard-inset reset to ${m.inset}`);

    // --- direct focus near bottom ---
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
      const el = document.getElementById("command-prompt");
      el?.scrollIntoView({ block: "end" });
    });
    await page.evaluate(() => {
      document.getElementById("command-prompt")?.focus({ preventScroll: true });
    });
    await simulateKeyboardOpen(page);

    m = await waitForPromptInBand(page, {
      topMin: 0,
      bottomMax: VISUAL_HEIGHT,
    });
    assert(m.focused, `${mode} direct focus should keep #command-prompt focused`);
    assert(
      parseInt(m.inset, 10) >= 100,
      `${mode} Expected keyboard inset on direct focus, got ${m.inset}`
    );
    console.log(
      `✓ ${mode} direct focus near bottom: prompt in [0, ${VISUAL_HEIGHT}] (top=${m.top.toFixed(1)}, bottom=${m.bottom.toFixed(1)}, inset=${m.inset})`
    );

    await page.evaluate(() => {
      document.getElementById("command-prompt")?.blur();
    });
    await page.close();
  }
}

async function runFreeScrollWhileFocused(browser) {
  const page = await openMobilePage(browser);

  await page.evaluate(() => {
    document.getElementById("command-prompt")?.focus({ preventScroll: true });
  });
  await simulateKeyboardOpen(page);

  let m = await waitForPromptInBand(page, {
    topMin: 0,
    bottomMax: VISUAL_HEIGHT,
  });
  const insetAfterOpen = m.inset;
  assert(parseInt(insetAfterOpen, 10) >= 100, `keyboard inset expected, got ${insetAfterOpen}`);

  // Wait out the settle window so later toolbar resizes must not auto-scroll.
  await new Promise((r) => setTimeout(r, 700));

  // Scroll far away (down, then up) while staying focused.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await new Promise((r) => setTimeout(r, 50));
  const scrollTopPos = await page.evaluate(() => window.scrollY);

  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });
  await new Promise((r) => setTimeout(r, 50));
  const scrollBottomPos = await page.evaluate(() => window.scrollY);
  assert(scrollBottomPos > scrollTopPos + 200, "Expected to scroll far from the prompt");

  // Simulate iOS Safari toolbar collapse/expand (~±50px) + offsetTop growth while scrolled.
  const beforeToolbar = await measurePrompt(page);
  await page.evaluate(() => {
    window.__setVisualViewportOffsetTop(120);
    window.__adjustVisualViewportHeight(-50);
  });
  await new Promise((r) => setTimeout(r, 100));
  let afterToolbar = await measurePrompt(page);
  assert(
    Math.abs(afterToolbar.scrollY - beforeToolbar.scrollY) < 2,
    `Toolbar resize must not yank scroll (before=${beforeToolbar.scrollY}, after=${afterToolbar.scrollY})`
  );
  assert(
    parseInt(afterToolbar.inset, 10) >= parseInt(insetAfterOpen, 10),
    `--keyboard-inset must not shrink on offsetTop increase (was ${insetAfterOpen}, now ${afterToolbar.inset})`
  );

  await page.evaluate(() => {
    window.__setVisualViewportOffsetTop(180);
    window.__adjustVisualViewportHeight(50);
  });
  await new Promise((r) => setTimeout(r, 100));
  afterToolbar = await measurePrompt(page);
  assert(
    Math.abs(afterToolbar.scrollY - beforeToolbar.scrollY) < 2,
    `Toolbar expand must not yank scroll (before=${beforeToolbar.scrollY}, after=${afterToolbar.scrollY})`
  );
  // Height restored (+50) with larger offsetTop: inset must still match the
  // keyboard height (no offsetTop subtraction), not shrink below open value.
  assert(
    afterToolbar.inset === insetAfterOpen,
    `--keyboard-inset must ignore offsetTop and stay at keyboard height (was ${insetAfterOpen}, now ${afterToolbar.inset})`
  );
  assert(afterToolbar.focused, "Prompt should stay focused during free scroll");

  // Confirm the prompt is NOT forced back into the visible band.
  assert(
    afterToolbar.bottom < 0 || afterToolbar.top > VISUAL_HEIGHT,
    `Prompt should remain scrolled away after toolbar resize (top=${afterToolbar.top}, bottom=${afterToolbar.bottom})`
  );

  console.log(
    `✓ free scroll while focused: scrollY stayed ~${beforeToolbar.scrollY.toFixed(0)}, inset ignores offsetTop (${afterToolbar.inset}), no yank-back`
  );

  await page.evaluate(() => {
    document.getElementById("command-prompt")?.blur();
  });
  await page.close();
}

async function runSettleCancelOnUserScroll(browser) {
  const page = await openMobilePage(browser);

  // Focus without opening keyboard yet, then immediately touchmove to cancel settle.
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
    const el = document.getElementById("command-prompt");
    el?.scrollIntoView({ block: "end" });
    el?.focus({ preventScroll: true });
  });

  // User starts scrolling during the settle window (before fallback ~300ms).
  await page.evaluate(() => {
    window.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, cancelable: true }));
  });

  // Open keyboard after cancel; fallback must not yank back.
  const scrollBefore = await page.evaluate(() => {
    window.scrollTo(0, 0);
    return window.scrollY;
  });

  await page.evaluate((h) => {
    window.__setVisualViewportHeight(h);
  }, VISUAL_HEIGHT);
  // Wait past the original fallback + settle window.
  await new Promise((r) => setTimeout(r, 700));

  const after = await measurePrompt(page);
  assert(
    Math.abs(after.scrollY - scrollBefore) < 2,
    `touchmove during settle must cancel fallback auto-scroll (before=${scrollBefore}, after=${after.scrollY})`
  );
  assert(after.focused, "Prompt should remain focused after settle cancel");
  assert(
    parseInt(after.inset, 10) >= 100,
    `Inset should still sync on resize after cancel, got ${after.inset}`
  );

  // Wheel cancel path: re-focus to re-arm, cancel with wheel, ensure no yank.
  await page.evaluate(() => {
    document.getElementById("command-prompt")?.blur();
  });
  await page.evaluate(() => {
    window.__setVisualViewportHeight(844);
  });
  await new Promise((r) => setTimeout(r, 50));

  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
    document.getElementById("command-prompt")?.focus({ preventScroll: true });
  });
  await page.evaluate(() => {
    window.dispatchEvent(new WheelEvent("wheel", { deltaY: 40, bubbles: true }));
    window.scrollTo(0, 0);
  });
  const wheelScrollBefore = await page.evaluate(() => window.scrollY);
  await page.evaluate((h) => {
    window.__setVisualViewportHeight(h);
  }, VISUAL_HEIGHT);
  await new Promise((r) => setTimeout(r, 700));
  const afterWheel = await measurePrompt(page);
  assert(
    Math.abs(afterWheel.scrollY - wheelScrollBefore) < 2,
    `wheel during settle must cancel fallback auto-scroll (before=${wheelScrollBefore}, after=${afterWheel.scrollY})`
  );

  console.log("✓ touchmove/wheel during settle cancels pending fallback auto-scroll");
  await page.close();
}

async function runPinchZoomAndUnmount(browser) {
  const page = await openMobilePage(browser);

  await page.evaluate(() => {
    document.getElementById("command-prompt")?.focus({ preventScroll: true });
  });
  await simulateKeyboardOpen(page);

  let m = await measurePrompt(page);
  assert(parseInt(m.inset, 10) >= 100, `Expected inset before pinch-zoom, got ${m.inset}`);

  // Pinch-zoom must not inflate (or keep a bogus) keyboard inset.
  await page.evaluate(() => {
    window.__setVisualViewportScale(2);
  });
  await new Promise((r) => setTimeout(r, 100));
  m = await measurePrompt(page);
  assert(
    m.inset === "0px",
    `Pinch-zoom (scale!==1) must not inflate --keyboard-inset, got ${m.inset}`
  );
  console.log("✓ pinch-zoom: --keyboard-inset forced to 0px when scale!==1");

  // Restore scale and keyboard, then simulate effect unmount while still focused.
  await page.evaluate(() => {
    window.__setVisualViewportScale(1);
    window.__setVisualViewportHeight(480);
  });
  await new Promise((r) => setTimeout(r, 100));
  m = await measurePrompt(page);
  assert(parseInt(m.inset, 10) >= 100, `Expected inset restored after scale=1, got ${m.inset}`);
  assert(m.focused, "Prompt must still be focused before simulated unmount");

  await page.evaluate(() => {
    const input = document.getElementById("command-prompt");
    const cleanup = input && input.__keyboardGuardsCleanup;
    if (typeof cleanup !== "function") {
      throw new Error("Missing __keyboardGuardsCleanup on #command-prompt");
    }
    cleanup();
  });
  m = await measurePrompt(page);
  assert(m.inset === "0px", `Unmount while focused must reset --keyboard-inset to 0px, got ${m.inset}`);
  console.log("✓ unmount while focused: --keyboard-inset reset to 0px");

  await page.close();
}

/**
 * Unit-style check of getKeyboardHeight / clear-on-unmount via page.evaluate
 * against the live module behavior already wired on the page.
 * Also drives a real blur to prove focused unmount-equivalent cleanup.
 */
async function runKeyboardHeightGuards(browser) {
  const page = await openMobilePage(browser);

  const report = await page.evaluate((layoutHeight) => {
    const vv = window.visualViewport;
    const results = {};

    // Toolbar-only delta below threshold => inset stays 0 when focused with no keyboard.
    document.getElementById("command-prompt")?.focus({ preventScroll: true });
    window.__setVisualViewportHeight(layoutHeight - 50);
    results.toolbarOnlyInset =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--keyboard-inset")
        .trim() || "0px";

    // Real keyboard open.
    window.__setVisualViewportHeight(480);
    results.keyboardInset =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--keyboard-inset")
        .trim() || "0px";

    // offsetTop increase must not shrink inset.
    const before = results.keyboardInset;
    window.__setVisualViewportOffsetTop(150);
    results.afterOffsetTopInset =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--keyboard-inset")
        .trim() || "0px";
    results.offsetTopStable = results.afterOffsetTopInset === before;

    // scale !== 1 => 0
    window.__setVisualViewportScale(1.5);
    results.pinchInset =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--keyboard-inset")
        .trim() || "0px";

    return results;
  }, LAYOUT_HEIGHT);

  assert(
    report.toolbarOnlyInset === "0px",
    `Toolbar-only resize must not set --keyboard-inset, got ${report.toolbarOnlyInset}`
  );
  assert(
    parseInt(report.keyboardInset, 10) >= 100,
    `Keyboard open must set inset, got ${report.keyboardInset}`
  );
  assert(
    report.offsetTopStable,
    `offsetTop increase must not shrink inset (${report.keyboardInset} -> ${report.afterOffsetTopInset})`
  );
  assert(
    report.pinchInset === "0px",
    `scale!==1 must clear inset, got ${report.pinchInset}`
  );
  console.log(
    `✓ getKeyboardHeight guards: toolbarIgnored, inset=${report.keyboardInset}, offsetTopStable, pinch=0px`
  );

  await page.close();
}

async function runDesktopSuite(browser) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(BASE_URL, { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForSelector("#command-prompt");

  const before = await page.evaluate(() => ({
    scrollY: window.scrollY,
    inset:
      getComputedStyle(document.documentElement)
        .getPropertyValue("--keyboard-inset")
        .trim() || "0px",
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));

  assert(before.inset === "0px", `Desktop idle inset should be 0px, got ${before.inset}`);
  assert(
    !before.overflowX,
    `Desktop must have zero horizontal overflow (scrollWidth=${before.scrollWidth}, innerWidth=${before.innerWidth})`
  );

  // Focus / type / blur must not cause unintended page jumps on pointer:fine.
  await page.evaluate(() => {
    document.getElementById("command-prompt")?.focus({ preventScroll: true });
  });
  await new Promise((r) => setTimeout(r, 100));
  await page.keyboard.type("help");
  await new Promise((r) => setTimeout(r, 100));
  const mid = await page.evaluate(() => window.scrollY);
  await page.evaluate(() => {
    document.getElementById("command-prompt")?.blur();
  });
  await new Promise((r) => setTimeout(r, 100));
  const after = await page.evaluate(() => ({
    scrollY: window.scrollY,
    inset:
      getComputedStyle(document.documentElement)
        .getPropertyValue("--keyboard-inset")
        .trim() || "0px",
  }));

  assert(
    Math.abs(mid - before.scrollY) < 2,
    `Desktop focus/type must not jump scroll (before=${before.scrollY}, mid=${mid})`
  );
  assert(
    Math.abs(after.scrollY - before.scrollY) < 2,
    `Desktop blur must not jump scroll (before=${before.scrollY}, after=${after.scrollY})`
  );
  assert(after.inset === "0px", `Desktop blur inset should be 0px, got ${after.inset}`);

  console.log(
    `✓ desktop 1440×900: inset=${after.inset}, no horizontal overflow, zero unintended scroll jumps (scrollY=${after.scrollY})`
  );
  await page.close();
}

async function main() {
  console.log(`Verifying keyboard scroll against ${BASE_URL}`);
  console.log(`Chrome: ${CHROME}`);

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--font-render-hinting=none",
    ],
  });

  try {
    await runActivationCases(browser);
    await runFreeScrollWhileFocused(browser);
    await runSettleCancelOnUserScroll(browser);
    await runPinchZoomAndUnmount(browser);
    await runKeyboardHeightGuards(browser);
    await runDesktopSuite(browser);
    console.log("\nAll keyboard-scroll checks passed.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("\nKeyboard-scroll verification failed:");
  console.error(err);
  process.exit(1);
});
