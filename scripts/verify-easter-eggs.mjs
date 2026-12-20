/**
 * Headless verification for classic terminal easter eggs.
 * Checks command outputs, console errors, and zero horizontal page overflow.
 *
 * Usage: node scripts/verify-easter-eggs.mjs [baseUrl]
 */
import puppeteer from "puppeteer-core";

const BASE_URL = process.argv[2] || "http://127.0.0.1:5173";
const CHROME =
  process.env.CHROME_PATH ||
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  "/usr/local/bin/google-chrome";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function runCommand(page, command) {
  await page.click("#command-prompt", { clickCount: 3 });
  await page.keyboard.press("Backspace");
  await page.keyboard.type(command, { delay: 8 });
  const typed = await page.$eval("#command-prompt", (el) => el.value);
  if (typed !== command) {
    throw new Error(`Prompt value mismatch: got "${typed}" want "${command}"`);
  }
  await page.keyboard.press("Enter");
  // `clear` hides its own history entry from the visible scrollback.
  if (command === "clear") {
    await page.waitForFunction(() => {
      const out = document.querySelector(".term-output");
      return !out || out.children.length === 0;
    });
    return;
  }
  await page.waitForFunction(
    (cmd) => {
      const prompts = [
        ...document.querySelectorAll(".term-output .tline > span:not(.tp)"),
      ];
      return prompts.some((el) => (el.textContent || "").trim() === cmd);
    },
    { timeout: 5000 },
    command
  );
}

async function pageOverflow(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    return {
      scrollWidth: Math.max(doc.scrollWidth, body.scrollWidth),
      clientWidth: doc.clientWidth,
      overflow: Math.max(doc.scrollWidth, body.scrollWidth) - doc.clientWidth,
    };
  });
}

async function lastOutputHtml(page) {
  return page.evaluate(() => {
    const outs = [...document.querySelectorAll(".term-output .tout")];
    const last = outs[outs.length - 1];
    return last ? last.innerHTML : "";
  });
}

async function lastOutputText(page) {
  return page.evaluate(() => {
    const outs = [...document.querySelectorAll(".term-output .tout, .term-output .terr")];
    const last = outs[outs.length - 1];
    return last ? last.innerText : "";
  });
}

async function verifyViewport(browser, viewport, label) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.setViewport(viewport);
  await page.goto(BASE_URL, { waitUntil: "networkidle0" });
  await page.waitForSelector("#command-prompt");

  const cases = [
    {
      cmd: "cowsay hello from the tactile desk today",
      expect: /hello from the tactile/,
    },
    { cmd: "sl", expect: /DD/ },
    { cmd: "neofetch", expect: /clay\.codes|Tactile/ },
    { cmd: "vim", expect: /:q!/ },
    { cmd: "man clay", expect: /NAME|SYNOPSIS|DESCRIPTION|clay/i },
    { cmd: "ls -la", expect: /\.secrets|\.coffee/ },
    { cmd: "cat .secrets", expect: /hunter2|api_key/i },
    { cmd: "sudo make me a sandwich", expect: /Okay|🥪/ },
    { cmd: "pwd", expect: /\/home\/clay/ },
    { cmd: "whoami", expect: /guest/ },
    { cmd: ":q!", expect: /escaped|vim/i },
  ];

  for (const test of cases) {
    await runCommand(page, test.cmd);
    const text = await lastOutputText(page);
    assert(
      test.expect.test(text),
      `[${label}] ${test.cmd} output mismatch:\n${text}`
    );
    const overflow = await pageOverflow(page);
    assert(
      overflow.overflow <= 1,
      `[${label}] horizontal overflow after ${test.cmd}: ${overflow.overflow}px (scroll=${overflow.scrollWidth}, client=${overflow.clientWidth})`
    );
  }

  // sudo rm -rf should trigger the fullscreen gag overlay
  await runCommand(page, "sudo rm -rf");
  await page.waitForSelector(".trmrf", { timeout: 3000 });
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector(".trmrf"));

  // Existing commands still work
  await runCommand(page, "clear");
  await runCommand(page, "help");
  const helpVisible = await page.evaluate(() =>
    [...document.querySelectorAll(".term-output *")].some((el) =>
      /help|compgen|history/i.test(el.textContent || "")
    )
  );
  assert(helpVisible, `[${label}] help did not render`);

  // Easter eggs stay out of help list copy
  const helpMentionsCowsay = await page.evaluate(() =>
    (document.querySelector(".term-output")?.innerText || "").includes("cowsay")
  );
  assert(!helpMentionsCowsay, `[${label}] cowsay leaked into help output`);

  assert(errors.length === 0, `[${label}] console errors:\n${errors.join("\n")}`);
  await page.close();
  console.log(`[${label}] ok`);
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  await verifyViewport(
    browser,
    { width: 390, height: 844, deviceScaleFactor: 2 },
    "mobile-390"
  );
  await verifyViewport(
    browser,
    { width: 1440, height: 900, deviceScaleFactor: 1 },
    "desktop-1440"
  );
  console.log("\nAll easter-egg checks passed.");
} finally {
  await browser.close();
}
