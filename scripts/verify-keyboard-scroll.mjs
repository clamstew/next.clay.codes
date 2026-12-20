#!/usr/bin/env node
/**
 * Headless verification: mobile virtual-keyboard scrolling for #command-prompt.
 *
 * Simulates a visualViewport shrink (844 → 480) like iOS Safari / Android Chrome
 * when the on-screen keyboard opens, then checks:
 *   - fillCommand (chip tap) focuses the prompt, sets --keyboard-inset, scrolls into band
 *   - direct focus near page bottom lifts the prompt into the visible band
 *   - blur resets --keyboard-inset to 0px
 *   - desktop 1440×900 stays free of horizontal overflow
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

    const mock = {
      get width() {
        return window.innerWidth;
      },
      get height() {
        return currentHeight;
      },
      offsetTop: 0,
      offsetLeft: 0,
      pageLeft: 0,
      get pageTop() {
        return window.scrollY;
      },
      scale: 1,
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
  }, initialHeight);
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
    return {
      top: rect.top,
      bottom: rect.bottom,
      height: rect.height,
      focused: document.activeElement === el,
      inset,
      scrollY: window.scrollY,
      vvHeight: vv?.height ?? null,
      vvOffsetTop: vv?.offsetTop ?? 0,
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
    if (
      last &&
      last.top >= topMin &&
      last.bottom <= bottomMax
    ) {
      return last;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(
    `Prompt not in visible band [${topMin}, ${bottomMax}] within ${timeoutMs}ms. Last: ${JSON.stringify(last)}`
  );
}

async function runMobileKeyboardSuite(browser) {
  const page = await browser.newPage();
  await page.emulate({
    viewport: { ...MOBILE, isMobile: true, hasTouch: true },
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  });

  // Coarse pointer so the scroll helper treats this as touch/mobile.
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

  await installVisualViewportMockOnNewDocument(page, LAYOUT_HEIGHT);

  await page.goto(BASE_URL, { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForSelector("#command-prompt");

  // Stretch the document so we can scroll the prompt near the bottom.
  await page.evaluate(() => {
    const spacer = document.createElement("div");
    spacer.id = "test-scroll-spacer";
    spacer.style.height = "1600px";
    document.querySelector("main.desk")?.appendChild(spacer);
  });

  // --- Case 1: chip / fillCommand path ---
  // Scroll so the prompt sits near the bottom of the layout viewport first.
  await page.evaluate(() => {
    const el = document.getElementById("command-prompt");
    el?.scrollIntoView({ block: "end" });
    window.scrollBy(0, 200);
  });

  // Prefer a visible command chip; fall back to programmatic fill via the input's React path.
  const chipClicked = await page.evaluate(() => {
    const chip =
      document.querySelector(".chips .chip") ||
      document.querySelector(".cmdrow button.chip") ||
      document.querySelector(".cmdrow button");
    if (chip) {
      chip.click();
      return true;
    }
    // Fallback: focus as if fillCommand ran.
    const input = document.getElementById("command-prompt");
    if (!input) return false;
    input.focus({ preventScroll: true });
    return false;
  });

  // Simulate keyboard open after focus/fill.
  await page.evaluate((h) => {
    window.__setVisualViewportHeight(h);
  }, VISUAL_HEIGHT);

  // Allow rAF + 300ms focus fallback.
  await new Promise((r) => setTimeout(r, 450));

  let m = await waitForPromptInBand(page, {
    topMin: 0,
    bottomMax: VISUAL_HEIGHT,
  });
  assert(m.focused, "fillCommand/focus should focus #command-prompt");
  assert(
    m.inset === `${LAYOUT_HEIGHT - VISUAL_HEIGHT}px` ||
      parseInt(m.inset, 10) >= 100,
    `Expected --keyboard-inset reflecting keyboard height, got ${m.inset}`
  );
  assert(m.fontSize >= 16, `font-size must be >= 16px to avoid iOS zoom, got ${m.fontSize}`);
  assert(!m.bodyOverflowX, "Mobile must not have horizontal overflow with keyboard open");
  console.log(
    `✓ fillCommand/focus: prompt in [0, ${VISUAL_HEIGHT}] (top=${m.top.toFixed(1)}, bottom=${m.bottom.toFixed(1)}, inset=${m.inset}, chip=${chipClicked})`
  );

  // --- Case 2: blur resets inset ---
  await page.evaluate(() => {
    document.getElementById("command-prompt")?.blur();
    window.__setVisualViewportHeight(844);
  });
  await new Promise((r) => setTimeout(r, 100));
  m = await measurePrompt(page);
  assert(m.inset === "0px", `blur should reset --keyboard-inset to 0px, got ${m.inset}`);
  assert(!m.bodyOverflowX, "Mobile must not have horizontal overflow after blur");
  console.log(`✓ blur: --keyboard-inset reset to ${m.inset}`);

  // --- Case 3: direct focus near bottom ---
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
    const el = document.getElementById("command-prompt");
    el?.scrollIntoView({ block: "end" });
  });
  await page.evaluate(() => {
    document.getElementById("command-prompt")?.focus({ preventScroll: true });
  });
  await page.evaluate((h) => {
    window.__setVisualViewportHeight(h);
  }, VISUAL_HEIGHT);
  await new Promise((r) => setTimeout(r, 450));

  m = await waitForPromptInBand(page, {
    topMin: 0,
    bottomMax: VISUAL_HEIGHT,
  });
  assert(m.focused, "direct focus should keep #command-prompt focused");
  assert(
    parseInt(m.inset, 10) >= 100,
    `Expected keyboard inset on direct focus, got ${m.inset}`
  );
  console.log(
    `✓ direct focus near bottom: prompt in [0, ${VISUAL_HEIGHT}] (top=${m.top.toFixed(1)}, bottom=${m.bottom.toFixed(1)}, inset=${m.inset})`
  );

  // Cleanup keyboard state.
  await page.evaluate(() => {
    document.getElementById("command-prompt")?.blur();
  });
  await page.close();
}

async function runDesktopSuite(browser) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(BASE_URL, { waitUntil: "networkidle0", timeout: 60000 });
  await page.waitForSelector("#command-prompt");

  const report = await page.evaluate(() => {
    const inset =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--keyboard-inset")
        .trim() || "0px";
    return {
      inset,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  });

  assert(report.inset === "0px", `Desktop idle inset should be 0px, got ${report.inset}`);
  assert(
    !report.overflowX,
    `Desktop must have zero horizontal overflow (scrollWidth=${report.scrollWidth}, innerWidth=${report.innerWidth})`
  );
  console.log(
    `✓ desktop 1440×900: inset=${report.inset}, no horizontal overflow (scrollWidth=${report.scrollWidth})`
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
    await runMobileKeyboardSuite(browser);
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
