/**
 * Pure helpers shared by the run worker, server actions/routes, and tests.
 * Kept as plain JS so the standalone worker can import it without a build step.
 */

export const DEFAULT_SCHEDULE_POLL_MS = 30000;

export function parseSchedulePollMs(raw) {
  const value = Number(raw);
  return Number.isFinite(value) && value >= 5000 && value <= 3600000
    ? Math.floor(value)
    : DEFAULT_SCHEDULE_POLL_MS;
}

export function parseAllowedCommands(raw) {
  if (!raw || !String(raw).trim()) return [];
  try {
    const parsed = JSON.parse(String(raw));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === "object")
      .map((item) => ({
        label: String(item.label ?? "").trim(),
        command: String(item.command ?? "").trim(),
        workingDirectory: String(item.workingDirectory ?? "").trim(),
      }))
      .filter((item) => item.label && item.command);
  } catch {
    return [];
  }
}

/** A stored schedule may only run while its command is still in the server allowlist. */
export function findAllowedCommand(commands, command, workingDirectory) {
  const desiredDirectory = String(workingDirectory ?? "").trim();
  return commands.find(
    (item) => item.command === String(command) && item.workingDirectory === desiredDirectory,
  ) ?? null;
}

export function computeNextRunAt(from, intervalMinutes) {
  const minutes = Number(intervalMinutes);
  const safe = Number.isFinite(minutes) && minutes > 0 ? minutes : 60;
  return new Date(from.getTime() + safe * 60 * 1000);
}
