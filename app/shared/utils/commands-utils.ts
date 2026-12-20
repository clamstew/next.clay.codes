import type { Command } from "~/types";

/** Normalize user input for matching (lowercase, collapse whitespace). */
export function normalizeCommandInput(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Match typed input against known commands.
 * Keeps spaces so multi-word commands like "hire me" and "site code" work.
 * Also matches space-stripped forms so "hireme" can still suggest "hire me".
 */
export const getMatchingCommands = (
  command: Command["command"],
  allCommands: Command[]
): Command[] => {
  if (!command) return [];

  const normalized = normalizeCommandInput(command);
  if (!normalized) return [];

  const stripped = normalized.replace(/\s+/g, "");

  return allCommands.filter((cmd) => {
    const name = cmd.command.toLowerCase();
    const nameStripped = name.replace(/\s+/g, "");
    return (
      name.startsWith(normalized) ||
      name.includes(normalized) ||
      nameStripped.startsWith(stripped) ||
      nameStripped.includes(stripped)
    );
  });
};
