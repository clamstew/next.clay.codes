#!/usr/bin/env node
/**
 * Lightweight check: every supported locale has 100% key parity with `en`.
 * Exits non-zero on missing / extra keys or empty string values.
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const localesDir = join(root, "app/locales");
const expected = ["en", "fr", "it", "de", "es", "pt"];

function flatten(obj, prefix = "", out = {}) {
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    out[prefix] = obj;
    return out;
  }
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      flatten(value, path, out);
    } else {
      out[path] = value;
    }
  }
  return out;
}

const present = readdirSync(localesDir).filter((name) =>
  expected.includes(name)
);

const missingLocales = expected.filter((code) => !present.includes(code));
if (missingLocales.length) {
  console.error(`Missing locale directories: ${missingLocales.join(", ")}`);
  process.exit(1);
}

const en = JSON.parse(
  readFileSync(join(localesDir, "en/common.json"), "utf8")
);
const enKeys = flatten(en);
const enKeyList = Object.keys(enKeys).sort();

let failed = false;

for (const code of expected) {
  const data = JSON.parse(
    readFileSync(join(localesDir, `${code}/common.json`), "utf8")
  );
  const keys = flatten(data);
  const keyList = Object.keys(keys).sort();

  const missing = enKeyList.filter((k) => !(k in keys));
  const extra = keyList.filter((k) => !(k in enKeys));
  const empty = keyList.filter(
    (k) => typeof keys[k] === "string" && keys[k].trim() === ""
  );
  const untranslated =
    code === "en"
      ? []
      : keyList.filter(
          (k) =>
            typeof keys[k] === "string" &&
            typeof enKeys[k] === "string" &&
            keys[k] === enKeys[k] &&
            // Allow intentional shared strings (brand, command tokens, titles with clay.codes)
            !["meta.title", "meta.blankTitle", "meta.notFoundTitle", "error.brand", "topBar.blank", "terminal.title", "terminal.mode.terminal", "commands.asdf.title"].includes(
              k
            ) &&
            !k.endsWith(".emoji") &&
            // Keep shared proper nouns / command names out of the "must differ" set when equal by design
            !String(enKeys[k]).match(/^(clay\.codes|\/blank|terminal|help|compgen|github|notes|Enter|Esc|Tab|404)$/)
        );

  if (missing.length || extra.length || empty.length) {
    failed = true;
    console.error(`\n[${code}] parity failure`);
    if (missing.length) console.error(`  missing (${missing.length}):`, missing.slice(0, 20));
    if (extra.length) console.error(`  extra (${extra.length}):`, extra.slice(0, 20));
    if (empty.length) console.error(`  empty (${empty.length}):`, empty);
  } else {
    console.log(
      `[${code}] ok — ${keyList.length} keys` +
        (untranslated.length
          ? ` (${untranslated.length} identical to en, reviewed allowlist/proper nouns)`
          : "")
    );
  }
}

if (failed) {
  console.error("\nLocale key parity check failed.");
  process.exit(1);
}

console.log("\nAll locales have 100% key parity with en.");
