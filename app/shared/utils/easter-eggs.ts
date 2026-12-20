/**
 * Hidden terminal easter eggs (not listed in help / compgen / typeahead).
 * Pure TypeScript + ASCII; command triggers stay English.
 */

export type EasterEggResult =
  | { kind: "output"; output: string; error?: string }
  | { kind: "rmrf" };

type Translate = (key: string, options?: Record<string, string>) => string;

const COWSAY_WRAP = 34;
const ASCII_MAX = 36;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Wrap plain text lines as HTML (escaped, br-joined; expands embedded newlines). */
function htmlLines(lines: string[]): string {
  return lines
    .flatMap((line) => line.split("\n"))
    .map((line) => escapeHtml(line))
    .join("<br />");
}

/** Monospace ASCII block that scrolls horizontally if needed (never grows the page). */
function asciiBlock(text: string, className = "tegg-ascii"): string {
  return `<pre class="${className}">${escapeHtml(text)}</pre>`;
}

function wrapWords(text: string, width: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];

  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (word.length > width) {
      if (current) {
        lines.push(current);
        current = "";
      }
      for (let i = 0; i < word.length; i += width) {
        lines.push(word.slice(i, i + width));
      }
      continue;
    }
    const next = current ? `${current} ${word}` : word;
    if (next.length <= width) {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function cowsayBubble(message: string): string {
  const lines = wrapWords(message, COWSAY_WRAP);
  const width = Math.min(
    ASCII_MAX - 2,
    Math.max(...lines.map((line) => line.length), 1)
  );
  const top = ` ${"_".repeat(width + 2)}`;
  const bottom = ` ${"-".repeat(width + 2)}`;
  const body =
    lines.length === 1
      ? `< ${lines[0].padEnd(width)} >`
      : lines
          .map((line, index) => {
            const padded = line.padEnd(width);
            if (index === 0) return `/ ${padded} \\`;
            if (index === lines.length - 1) return `\\ ${padded} /`;
            return `| ${padded} |`;
          })
          .join("\n");

  const cow = [
    "        \\   ^__^",
    "         \\  (oo)\\_______",
    "            (__)\\       )\\/\\",
    "                ||----w |",
    "                ||     ||",
  ].join("\n");

  return `${top}\n${body}\n${bottom}\n${cow}`;
}

/** Compact steam locomotive (~28 cols) for narrow mobile viewports. */
const STEAM_LOCOMOTIVE = [
  "  ____",
  " |DD|_\\____T_",
  " |__|o|____|<",
  "  @-@-@  oo \\",
].join("\n");

function buildVimBuffer(t: Translate, fileHint?: string): string {
  const title = fileHint
    ? t("easterEggs.vim.titleNamed", { file: fileHint })
    : t("easterEggs.vim.title");
  const hint = t("easterEggs.vim.hint");
  const status = t("easterEggs.vim.status");

  const lines = [
    "~",
    "~",
    `~  ${title}`,
    "~",
    `~  ${hint}`,
    "~",
    "~",
    "~",
    "~",
    status,
  ];
  return asciiBlock(lines.join("\n"));
}

function buildNeofetch(t: Translate): string {
  const rows = [
    t("easterEggs.neofetch.os"),
    t("easterEggs.neofetch.host"),
    t("easterEggs.neofetch.kernel"),
    t("easterEggs.neofetch.shell"),
    t("easterEggs.neofetch.theme"),
    t("easterEggs.neofetch.uptime"),
  ];
  // Side logo kept to 8 cols; labels stay short for 390px.
  const art = [
    "  .--.  ",
    " /    \\ ",
    "| clay |",
    " \\    / ",
    "  `--'  ",
  ];
  const label = t("easterEggs.neofetch.user");
  const sep = "-".repeat(Math.min(label.length, 18));
  const info = [label, sep, ...rows];
  const height = Math.max(art.length, info.length);
  const lines: string[] = [];
  for (let i = 0; i < height; i++) {
    const left = (art[i] ?? "        ").padEnd(8);
    const right = info[i] ?? "";
    lines.push(`${left}  ${right}`.trimEnd());
  }
  return asciiBlock(lines.join("\n"));
}

function buildManPage(t: Translate, topic: string): string {
  if (topic === "clay") {
    return asciiBlock(
      [
        t("easterEggs.man.clay.name"),
        "",
        t("easterEggs.man.clay.synopsis"),
        "",
        t("easterEggs.man.clay.description"),
      ].join("\n")
    );
  }
  return htmlLines([t("easterEggs.man.missing", { topic })]);
}

function listVirtualFs(flags: string): string {
  const showAll = /a/.test(flags);
  const long = /l/.test(flags);
  const visible = ["README.md", "projects/", "jods.run"];
  const hidden = [".coffee", ".secrets"];

  if (long) {
    const rows = showAll
      ? [
          "total 5",
          "drwxr-xr-x  clay  .",
          "drwxr-xr-x  clay  ..",
          "-rw-r--r--  clay  .coffee",
          "-rw-------  clay  .secrets",
          "-rw-r--r--  clay  README.md",
          "drwxr-xr-x  clay  projects/",
          "-rwxr-xr-x  clay  jods.run",
        ]
      : [
          "total 3",
          "-rw-r--r--  clay  README.md",
          "drwxr-xr-x  clay  projects/",
          "-rwxr-xr-x  clay  jods.run",
        ];
    return asciiBlock(rows.join("\n"));
  }

  const names = showAll ? [".", "..", ...hidden, ...visible] : visible;
  return htmlLines([names.join("  ")]);
}

function catVirtualFile(t: Translate, rawName: string): EasterEggResult {
  const name = rawName.replace(/^\.\//, "").replace(/\/$/, "");
  const key = name.toLowerCase();

  if (!name) {
    return { kind: "output", output: htmlLines([t("easterEggs.cat.meow")]) };
  }

  if (key === "projects") {
    return {
      kind: "output",
      output: htmlLines([
        t("easterEggs.cat.isDirectory", { name: "projects" }),
      ]),
    };
  }

  const files: Record<string, string> = {
    "readme.md": t("easterEggs.cat.readme"),
    ".coffee": t("easterEggs.cat.coffee"),
    ".secrets": t("easterEggs.cat.secrets"),
    "jods.run": t("easterEggs.cat.jods"),
  };

  if (key in files) {
    return { kind: "output", output: htmlLines([files[key]]) };
  }

  return {
    kind: "output",
    output: htmlLines([t("easterEggs.cat.notFound", { name })]),
  };
}

function isSudoRmrf(rest: string): boolean {
  return (
    rest === "rm -rf" ||
    rest === "rm -rf /" ||
    rest === "rm -rf *" ||
    rest === "rm -rf ."
  );
}

/**
 * Try to resolve a normalized CLI command as a hidden easter egg.
 * Returns null when the command is not an easter egg.
 */
export function tryEasterEgg(
  cmd: string,
  t: Translate
): EasterEggResult | null {
  if (!cmd) return null;

  // Vim quit aliases (typed after opening the fake buffer)
  if (cmd === ":q" || cmd === ":q!" || cmd === ":wq" || cmd === ":x") {
    return {
      kind: "output",
      output: htmlLines([t("easterEggs.vim.escaped")]),
    };
  }

  // sudo ...
  if (cmd === "sudo" || cmd.startsWith("sudo ")) {
    const rest = cmd === "sudo" ? "" : cmd.slice(5).trim();
    if (isSudoRmrf(rest)) {
      return { kind: "rmrf" };
    }
    if (rest === "make me a sandwich" || rest === "make me a sandwich!") {
      return {
        kind: "output",
        output: htmlLines([t("easterEggs.sudo.sandwich")]),
      };
    }
    return {
      kind: "output",
      output: htmlLines([t("easterEggs.sudo.notInSudoers")]),
    };
  }

  // vim / vi
  if (cmd === "vim" || cmd === "vi") {
    return { kind: "output", output: buildVimBuffer(t) };
  }
  if (cmd.startsWith("vim ") || cmd.startsWith("vi ")) {
    const file = cmd.startsWith("vim ")
      ? cmd.slice(4).trim()
      : cmd.slice(3).trim();
    return { kind: "output", output: buildVimBuffer(t, file || undefined) };
  }

  // sl - steam locomotive
  if (cmd === "sl") {
    return {
      kind: "output",
      output: `<div class="tegg-sl-track"><pre class="tegg-sl tegg-ascii">${escapeHtml(
        STEAM_LOCOMOTIVE
      )}</pre></div>`,
    };
  }

  // cowsay
  if (cmd === "cowsay" || cmd.startsWith("cowsay ")) {
    const text =
      cmd === "cowsay"
        ? t("easterEggs.cowsay.default")
        : cmd.slice("cowsay ".length).trim() || t("easterEggs.cowsay.default");
    return { kind: "output", output: asciiBlock(cowsayBubble(text)) };
  }

  // Virtual filesystem
  if (cmd === "pwd") {
    return { kind: "output", output: htmlLines([t("easterEggs.pwd")]) };
  }

  if (cmd === "ls" || cmd.startsWith("ls ")) {
    const flags = cmd === "ls" ? "" : cmd.slice(3).replace(/[^-a-z]/g, "");
    return { kind: "output", output: listVirtualFs(flags) };
  }

  if (cmd === "cat" || cmd.startsWith("cat ")) {
    const file = cmd === "cat" ? "" : cmd.slice(4).trim();
    return catVirtualFile(t, file);
  }

  if (cmd === "whoami") {
    return {
      kind: "output",
      output: htmlLines([
        t("easterEggs.whoami.name"),
        t("easterEggs.whoami.note"),
      ]),
    };
  }

  if (cmd === "uname") {
    return { kind: "output", output: htmlLines([t("easterEggs.uname.short")]) };
  }
  if (cmd === "uname -a") {
    return { kind: "output", output: htmlLines([t("easterEggs.uname.full")]) };
  }

  if (cmd === "uptime") {
    return { kind: "output", output: htmlLines([t("easterEggs.uptime")]) };
  }

  if (cmd === "neofetch") {
    return { kind: "output", output: buildNeofetch(t) };
  }

  if (cmd === "man" || cmd.startsWith("man ")) {
    const topic = cmd === "man" ? "" : cmd.slice(4).trim();
    if (!topic) {
      return {
        kind: "output",
        output: htmlLines([t("easterEggs.man.usage")]),
      };
    }
    return { kind: "output", output: buildManPage(t, topic) };
  }

  return null;
}
